use soroban_sdk::{
    testutils::{Address as _, Ledger},
    Address, Env, String,
};

use crate::{FaucetError, TestDollar, TestDollarClient};

const START: u64 = 1_800_000_000;
const HUNDRED: i128 = 1_000_000_000;

fn setup() -> (Env, TestDollarClient<'static>, Address) {
    let env = Env::default();
    env.ledger().set_timestamp(START);
    let client = TestDollarClient::new(&env, &env.register(TestDollar, ()));
    let ben = Address::generate(&env);
    (env, client, ben)
}

#[test]
fn faucet_gives_100() {
    let (_, dollar, ben) = setup();
    dollar.faucet(&ben);
    assert_eq!(dollar.balance(&ben), HUNDRED);
}

#[test]
fn faucet_once_per_day() {
    let (env, dollar, ben) = setup();
    dollar.faucet(&ben);

    env.ledger().set_timestamp(START + 86_399);
    assert_eq!(dollar.try_faucet(&ben), Err(Ok(FaucetError::TooSoon)));
    assert_eq!(dollar.balance(&ben), HUNDRED);

    env.ledger().set_timestamp(START + 86_400);
    dollar.faucet(&ben);
    assert_eq!(dollar.balance(&ben), 2 * HUNDRED);
}

#[test]
fn faucet_is_per_account() {
    let (env, dollar, ben) = setup();
    let anna = Address::generate(&env);
    dollar.faucet(&ben);
    dollar.faucet(&anna);
    assert_eq!(dollar.balance(&anna), HUNDRED);
}

#[test]
fn metadata() {
    let (env, dollar, _) = setup();
    assert_eq!(dollar.decimals(), 7);
    assert_eq!(dollar.symbol(), String::from_str(&env, "TUSD"));
    assert_eq!(dollar.name(), String::from_str(&env, "Test Dollar"));
}
