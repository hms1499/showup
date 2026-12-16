use super::*;
use proptest::prelude::*;

#[derive(Clone, Debug)]
enum Action {
    Reserve(u32, usize),
    GiveUp(u32, usize),
    CheckIn(u32, usize),
    Cancel(u32),
    Refund(u32, usize),
    RefundAll(u32),
    Settle(u32),
    Wait(u64),
    UntilDoorsOpen,
    UntilGraceOver,
}

fn action() -> impl Strategy<Value = Action> {
    let (e, g) = (0..2u32, 0..5usize);
    prop_oneof![
        5 => (e.clone(), g.clone()).prop_map(|(e, g)| Action::Reserve(e, g)),
        2 => (e.clone(), g.clone()).prop_map(|(e, g)| Action::GiveUp(e, g)),
        5 => (e.clone(), g.clone()).prop_map(|(e, g)| Action::CheckIn(e, g)),
        1 => e.clone().prop_map(Action::Cancel),
        2 => (e.clone(), g).prop_map(|(e, g)| Action::Refund(e, g)),
        1 => e.clone().prop_map(Action::RefundAll),
        2 => e.prop_map(Action::Settle),
        1 => (1..DAY).prop_map(Action::Wait),
        2 => Just(Action::UntilDoorsOpen),
        1 => Just(Action::UntilGraceOver),
    ]
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 256, failure_persistence: None, ..Default::default() })]

    /// Whatever anyone does, in any order: the contract holds exactly the
    /// deposits it owes, nobody profits, and no money appears or vanishes.
    #[test]
    fn every_deposit_is_accounted_for(actions in prop::collection::vec(action(), 1..40)) {
        let w = World::new();
        w.env.cost_estimate().budget().reset_unlimited();
        let door = Door::new(1);
        let deposits = [5 * USD, 7 * USD];
        for deposit in deposits {
            w.app.create_event(&w.organizer, &w.input(3, deposit), &door.public(&w));
        }
        let guests: std::vec::Vec<Address> = (0..5).map(|_| w.guest()).collect();
        let everyone = soroban_sdk::Vec::from_slice(&w.env, &guests);
        let times = w.app.get_event(&0).input;
        let (doors_open, grace_over) = (times.starts_at - 7_200, times.ends_at + DAY + 1);
        let mut now = NOW;

        for action in actions {
            // Most attempts are refused. Only the books matter here.
            match action {
                Action::Reserve(e, g) => drop(w.app.try_reserve(&e, &guests[g])),
                Action::GiveUp(e, g) => drop(w.app.try_cancel_reservation(&e, &guests[g])),
                Action::CheckIn(e, g) => {
                    let signature = door.sign(&w, &w.app, e, &guests[g]);
                    drop(w.app.try_check_in(&e, &guests[g], &signature));
                }
                Action::Cancel(e) => drop(w.app.try_cancel_event(&e)),
                Action::Refund(e, g) => {
                    drop(w.app.try_refund(&e, &vec![&w.env, guests[g].clone()]));
                }
                Action::RefundAll(e) => drop(w.app.try_refund(&e, &everyone)),
                Action::Settle(e) => drop(w.app.try_settle(&e)),
                Action::Wait(secs) => now += secs,
                Action::UntilDoorsOpen => now = now.max(doors_open),
                Action::UntilGraceOver => now = now.max(grace_over),
            }

            w.at(now);

            let owed: i128 = (0..2u32)
                .map(|e| w.app.get_event(&e).held as i128 * deposits[e as usize])
                .sum();
            prop_assert_eq!(w.pot(), owed);
            let mut total = w.pot() + w.token.balance(&w.funds[0]) + w.token.balance(&w.funds[1]);
            for guest in &guests {
                prop_assert!(w.token.balance(guest) <= PURSE);
                total += w.token.balance(guest);
            }
            prop_assert_eq!(total, 5 * PURSE);
            prop_assert_eq!(w.token.balance(&w.organizer), 0);
        }
    }
}
