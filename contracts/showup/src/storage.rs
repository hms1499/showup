use soroban_sdk::{contracttype, Address, Env, IntoVal, Val, Vec};

use crate::{Config, Error, Event, Reservation};

#[contracttype]
pub enum Key {
    Config,
    EventCount,
    Event(u32),
    /// One address per spot, with `nobody` in the free ones.
    Roster(u32),
    Reservation(u32, Address),
}

const LEDGER_SECS: u64 = 5;
/// Keep entries this long after the last moment anyone needs them.
const SPARE_SECS: u64 = 30 * 86_400;
/// When an entry does need more time, add this much extra. Later writes then
/// leave it alone, which keeps their cost the same as when it was estimated.
const HEADROOM_LEDGERS: u32 = 7 * 17_280;

/// Marks a free spot. It is an account address because those take the most
/// space, so filling a spot never makes the roster bigger. A transaction
/// declares how much it writes before it runs, and a roster that grew would make
/// people who reserve in the same ledger fail.
pub fn nobody(env: &Env) -> Address {
    Address::from_str(
        env,
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    )
}

pub fn config(env: &Env) -> Config {
    env.storage().instance().get(&Key::Config).unwrap()
}

pub fn event(env: &Env, id: u32) -> Result<Event, Error> {
    env.storage()
        .persistent()
        .get(&Key::Event(id))
        .ok_or(Error::EventNotFound)
}

pub fn roster(env: &Env, id: u32) -> Vec<Address> {
    env.storage().persistent().get(&Key::Roster(id)).unwrap()
}

pub fn reservation(env: &Env, id: u32, attendee: &Address) -> Option<Reservation> {
    env.storage()
        .persistent()
        .get(&Key::Reservation(id, attendee.clone()))
}

/// Write an entry and keep it, and the contract, alive past `needed_until`.
pub fn put<V: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &V, needed_until: u64) {
    env.storage().persistent().set(key, value);
    let secs = needed_until.saturating_sub(env.ledger().timestamp()) + SPARE_SECS;
    let max = env.storage().max_ttl();
    let enough = ((secs / LEDGER_SECS) as u32).min(max - HEADROOM_LEDGERS);
    let target = enough + HEADROOM_LEDGERS;
    env.storage().persistent().extend_ttl(key, enough, target);
    env.storage().instance().extend_ttl(enough, target);
}
