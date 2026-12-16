extern crate std;

mod check_in;
mod reserve;

use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Env, String,
};

use crate::{Config, EventInput, Fund, ShowUp, ShowUpClient};

pub const NOW: u64 = 1_800_000_000;
pub const DAY: u64 = 86_400;
pub const USD: i128 = 10_000_000;
/// What every guest starts with.
pub const PURSE: i128 = 100 * USD;

pub struct World {
    pub env: Env,
    pub app: ShowUpClient<'static>,
    pub token: TokenClient<'static>,
    pub organizer: Address,
    pub funds: [Address; 2],
}

pub fn config(env: &Env, token: &Address, funds: &[Address; 2]) -> Config {
    let fund = |name: &str, address: &Address| Fund {
        name: String::from_str(env, name),
        address: address.clone(),
    };
    Config {
        token: token.clone(),
        funds: vec![env, fund("Community", &funds[0]), fund("Trees", &funds[1])],
        min_deposit: USD,
        max_deposit: 20 * USD,
        grace_secs: DAY,
        cutoff_secs: DAY,
    }
}

impl World {
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW);
        let token = env
            .register_stellar_asset_contract_v2(Address::generate(&env))
            .address();
        let funds = [Address::generate(&env), Address::generate(&env)];
        let app = env.register(ShowUp, (config(&env, &token, &funds),));
        World {
            app: ShowUpClient::new(&env, &app),
            token: TokenClient::new(&env, &token),
            organizer: Address::generate(&env),
            funds,
            env,
        }
    }

    pub fn at(&self, timestamp: u64) {
        self.env.ledger().set_timestamp(timestamp);
    }

    /// An account with `PURSE` in it.
    pub fn guest(&self) -> Address {
        let guest = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.token.address).mint(&guest, &PURSE);
        guest
    }

    /// Starts in 7 days and lasts 2 hours.
    pub fn input(&self, capacity: u32, deposit: i128) -> EventInput {
        EventInput {
            title: String::from_str(&self.env, "Soroban Night Berlin"),
            place: String::from_str(&self.env, "Factory, Berlin"),
            timezone: String::from_str(&self.env, "Europe/Berlin"),
            starts_at: NOW + 7 * DAY,
            ends_at: NOW + 7 * DAY + 7_200,
            capacity,
            deposit,
            fund: 0,
        }
    }

    pub fn create(&self, capacity: u32, deposit: i128) -> u32 {
        self.app.create_event(
            &self.organizer,
            &self.input(capacity, deposit),
            &BytesN::from_array(&self.env, &[7; 32]),
        )
    }

    /// What the contract holds.
    pub fn pot(&self) -> i128 {
        self.token.balance(&self.app.address)
    }
}
