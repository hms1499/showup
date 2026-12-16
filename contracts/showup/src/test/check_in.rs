use super::*;
use crate::{Error, Status};
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::testutils::MockAuth;
use soroban_sdk::testutils::MockAuthInvoke;
use soroban_sdk::IntoVal;

struct Door(SigningKey);

impl Door {
    fn new(seed: u8) -> Self {
        Door(SigningKey::from_bytes(&[seed; 32]))
    }

    fn public(&self, w: &World) -> BytesN<32> {
        BytesN::from_array(&w.env, &self.0.verifying_key().to_bytes())
    }

    fn sign(&self, w: &World, app: &ShowUpClient, event: u32, guest: &Address) -> BytesN<64> {
        let message: std::vec::Vec<u8> = app.door_message(&event, guest).iter().collect();
        BytesN::from_array(&w.env, &self.0.sign(&message).to_bytes())
    }
}

/// An event with `door` in charge and Ben on the list, with the doors open.
fn scene(capacity: u32) -> (World, u32, Address, Door) {
    let w = World::new();
    let door = Door::new(1);
    let event = w
        .app
        .create_event(&w.organizer, &w.input(capacity, 5 * USD), &door.public(&w));
    let ben = w.guest();
    w.app.reserve(&event, &ben);
    (w, event, ben, door)
}

#[test]
fn check_in_returns_deposit_at_once() {
    let (w, event, ben, door) = scene(10);
    let e = w.app.get_event(&event);
    w.at(e.input.starts_at);

    w.app
        .check_in(&event, &ben, &door.sign(&w, &w.app, event, &ben));

    assert_eq!(w.token.balance(&ben), PURSE);
    assert_eq!(w.pot(), 0);
    let e = w.app.get_event(&event);
    assert_eq!((e.held, e.checked_in), (0, 1));
    let mine = w.app.get_reservation(&event, &ben).unwrap();
    assert_eq!((mine.spot, mine.status), (1, Status::CheckedIn));
}

#[test]
fn check_in_needs_no_account_auth() {
    let (w, event, ben, door) = scene(10);
    w.at(w.app.get_event(&event).input.starts_at);
    w.app
        .check_in(&event, &ben, &door.sign(&w, &w.app, event, &ben));
    assert!(w.env.auths().is_empty());
}

#[test]
fn bad_signatures_rejected() {
    let (w, event, ben, door) = scene(10);
    let anna = w.guest();
    w.app.reserve(&event, &anna);
    let other_event = w
        .app
        .create_event(&w.organizer, &w.input(10, 5 * USD), &door.public(&w));
    let other_app = w
        .env
        .register(ShowUp, (config(&w.env, &w.token.address, &w.funds),));
    let other_app = ShowUpClient::new(&w.env, &other_app);
    w.at(w.app.get_event(&event).input.starts_at);

    for (why, signature) in [
        ("wrong key", Door::new(2).sign(&w, &w.app, event, &ben)),
        ("other guest", door.sign(&w, &w.app, event, &anna)),
        ("other event", door.sign(&w, &w.app, other_event, &ben)),
        ("other contract", door.sign(&w, &other_app, event, &ben)),
    ] {
        assert!(
            w.app.try_check_in(&event, &ben, &signature).is_err(),
            "{why}"
        );
        assert_eq!(w.pot(), 10 * USD, "{why}");
        assert_eq!(w.app.get_event(&event).checked_in, 0, "{why}");
    }
}

#[test]
fn second_check_in_rejected() {
    let (w, event, ben, door) = scene(10);
    let anna = w.guest();
    w.app.reserve(&event, &anna);
    w.at(w.app.get_event(&event).input.starts_at);
    let signature = door.sign(&w, &w.app, event, &ben);
    w.app.check_in(&event, &ben, &signature);

    assert_eq!(
        w.app.try_check_in(&event, &ben, &signature),
        Err(Ok(Error::NotReserved))
    );
    assert_eq!(w.token.balance(&ben), PURSE);
    assert_eq!(w.pot(), 5 * USD);
}

#[test]
fn gave_up_guest_rejected() {
    let (w, event, ben, door) = scene(10);
    w.app.cancel_reservation(&event, &ben);
    w.at(w.app.get_event(&event).input.starts_at);
    assert_eq!(
        w.app
            .try_check_in(&event, &ben, &door.sign(&w, &w.app, event, &ben)),
        Err(Ok(Error::NotReserved))
    );
}

#[test]
fn door_hours() {
    let (w, event, ben, door) = scene(10);
    let anna = w.guest();
    let late = w.guest();
    w.app.reserve(&event, &anna);
    w.app.reserve(&event, &late);
    let e = w.app.get_event(&event).input;
    let try_at = |time: u64, guest: &Address| {
        w.at(time);
        w.app
            .try_check_in(&event, guest, &door.sign(&w, &w.app, event, guest))
    };

    assert_eq!(
        try_at(e.starts_at - 7_201, &ben),
        Err(Ok(Error::DoorClosed))
    );
    assert_eq!(try_at(e.starts_at - 7_200, &ben), Ok(Ok(())));
    assert_eq!(try_at(e.ends_at + DAY, &anna), Ok(Ok(())));
    assert_eq!(
        try_at(e.ends_at + DAY + 1, &late),
        Err(Ok(Error::DoorClosed))
    );
}

#[test]
fn checked_in_spot_stays_taken() {
    let (w, event, ben, door) = scene(1);
    // Doors are open but the event has not started, so reserving still works.
    w.at(w.app.get_event(&event).input.starts_at - 60);
    w.app
        .check_in(&event, &ben, &door.sign(&w, &w.app, event, &ben));

    assert_eq!(w.app.try_reserve(&event, &w.guest()), Err(Ok(Error::Full)));
    assert_eq!(
        w.app.try_reserve(&event, &ben),
        Err(Ok(Error::AlreadyReserved))
    );
}

#[test]
fn rotated_key() {
    let (w, event, ben, old) = scene(10);
    let new = Door::new(3);
    w.app.set_door_key(&event, &new.public(&w));
    assert_eq!(w.env.auths()[0].0, w.organizer);
    w.at(w.app.get_event(&event).input.starts_at);

    let stale = old.sign(&w, &w.app, event, &ben);
    assert!(w.app.try_check_in(&event, &ben, &stale).is_err());
    w.app
        .check_in(&event, &ben, &new.sign(&w, &w.app, event, &ben));
    assert_eq!(w.token.balance(&ben), PURSE);
}

#[test]
fn only_the_organizer_rotates_the_key() {
    let (w, event, ben, _) = scene(10);
    let key = Door::new(3).public(&w);
    let before = w.app.get_event(&event).door_key;
    let invoke = MockAuthInvoke {
        contract: &w.app.address,
        fn_name: "set_door_key",
        args: (event, key.clone()).into_val(&w.env),
        sub_invokes: &[],
    };
    let as_ben = [MockAuth {
        address: &ben,
        invoke: &invoke,
    }];
    assert!(w
        .app
        .mock_auths(&as_ben)
        .try_set_door_key(&event, &key)
        .is_err());
    assert_eq!(w.app.get_event(&event).door_key, before);
}
