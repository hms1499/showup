use soroban_sdk::{contracterror, contracttype, Address, BytesN, String, Vec};

/// A place that receives the deposits of people who don't come.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Fund {
    pub name: String,
    pub address: Address,
}

/// Fixed at deployment. Nobody can change it afterwards.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub token: Address,
    pub funds: Vec<Fund>,
    pub min_deposit: i128,
    pub max_deposit: i128,
    /// How long after the end guests can still be checked in.
    pub grace_secs: u64,
    /// How long before the start a spot can no longer be given up.
    pub cutoff_secs: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EventInput {
    pub title: String,
    pub place: String,
    /// IANA name such as "Europe/Berlin", for display only.
    pub timezone: String,
    pub starts_at: u64,
    pub ends_at: u64,
    pub capacity: u32,
    pub deposit: i128,
    /// Index into `Config::funds`.
    pub fund: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Event {
    pub organizer: Address,
    pub input: EventInput,
    pub door_key: BytesN<32>,
    /// Deposits this event has in the contract right now.
    pub held: u32,
    pub checked_in: u32,
    pub cancelled: bool,
    pub settled: bool,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Reserved,
    GaveUp,
    CheckedIn,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Reservation {
    /// From 1 to the event's capacity.
    pub spot: u32,
    pub status: Status,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    EventNotFound = 1,
    BadTimes = 2,
    BadCapacity = 3,
    BadDeposit = 4,
    BadFund = 5,
    BadText = 6,
    AlreadyReserved = 7,
    Full = 8,
    Started = 9,
    Cancelled = 10,
    NotReserved = 11,
    CutoffPassed = 12,
    DoorClosed = 13,
    GraceOver = 14,
    NotRefundable = 15,
    NotSettleable = 16,
    AlreadySettled = 17,
    BadConfig = 18,
}
