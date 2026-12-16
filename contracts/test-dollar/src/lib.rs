#![no_std]
//! Test Dollar: worthless play money for trying ShowUp on Stellar testnet.

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, Address, Env, MuxedAddress, String,
};
use stellar_tokens::fungible::{burnable::FungibleBurnable, Base, FungibleToken};

const FAUCET_AMOUNT: i128 = 100 * 10_000_000;
const DAY_SECS: u64 = 86_400;
// A day is 17,280 ledgers at 5 seconds each; keep claims twice that long.
const CLAIM_TTL_LEDGERS: u32 = 2 * 17_280;

#[contracttype]
enum Key {
    LastClaim(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum FaucetError {
    /// This account already claimed within the last 24 hours.
    TooSoon = 1,
}

#[contract]
pub struct TestDollar;

#[contractimpl]
impl TestDollar {
    pub fn __constructor(e: &Env) {
        Base::set_metadata(
            e,
            7,
            String::from_str(e, "Test Dollar"),
            String::from_str(e, "TUSD"),
        );
    }

    /// Give `to` 100 test dollars, at most once per 24 hours.
    ///
    /// Needs no authorization: it can only add play money.
    pub fn faucet(e: &Env, to: Address) -> Result<(), FaucetError> {
        let key = Key::LastClaim(to.clone());
        let now = e.ledger().timestamp();
        let last: Option<u64> = e.storage().persistent().get(&key);
        if last.is_some_and(|last| now < last + DAY_SECS) {
            return Err(FaucetError::TooSoon);
        }
        e.storage().persistent().set(&key, &now);
        e.storage()
            .persistent()
            .extend_ttl(&key, CLAIM_TTL_LEDGERS, CLAIM_TTL_LEDGERS);
        Base::mint(e, &to, FAUCET_AMOUNT);
        Ok(())
    }
}

#[contractimpl(contracttrait)]
impl FungibleToken for TestDollar {
    type ContractType = Base;
}

#[contractimpl(contracttrait)]
impl FungibleBurnable for TestDollar {}
