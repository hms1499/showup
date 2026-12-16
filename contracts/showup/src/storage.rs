use soroban_sdk::{contracttype, Address, Env, IntoVal, Val, Vec};

use crate::{Config, Error, Event, Reservation};

#[contracttype]
pub enum Key {
    Config,
    EventCount,
    Event(u32),
    /// One address per spot. Free spots hold the contract's own address, so the
    /// entry keeps its size and people can reserve in the same ledger.
    Roster(u32),
    Reservation(u32, Address),
}

const LEDGER_SECS: u64 = 5;
/// Keep entries this long after the last moment anyone needs them.
const SPARE_SECS: u64 = 30 * 86_400;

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
    let ledgers = ((secs / LEDGER_SECS) as u32).min(env.storage().max_ttl());
    env.storage().persistent().extend_ttl(key, ledgers, ledgers);
    env.storage().instance().extend_ttl(ledgers, ledgers);
}
