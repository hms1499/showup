#![no_std]
//! ShowUp holds small deposits for event spots and returns them to the people
//! who come.
//!
//! The contract has no admin and cannot be upgraded. The organizer can never
//! receive a deposit: money only ever goes back to the guest who paid it, or to
//! a fund from the list fixed at deployment.

mod storage;
mod types;

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contractimpl, token::TokenClient, xdr::ToXdr, Address, Bytes, BytesN, Env, String,
    Vec,
};
use storage::Key;
pub use types::*;

const DAY: u64 = 86_400;
const MAX_LEAD_SECS: u64 = 60 * DAY;
const MAX_LENGTH_SECS: u64 = 7 * DAY;
const MAX_CAPACITY: u32 = 200;
const MAX_PAGE: u32 = 50;
/// Each refund writes about two ledger entries; a transaction may write 200.
const MAX_REFUNDS: u32 = 50;
const DOORS_OPEN_EARLY_SECS: u64 = 7_200;

#[contract]
pub struct ShowUp;

#[contractimpl]
impl ShowUp {
    pub fn __constructor(env: Env, config: Config) -> Result<(), Error> {
        if config.funds.is_empty()
            || config.min_deposit <= 0
            || config.min_deposit > config.max_deposit
        {
            return Err(Error::BadConfig);
        }
        env.storage().instance().set(&Key::Config, &config);
        env.storage().instance().set(&Key::EventCount, &0u32);
        Ok(())
    }

    /// Create an event and return its ID. `door_key` is the public key whose
    /// signatures check guests in.
    pub fn create_event(
        env: Env,
        organizer: Address,
        input: EventInput,
        door_key: BytesN<32>,
    ) -> Result<u32, Error> {
        organizer.require_auth();
        check_input(&env, &input)?;

        let id = Self::event_count(env.clone());
        env.storage().instance().set(&Key::EventCount, &(id + 1));

        let mut roster = Vec::new(&env);
        for _ in 0..input.capacity {
            roster.push_back(env.current_contract_address());
        }
        let event = Event {
            organizer,
            input,
            door_key,
            held: 0,
            checked_in: 0,
            cancelled: false,
            settled: false,
        };
        let until = grace_ends(&env, &event);
        storage::put(&env, &Key::Roster(id), &roster, until);
        storage::put(&env, &Key::Event(id), &event, until);
        Ok(id)
    }

    /// Put down the deposit and take the first free spot. Returns its number.
    pub fn reserve(env: Env, event_id: u32, attendee: Address) -> Result<u32, Error> {
        attendee.require_auth();
        let mut event = storage::event(&env, event_id)?;
        if event.cancelled {
            return Err(Error::Cancelled);
        }
        if env.ledger().timestamp() >= event.input.starts_at {
            return Err(Error::Started);
        }
        let before = storage::reservation(&env, event_id, &attendee);
        if before.is_some_and(|r| matches!(r.status, Status::Reserved | Status::CheckedIn)) {
            return Err(Error::AlreadyReserved);
        }
        let mut roster = storage::roster(&env, event_id);
        let slot = roster
            .first_index_of(env.current_contract_address())
            .ok_or(Error::Full)?;

        roster.set(slot, attendee.clone());
        event.held += 1;
        let spot = slot + 1;
        let until = grace_ends(&env, &event);
        storage::put(&env, &Key::Roster(event_id), &roster, until);
        storage::put(&env, &Key::Event(event_id), &event, until);
        set_reservation(&env, event_id, &attendee, spot, Status::Reserved, until);

        token(&env).transfer(
            &attendee,
            env.current_contract_address(),
            &event.input.deposit,
        );
        Ok(spot)
    }

    /// Give up a spot before the cutoff and get the deposit back.
    pub fn cancel_reservation(env: Env, event_id: u32, attendee: Address) -> Result<(), Error> {
        attendee.require_auth();
        let mut event = storage::event(&env, event_id)?;
        if event.cancelled {
            return Err(Error::Cancelled);
        }
        let spot = reserved_spot(&env, event_id, &attendee).ok_or(Error::NotReserved)?;
        let cutoff_secs = storage::config(&env).cutoff_secs;
        if env.ledger().timestamp() + cutoff_secs > event.input.starts_at {
            return Err(Error::CutoffPassed);
        }

        let mut roster = storage::roster(&env, event_id);
        roster.set(spot - 1, env.current_contract_address());
        event.held -= 1;
        let until = grace_ends(&env, &event);
        storage::put(&env, &Key::Roster(event_id), &roster, until);
        storage::put(&env, &Key::Event(event_id), &event, until);
        set_reservation(&env, event_id, &attendee, spot, Status::GaveUp, until);

        pay_out(&env, &attendee, event.input.deposit);
        Ok(())
    }

    /// Replace the door key, for a lost phone or a new helper. Signatures from
    /// the old key stop working.
    pub fn set_door_key(env: Env, event_id: u32, door_key: BytesN<32>) -> Result<(), Error> {
        let mut event = storage::event(&env, event_id)?;
        event.organizer.require_auth();
        event.door_key = door_key;
        let until = grace_ends(&env, &event);
        storage::put(&env, &Key::Event(event_id), &event, until);
        Ok(())
    }

    /// Check a guest in and return their deposit at once.
    ///
    /// Anyone may submit this. What counts is the door key's signature over
    /// `door_message`, so whoever scans tickets needs no account.
    pub fn check_in(
        env: Env,
        event_id: u32,
        attendee: Address,
        signature: BytesN<64>,
    ) -> Result<(), Error> {
        let mut event = storage::event(&env, event_id)?;
        if event.cancelled {
            return Err(Error::Cancelled);
        }
        let now = env.ledger().timestamp();
        let until = grace_ends(&env, &event);
        if now + DOORS_OPEN_EARLY_SECS < event.input.starts_at || now > until {
            return Err(Error::DoorClosed);
        }
        // Before the signature, so scanning a ticket twice gives a clear error.
        let spot = reserved_spot(&env, event_id, &attendee).ok_or(Error::NotReserved)?;
        let message = Self::door_message(env.clone(), event_id, attendee.clone());
        env.crypto()
            .ed25519_verify(&event.door_key, &message, &signature);

        event.held -= 1;
        event.checked_in += 1;
        storage::put(&env, &Key::Event(event_id), &event, until);
        set_reservation(&env, event_id, &attendee, spot, Status::CheckedIn, until);

        pay_out(&env, &attendee, event.input.deposit);
        Ok(())
    }

    /// The bytes the door key signs. They name the network, this contract, the
    /// event and the guest, so a signature is useless anywhere else.
    pub fn door_message(env: Env, event_id: u32, attendee: Address) -> Bytes {
        let mut message = Bytes::from_slice(&env, b"ShowUp door v1");
        message.append(&env.ledger().network_id().into());
        message.append(&env.current_contract_address().to_xdr(&env));
        message.extend_from_array(&event_id.to_be_bytes());
        message.append(&attendee.to_xdr(&env));
        message
    }

    /// Call the event off. Every deposit still held can then be refunded.
    pub fn cancel_event(env: Env, event_id: u32) -> Result<(), Error> {
        let mut event = storage::event(&env, event_id)?;
        event.organizer.require_auth();
        if event.cancelled {
            return Err(Error::Cancelled);
        }
        let until = grace_ends(&env, &event);
        if env.ledger().timestamp() > until {
            return Err(Error::GraceOver);
        }
        event.cancelled = true;
        storage::put(&env, &Key::Event(event_id), &event, until);
        Ok(())
    }

    /// Return deposits after a cancelled event, or one where nobody was checked
    /// in. Anyone may call this, for up to 50 guests at a time. Guests with no
    /// deposit here are skipped. Returns how many were paid.
    pub fn refund(env: Env, event_id: u32, attendees: Vec<Address>) -> Result<u32, Error> {
        let mut event = storage::event(&env, event_id)?;
        let until = grace_ends(&env, &event);
        let nobody_came = env.ledger().timestamp() > until && event.checked_in == 0;
        if !(event.cancelled || nobody_came) || attendees.len() > MAX_REFUNDS {
            return Err(Error::NotRefundable);
        }

        let mut owed = Vec::new(&env);
        for attendee in attendees {
            if let Some(spot) = reserved_spot(&env, event_id, &attendee) {
                set_reservation(&env, event_id, &attendee, spot, Status::Refunded, until);
                owed.push_back(attendee);
            }
        }
        event.held -= owed.len();
        storage::put(&env, &Key::Event(event_id), &event, until);

        for attendee in owed.iter() {
            pay_out(&env, &attendee, event.input.deposit);
        }
        Ok(owed.len())
    }

    /// Once the grace period is over, send the deposits of people who didn't
    /// come to the event's fund. Anyone may call this.
    pub fn settle(env: Env, event_id: u32) -> Result<(), Error> {
        let mut event = storage::event(&env, event_id)?;
        if event.settled {
            return Err(Error::AlreadySettled);
        }
        let until = grace_ends(&env, &event);
        if event.cancelled || event.checked_in == 0 || env.ledger().timestamp() <= until {
            return Err(Error::NotSettleable);
        }
        let unclaimed = event.input.deposit * i128::from(event.held);
        event.held = 0;
        event.settled = true;
        storage::put(&env, &Key::Event(event_id), &event, until);

        if unclaimed > 0 {
            let funds = storage::config(&env).funds;
            pay_out(
                &env,
                &funds.get_unchecked(event.input.fund).address,
                unclaimed,
            );
        }
        Ok(())
    }

    pub fn get_config(env: Env) -> Config {
        storage::config(&env)
    }

    /// Event IDs run from 0 to one less than this.
    pub fn event_count(env: Env) -> u32 {
        env.storage().instance().get(&Key::EventCount).unwrap()
    }

    pub fn get_event(env: Env, event_id: u32) -> Result<Event, Error> {
        storage::event(&env, event_id)
    }

    pub fn get_reservation(env: Env, event_id: u32, attendee: Address) -> Option<Reservation> {
        storage::reservation(&env, event_id, &attendee)
    }

    /// Taken spots among the `limit` spots after the first `start`, at most 50
    /// at a time. Each item is the spot number, the guest and their status.
    pub fn list_attendees(
        env: Env,
        event_id: u32,
        start: u32,
        limit: u32,
    ) -> Result<Vec<(u32, Address, Status)>, Error> {
        let capacity = storage::event(&env, event_id)?.input.capacity;
        let roster = storage::roster(&env, event_id);
        let end = start.saturating_add(limit.min(MAX_PAGE)).min(capacity);
        let mut page = Vec::new(&env);
        for slot in start..end {
            let guest = roster.get_unchecked(slot);
            // A free spot holds the contract's own address, which never reserves.
            if let Some(r) = storage::reservation(&env, event_id, &guest) {
                page.push_back((slot + 1, guest, r.status));
            }
        }
        Ok(page)
    }
}

fn check_input(env: &Env, input: &EventInput) -> Result<(), Error> {
    let config = storage::config(env);
    let now = env.ledger().timestamp();
    let length_ok = |text: &String, max: u32| (1..=max).contains(&text.len());
    if !length_ok(&input.title, 80)
        || !length_ok(&input.place, 120)
        || !length_ok(&input.timezone, 40)
    {
        return Err(Error::BadText);
    }
    if input.starts_at <= now
        || input.starts_at > now + MAX_LEAD_SECS
        || input.ends_at <= input.starts_at
        || input.ends_at > input.starts_at + MAX_LENGTH_SECS
    {
        return Err(Error::BadTimes);
    }
    if !(1..=MAX_CAPACITY).contains(&input.capacity) {
        return Err(Error::BadCapacity);
    }
    if !(config.min_deposit..=config.max_deposit).contains(&input.deposit) {
        return Err(Error::BadDeposit);
    }
    if input.fund >= config.funds.len() {
        return Err(Error::BadFund);
    }
    Ok(())
}

/// The last second in which guests can still be checked in.
fn grace_ends(env: &Env, event: &Event) -> u64 {
    event.input.ends_at + storage::config(env).grace_secs
}

/// The guest's spot, if their deposit is still held.
fn reserved_spot(env: &Env, event_id: u32, attendee: &Address) -> Option<u32> {
    storage::reservation(env, event_id, attendee)
        .filter(|r| r.status == Status::Reserved)
        .map(|r| r.spot)
}

fn set_reservation(
    env: &Env,
    event_id: u32,
    attendee: &Address,
    spot: u32,
    status: Status,
    until: u64,
) {
    let key = Key::Reservation(event_id, attendee.clone());
    storage::put(env, &key, &Reservation { spot, status }, until);
}

fn token(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &storage::config(env).token)
}

fn pay_out(env: &Env, to: &Address, amount: i128) {
    token(env).transfer(&env.current_contract_address(), to, &amount);
}
