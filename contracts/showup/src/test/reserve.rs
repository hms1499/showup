use super::*;
use crate::{storage::Key, Error, Status};
use soroban_sdk::{
    testutils::{
        storage::{Instance as _, Persistent as _},
        AuthorizedFunction, AuthorizedInvocation,
    },
    xdr::ToXdr,
    IntoVal, Symbol, Vec,
};

#[test]
fn reserve_moves_deposit_into_contract() {
    let w = World::new();
    let (event, ben) = (w.create(10, 5 * USD), w.guest());

    let spot = w.app.reserve(&event, &ben);

    assert_eq!(spot, 1);
    assert_eq!(w.token.balance(&ben), PURSE - 5 * USD);
    assert_eq!(w.pot(), 5 * USD);
    assert_eq!(w.app.get_event(&event).held, 1);
    let mine = w.app.get_reservation(&event, &ben).unwrap();
    assert_eq!((mine.spot, mine.status), (1, Status::Reserved));
}

#[test]
fn reserve_requires_attendee_auth() {
    let w = World::new();
    let (event, ben) = (w.create(10, 5 * USD), w.guest());

    w.app.reserve(&event, &ben);

    let call = |contract: &Address, name: &str, args| {
        AuthorizedFunction::Contract((contract.clone(), Symbol::new(&w.env, name), args))
    };
    let transfer_args = (ben.clone(), w.app.address.clone(), 5 * USD).into_val(&w.env);
    assert_eq!(
        w.env.auths(),
        std::vec![(
            ben.clone(),
            AuthorizedInvocation {
                function: call(
                    &w.app.address,
                    "reserve",
                    (event, ben.clone()).into_val(&w.env)
                ),
                sub_invocations: std::vec![AuthorizedInvocation {
                    function: call(&w.token.address, "transfer", transfer_args),
                    sub_invocations: std::vec![],
                }],
            }
        )]
    );
}

#[test]
fn second_reserve_rejected() {
    let w = World::new();
    let (event, ben) = (w.create(10, 5 * USD), w.guest());
    w.app.reserve(&event, &ben);

    assert_eq!(
        w.app.try_reserve(&event, &ben),
        Err(Ok(Error::AlreadyReserved))
    );
    assert_eq!(w.pot(), 5 * USD);
}

#[test]
fn full_event_rejected() {
    let w = World::new();
    let (event, ben, anna) = (w.create(1, 5 * USD), w.guest(), w.guest());
    w.app.reserve(&event, &ben);

    assert_eq!(w.app.try_reserve(&event, &anna), Err(Ok(Error::Full)));
    assert_eq!(w.token.balance(&anna), PURSE);
}

#[test]
fn reserve_closes_at_start() {
    let w = World::new();
    let (event, ben, anna) = (w.create(10, 5 * USD), w.guest(), w.guest());
    let starts_at = w.app.get_event(&event).input.starts_at;

    w.at(starts_at - 1);
    w.app.reserve(&event, &ben);
    w.at(starts_at);
    assert_eq!(w.app.try_reserve(&event, &anna), Err(Ok(Error::Started)));
}

#[test]
fn give_up_returns_deposit() {
    let w = World::new();
    let (event, ben, anna) = (w.create(1, 5 * USD), w.guest(), w.guest());
    w.app.reserve(&event, &ben);

    w.app.cancel_reservation(&event, &ben);

    assert_eq!(w.token.balance(&ben), PURSE);
    assert_eq!(
        w.app.get_reservation(&event, &ben).unwrap().status,
        Status::GaveUp
    );
    assert_eq!(w.app.reserve(&event, &anna), 1);
}

#[test]
fn give_up_boundary() {
    let w = World::new();
    let (event, ben, anna) = (w.create(10, 5 * USD), w.guest(), w.guest());
    w.app.reserve(&event, &ben);
    w.app.reserve(&event, &anna);
    let cutoff = w.app.get_event(&event).input.starts_at - DAY;

    w.at(cutoff);
    w.app.cancel_reservation(&event, &ben);
    w.at(cutoff + 1);
    assert_eq!(
        w.app.try_cancel_reservation(&event, &anna),
        Err(Ok(Error::CutoffPassed))
    );
}

#[test]
fn give_up_needs_a_reservation() {
    let w = World::new();
    let (event, ben) = (w.create(10, 5 * USD), w.guest());
    assert_eq!(
        w.app.try_cancel_reservation(&event, &ben),
        Err(Ok(Error::NotReserved))
    );
    w.app.reserve(&event, &ben);
    w.app.cancel_reservation(&event, &ben);
    assert_eq!(
        w.app.try_cancel_reservation(&event, &ben),
        Err(Ok(Error::NotReserved))
    );
    assert_eq!(w.token.balance(&ben), PURSE);
}

#[test]
fn reserve_again_after_giving_up() {
    let w = World::new();
    let (event, ben) = (w.create(10, 5 * USD), w.guest());
    w.app.reserve(&event, &ben);
    w.app.cancel_reservation(&event, &ben);
    w.app.reserve(&event, &ben);

    assert_eq!(w.app.list_attendees(&event, &0, &50).len(), 1);
    assert_eq!(w.app.get_event(&event).held, 1);
    assert_eq!(w.pot(), 5 * USD);
}

#[test]
fn spots_are_numbered() {
    let w = World::new();
    let event = w.create(10, 5 * USD);
    let guests = [w.guest(), w.guest(), w.guest()];
    let spots = guests.clone().map(|g| w.app.reserve(&event, &g));
    assert_eq!(spots, [1, 2, 3]);

    w.app.cancel_reservation(&event, &guests[1]);
    let late = w.guest();
    assert_eq!(w.app.reserve(&event, &late), 2);

    let listed = w.app.list_attendees(&event, &0, &50);
    assert_eq!(listed.get(1), Some((2, late, Status::Reserved)));
    assert_eq!(listed.len(), 3);
    // Pages are counted in spots.
    assert_eq!(w.app.list_attendees(&event, &2, &50).len(), 1);
}

/// Simulation adds no margin to declared write bytes, so if reserving made this
/// entry grow, people reserving in the same ledger would make each other fail.
#[test]
fn reserving_never_grows_the_roster() {
    let w = World::new();
    let (event, ben) = (w.create(50, 5 * USD), w.guest());
    let size = || {
        w.env.as_contract(&w.app.address, || {
            let roster: Vec<Address> = w
                .env
                .storage()
                .persistent()
                .get(&Key::Roster(event))
                .unwrap();
            roster.to_xdr(&w.env).len()
        })
    };
    // Ordinary accounts (G...) take 4 bytes more than contract accounts (C...),
    // so an empty roster must already be as big as one full of them.
    let account = Address::from_str(
        &w.env,
        "GDG37OMM76QLZ5PZKC5PQEQOEYLIUYIEEEHU2PJG2TJRJESBBDABNLVP",
    );
    let mut full = Vec::new(&w.env);
    (0..50).for_each(|_| full.push_back(account.clone()));
    let empty = size();
    assert_eq!(empty, full.to_xdr(&w.env).len());

    w.app.reserve(&event, &ben);
    assert!(size() <= empty);
    w.app.cancel_reservation(&event, &ben);
    assert_eq!(size(), empty);
}

/// Rent is estimated before a transaction runs. Topping entries up by a ledger
/// or two on every write would make the real cost drift past the estimate.
#[test]
fn reserving_does_not_top_up_storage() {
    let w = World::new();
    let event = w.create(50, 5 * USD);
    let ttls = || {
        w.env.as_contract(&w.app.address, || {
            let storage = w.env.storage();
            (
                storage.persistent().get_ttl(&Key::Event(event)),
                storage.persistent().get_ttl(&Key::Roster(event)),
                storage.instance().get_ttl(),
            )
        })
    };
    let before = ttls();
    // A minute later, with ledgers closing slightly faster than expected.
    w.env.ledger().with_mut(|l| {
        l.sequence_number += 15;
        l.timestamp += 60;
    });
    w.app.reserve(&event, &w.guest());
    let (e, r, i) = before;
    assert_eq!(ttls(), (e - 15, r - 15, i - 15));
}

type Spoil<'a> = &'a dyn Fn(&mut EventInput);

#[test]
fn create_rejects_bad_input() {
    let w = World::new();
    let text = |n: usize| String::from_str(&w.env, &"x".repeat(n));
    let cases: [(Error, Spoil); 15] = [
        (Error::BadTimes, &|i| i.starts_at = NOW),
        (Error::BadTimes, &|i| {
            i.starts_at = NOW + 60 * DAY + 1;
            i.ends_at = i.starts_at + 1;
        }),
        (Error::BadTimes, &|i| i.ends_at = i.starts_at),
        (Error::BadTimes, &|i| i.ends_at = i.starts_at + 7 * DAY + 1),
        (Error::BadCapacity, &|i| i.capacity = 0),
        (Error::BadCapacity, &|i| i.capacity = 201),
        (Error::BadDeposit, &|i| i.deposit = USD - 1),
        (Error::BadDeposit, &|i| i.deposit = 20 * USD + 1),
        (Error::BadFund, &|i| i.fund = 2),
        (Error::BadText, &|i| i.title = text(0)),
        (Error::BadText, &|i| i.title = text(81)),
        (Error::BadText, &|i| i.place = text(0)),
        (Error::BadText, &|i| i.place = text(121)),
        (Error::BadText, &|i| i.timezone = text(0)),
        (Error::BadText, &|i| i.timezone = text(41)),
    ];
    let key = BytesN::from_array(&w.env, &[7; 32]);
    for (n, (error, spoil)) in cases.iter().enumerate() {
        let mut input = w.input(10, 5 * USD);
        spoil(&mut input);
        let got = w.app.try_create_event(&w.organizer, &input, &key);
        assert_eq!(got, Err(Ok(*error)), "case {n}");
    }
    assert_eq!(w.app.event_count(), 0);
}

#[test]
fn create_accepts_the_limits() {
    let w = World::new();
    let mut input = w.input(200, 20 * USD);
    input.title = String::from_str(&w.env, &"x".repeat(80));
    input.place = String::from_str(&w.env, &"x".repeat(120));
    input.starts_at = NOW + 60 * DAY;
    input.ends_at = input.starts_at + 7 * DAY;
    let key = BytesN::from_array(&w.env, &[7; 32]);

    assert_eq!(w.app.create_event(&w.organizer, &input, &key), 0);
    assert_eq!(w.env.auths()[0].0, w.organizer);
    assert_eq!(w.app.create_event(&w.organizer, &input, &key), 1);
    assert_eq!(w.app.event_count(), 2);
}

fn deploy_with(spoil: impl Fn(&Env, &mut Config)) {
    let w = World::new();
    let mut config = config(&w.env, &w.token.address, &w.funds);
    spoil(&w.env, &mut config);
    w.env.register(ShowUp, (config,));
}

#[test]
#[should_panic(expected = "Error(Contract, #18)")]
fn constructor_rejects_no_funds() {
    deploy_with(|env, c| c.funds = vec![env]);
}

#[test]
#[should_panic(expected = "Error(Contract, #18)")]
fn constructor_rejects_min_above_max() {
    deploy_with(|_, c| c.min_deposit = c.max_deposit + 1);
}

#[test]
#[should_panic(expected = "Error(Contract, #18)")]
fn constructor_rejects_free_deposits() {
    deploy_with(|_, c| c.min_deposit = 0);
}

#[test]
fn unknown_event() {
    let w = World::new();
    let ben = w.guest();
    assert_eq!(w.app.try_get_event(&0), Err(Ok(Error::EventNotFound)));
    assert_eq!(w.app.try_reserve(&0, &ben), Err(Ok(Error::EventNotFound)));
    assert_eq!(w.app.get_reservation(&0, &ben), None);
}
