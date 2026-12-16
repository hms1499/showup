import {Address} from '@stellar/stellar-sdk';

    /**
 * A place that receives the deposits of people who don't come.
 */
export interface Fund {
  address: string;
  name: string;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "EventNotFound" },
  2 : { message: "BadTimes" },
  3 : { message: "BadCapacity" },
  4 : { message: "BadDeposit" },
  5 : { message: "BadFund" },
  6 : { message: "BadText" },
  7 : { message: "AlreadyReserved" },
  8 : { message: "Full" },
  9 : { message: "Started" },
  10 : { message: "Cancelled" },
  11 : { message: "NotReserved" },
  12 : { message: "CutoffPassed" },
  13 : { message: "DoorClosed" },
  14 : { message: "GraceOver" },
  15 : { message: "NotRefundable" },
  16 : { message: "NotSettleable" },
  17 : { message: "AlreadySettled" },
  18 : { message: "BadConfig" }
}

/**
 * Struct: Event
 */
export interface Event {
  cancelled: boolean;
  checked_in: number;
  door_key: Uint8Array;
  /**
   * Deposits this event has in the contract right now.
   */
  held: number;
  input: EventInput;
  organizer: string;
  settled: boolean;
}

/**
 * Fixed at deployment. Nobody can change it afterwards.
 */
export interface Config {
  /**
   * How long before the start a spot can no longer be given up.
   */
  cutoff_secs: bigint;
  funds: Array<Fund>;
  /**
   * How long after the end guests can still be checked in.
   */
  grace_secs: bigint;
  max_deposit: bigint;
  min_deposit: bigint;
  token: string;
}

/**
 * Union: Status
 */
 export type Status =
  { tag: "Reserved"; values: void } |
  { tag: "GaveUp"; values: void } |
  { tag: "CheckedIn"; values: void } |
  { tag: "Refunded"; values: void };

/**
 * Struct: EventInput
 */
export interface EventInput {
  capacity: number;
  deposit: bigint;
  ends_at: bigint;
  /**
   * Index into `Config::funds`.
   */
  fund: number;
  place: string;
  starts_at: bigint;
  /**
   * IANA name such as "Europe/Berlin", for display only.
   */
  timezone: string;
  title: string;
}

/**
 * Struct: Reservation
 */
export interface Reservation {
  /**
   * From 1 to the event's capacity.
   */
  spot: number;
  status: Status;
}
    
    