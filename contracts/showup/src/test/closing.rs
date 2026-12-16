use super::*;
use crate::{Error, Status};
use soroban_sdk::{testutils::MockAuth, testutils::MockAuthInvoke, IntoVal, Vec};

fn grace_end(w: &World, event: u32) -> u64 {
    w.app.get_event(&event).input.ends_at + DAY
}

fn check_in(w: &World, event: u32, guest: &Address, door: &Door) {
    w.at(w.app.get_event(&event).input.starts_at);
    w.app
        .check_in(&event, guest, &door.sign(w, &w.app, event, guest));
}

#[test]
fn cancelled_event_refunds_everyone() {
    let w = World::new();
    let event = w.create(10, 5 * USD);
    let guests = [w.guest(), w.guest(), w.guest()];
    for g in &guests {
        w.app.reserve(&event, g);
    }
    let list = Vec::from_array(&w.env, guests.clone());

    w.app.cancel_event(&event);
    assert_eq!(w.env.auths()[0].0, w.organizer);
    // No authorization at all: a stranger can press the button.
    w.env.set_auths(&[]);
    assert_eq!(w.app.refund(&event, &list), 3);

    for g in &guests {
        assert_eq!(w.token.balance(g), PURSE);
        let mine = w.app.get_reservation(&event, g).unwrap();
        assert_eq!(mine.status, Status::Refunded);
    }
    assert_eq!(w.app.refund(&event, &list), 0);
    assert_eq!(w.pot(), 0);
    assert_eq!(w.app.get_event(&event).held, 0);
}

#[test]
fn refund_skips_unpayable_guests() {
    let (w, event, ben, door) = scene(10);
    let (anna, quitter, stranger) = (w.guest(), w.guest(), w.guest());
    w.app.reserve(&event, &anna);
    w.app.reserve(&event, &quitter);
    w.app.cancel_reservation(&event, &quitter);
    check_in(&w, event, &ben, &door);
    w.app.cancel_event(&event);

    let list = vec![
        &w.env,
        anna.clone(),
        anna.clone(),
        stranger.clone(),
        quitter.clone(),
        ben.clone(),
    ];
    assert_eq!(w.app.refund(&event, &list), 1);
    for g in [&anna, &stranger, &quitter, &ben] {
        assert_eq!(w.token.balance(g), PURSE);
    }
}

#[test]
fn refund_batch_limit() {
    let w = World::new();
    let event = w.create(10, 5 * USD);
    w.app.cancel_event(&event);
    let many = |n: usize| {
        let mut list = Vec::new(&w.env);
        (0..n).for_each(|_| list.push_back(w.organizer.clone()));
        list
    };
    assert_eq!(w.app.try_refund(&event, &many(50)), Ok(Ok(0)));
    assert_eq!(
        w.app.try_refund(&event, &many(51)),
        Err(Ok(Error::NotRefundable))
    );
}

#[test]
fn no_refund_while_the_event_is_on() {
    let (w, event, ben, _) = scene(10);
    let list = vec![&w.env, ben];
    assert_eq!(
        w.app.try_refund(&event, &list),
        Err(Ok(Error::NotRefundable))
    );
    w.at(grace_end(&w, event));
    assert_eq!(
        w.app.try_refund(&event, &list),
        Err(Ok(Error::NotRefundable))
    );
}

#[test]
fn cancel_after_some_checked_in() {
    let (w, event, ben, door) = scene(10);
    let anna = w.guest();
    w.app.reserve(&event, &anna);
    check_in(&w, event, &ben, &door);
    w.app.cancel_event(&event);

    assert_eq!(
        w.app
            .refund(&event, &vec![&w.env, ben.clone(), anna.clone()]),
        1
    );
    assert_eq!(w.token.balance(&ben), PURSE);
    assert_eq!(w.token.balance(&anna), PURSE);
}

#[test]
fn cancel_window() {
    let w = World::new();
    let (first, second) = (w.create(10, 5 * USD), w.create(10, 5 * USD));
    w.at(grace_end(&w, first));
    w.app.cancel_event(&first);
    assert_eq!(w.app.try_cancel_event(&first), Err(Ok(Error::Cancelled)));
    w.at(grace_end(&w, second) + 1);
    assert_eq!(w.app.try_cancel_event(&second), Err(Ok(Error::GraceOver)));
}

#[test]
fn only_the_organizer_cancels() {
    let (w, event, ben, _) = scene(10);
    let invoke = MockAuthInvoke {
        contract: &w.app.address,
        fn_name: "cancel_event",
        args: (event,).into_val(&w.env),
        sub_invokes: &[],
    };
    let as_ben = [MockAuth {
        address: &ben,
        invoke: &invoke,
    }];
    assert!(w.app.mock_auths(&as_ben).try_cancel_event(&event).is_err());
    assert!(!w.app.get_event(&event).cancelled);
}

#[test]
fn cancelled_event_blocks_everything_but_refunds() {
    let (w, event, ben, door) = scene(10);
    w.app.cancel_event(&event);
    assert_eq!(
        w.app.try_reserve(&event, &w.guest()),
        Err(Ok(Error::Cancelled))
    );
    assert_eq!(
        w.app.try_cancel_reservation(&event, &ben),
        Err(Ok(Error::Cancelled))
    );
    w.at(w.app.get_event(&event).input.starts_at);
    assert_eq!(
        w.app
            .try_check_in(&event, &ben, &door.sign(&w, &w.app, event, &ben)),
        Err(Ok(Error::Cancelled))
    );
    w.at(grace_end(&w, event) + 1);
    assert_eq!(w.app.try_settle(&event), Err(Ok(Error::NotSettleable)));
}

#[test]
fn nobody_checked_in_refunds_everyone() {
    let (w, event, ben, _) = scene(10);
    w.at(grace_end(&w, event) + 1);
    assert_eq!(w.app.try_settle(&event), Err(Ok(Error::NotSettleable)));
    assert_eq!(w.app.refund(&event, &vec![&w.env, ben.clone()]), 1);
    assert_eq!(w.token.balance(&ben), PURSE);
}

#[test]
fn settle_sends_no_shows_to_fund() {
    let (w, event, ben, door) = scene(10);
    let absent = [w.guest(), w.guest()];
    for g in &absent {
        w.app.reserve(&event, g);
    }
    check_in(&w, event, &ben, &door);
    w.at(grace_end(&w, event) + 1);
    w.env.set_auths(&[]);

    w.app.settle(&event);

    assert_eq!(w.token.balance(&w.funds[0]), 10 * USD);
    assert_eq!(w.token.balance(&w.funds[1]), 0);
    assert_eq!(w.token.balance(&w.organizer), 0);
    assert_eq!(w.pot(), 0);
    let e = w.app.get_event(&event);
    assert!(e.settled && e.held == 0);
    // Settled means settled: no second payment, no late refund.
    assert_eq!(w.app.try_settle(&event), Err(Ok(Error::AlreadySettled)));
    assert_eq!(
        w.app.try_refund(&event, &vec![&w.env, absent[0].clone()]),
        Err(Ok(Error::NotRefundable))
    );
    assert_eq!(w.token.balance(&w.funds[0]), 10 * USD);
}

#[test]
fn settle_pays_the_chosen_fund() {
    let w = World::new();
    let door = Door::new(1);
    let mut input = w.input(10, 5 * USD);
    input.fund = 1;
    let event = w.app.create_event(&w.organizer, &input, &door.public(&w));
    let (ben, absent) = (w.guest(), w.guest());
    w.app.reserve(&event, &ben);
    w.app.reserve(&event, &absent);
    check_in(&w, event, &ben, &door);
    w.at(grace_end(&w, event) + 1);
    w.app.settle(&event);
    assert_eq!(w.token.balance(&w.funds[1]), 5 * USD);
    assert_eq!(w.token.balance(&w.funds[0]), 0);
}

#[test]
fn settle_with_no_absentees() {
    let (w, event, ben, door) = scene(10);
    check_in(&w, event, &ben, &door);
    w.at(grace_end(&w, event) + 1);
    w.app.settle(&event);
    assert!(w.app.get_event(&event).settled);
    assert_eq!(w.token.balance(&w.funds[0]), 0);
}

#[test]
fn settle_too_early() {
    let (w, event, ben, door) = scene(10);
    check_in(&w, event, &ben, &door);
    w.at(grace_end(&w, event));
    assert_eq!(w.app.try_settle(&event), Err(Ok(Error::NotSettleable)));
}

#[test]
fn stray_transfer_is_harmless() {
    let (w, event, ben, door) = scene(10);
    let (anna, absent) = (w.guest(), w.guest());
    w.app.reserve(&event, &absent);
    w.token.transfer(&anna, &w.app.address, &(3 * USD));
    check_in(&w, event, &ben, &door);
    w.at(grace_end(&w, event) + 1);
    w.app.settle(&event);
    assert_eq!(w.token.balance(&w.funds[0]), 5 * USD);
    assert_eq!(w.pot(), 3 * USD);
}

#[test]
fn entries_outlive_grace() {
    let (w, event, ben, _) = scene(10);
    let later = grace_end(&w, event) + DAY;
    let ledgers = (later - NOW) / 5;
    w.env
        .ledger()
        .with_mut(|l| l.sequence_number += ledgers as u32);
    w.at(later);
    assert_eq!(w.app.refund(&event, &vec![&w.env, ben.clone()]), 1);
    assert_eq!(w.token.balance(&ben), PURSE);
}
