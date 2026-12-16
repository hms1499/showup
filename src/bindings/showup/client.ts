import {Event, Config, EventInput, Status, Reservation} from './types';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address} from '@stellar/stellar-sdk';

export interface Client {
  /**
   * Return deposits after a cancelled event, or one where nobody was checked
   * in. Anyone may call this, for up to 50 guests at a time. Guests with no
   * deposit here are skipped. Returns how many were paid.
   */
  refund(args: { event_id: number; attendees: Array<string | Address> }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
  /**
   * Once the grace period is over, send the deposits of people who didn't
   * come to the event's fund. Anyone may call this.
   */
  settle(args: { event_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Put down the deposit and take the first free spot. Returns its number.
   */
  reserve(args: { event_id: number; attendee: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
  /**
   * Check a guest in and return their deposit at once.
   *
   * Anyone may submit this. What counts is the door key's signature over
   * `door_message`, so whoever scans tickets needs no account.
   */
  check_in(args: { event_id: number; attendee: string | Address; signature: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  get_event(args: { event_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Event, Error>>>;
  get_config(options?: MethodOptions): Promise<AssembledTransaction<Config>>;
  /**
   * Event IDs run from 0 to one less than this.
   */
  event_count(options?: MethodOptions): Promise<AssembledTransaction<number>>;
  /**
   * Call the event off. Every deposit still held can then be refunded.
   */
  cancel_event(args: { event_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Create an event and return its ID. `door_key` is the public key whose
   * signatures check guests in.
   */
  create_event(args: { organizer: string | Address; input: EventInput; door_key: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
  /**
   * The bytes the door key signs. They name the network, this contract, the
   * event and the guest, so a signature is useless anywhere else.
   */
  door_message(args: { event_id: number; attendee: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Uint8Array>>;
  /**
   * Replace the door key, for a lost phone or a new helper. Signatures from
   * the old key stop working.
   */
  set_door_key(args: { event_id: number; door_key: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Taken spots among the `limit` spots after the first `start`, at most 50
   * at a time. Each item is the spot number, the guest and their status.
   */
  list_attendees(args: { event_id: number; start: number; limit: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Array<[number, string, Status]>, Error>>>;
  get_reservation(args: { event_id: number; attendee: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Reservation | null>>;
  /**
   * Give up a spot before the cutoff and get the deposit back.
   */
  cancel_reservation(args: { event_id: number; attendee: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAAAAAAAMZSZXR1cm4gZGVwb3NpdHMgYWZ0ZXIgYSBjYW5jZWxsZWQgZXZlbnQsIG9yIG9uZSB3aGVyZSBub2JvZHkgd2FzIGNoZWNrZWQKaW4uIEFueW9uZSBtYXkgY2FsbCB0aGlzLCBmb3IgdXAgdG8gNTAgZ3Vlc3RzIGF0IGEgdGltZS4gR3Vlc3RzIHdpdGggbm8KZGVwb3NpdCBoZXJlIGFyZSBza2lwcGVkLiBSZXR1cm5zIGhvdyBtYW55IHdlcmUgcGFpZC4AAAAAAAZyZWZ1bmQAAAAAAAIAAAAAAAAACGV2ZW50X2lkAAAABAAAAAAAAAAJYXR0ZW5kZWVzAAAAAAAD6gAAABMAAAABAAAD6QAAAAQAAAAD", "AAAAAAAAAHVPbmNlIHRoZSBncmFjZSBwZXJpb2QgaXMgb3Zlciwgc2VuZCB0aGUgZGVwb3NpdHMgb2YgcGVvcGxlIHdobyBkaWRuJ3QKY29tZSB0byB0aGUgZXZlbnQncyBmdW5kLiBBbnlvbmUgbWF5IGNhbGwgdGhpcy4AAAAAAAAGc2V0dGxlAAAAAAABAAAAAAAAAAhldmVudF9pZAAAAAQAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAEZQdXQgZG93biB0aGUgZGVwb3NpdCBhbmQgdGFrZSB0aGUgZmlyc3QgZnJlZSBzcG90LiBSZXR1cm5zIGl0cyBudW1iZXIuAAAAAAAHcmVzZXJ2ZQAAAAACAAAAAAAAAAhldmVudF9pZAAAAAQAAAAAAAAACGF0dGVuZGVlAAAAEwAAAAEAAAPpAAAABAAAAAM=", "AAAAAAAAALNDaGVjayBhIGd1ZXN0IGluIGFuZCByZXR1cm4gdGhlaXIgZGVwb3NpdCBhdCBvbmNlLgoKQW55b25lIG1heSBzdWJtaXQgdGhpcy4gV2hhdCBjb3VudHMgaXMgdGhlIGRvb3Iga2V5J3Mgc2lnbmF0dXJlIG92ZXIKYGRvb3JfbWVzc2FnZWAsIHNvIHdob2V2ZXIgc2NhbnMgdGlja2V0cyBuZWVkcyBubyBhY2NvdW50LgAAAAAIY2hlY2tfaW4AAAADAAAAAAAAAAhldmVudF9pZAAAAAQAAAAAAAAACGF0dGVuZGVlAAAAEwAAAAAAAAAJc2lnbmF0dXJlAAAAAAAD7gAAAEAAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAJZ2V0X2V2ZW50AAAAAAAAAQAAAAAAAAAIZXZlbnRfaWQAAAAEAAAAAQAAA+kAAAfQAAAABUV2ZW50AAAAAAAAAw==", "AAAAAAAAAAAAAAAKZ2V0X2NvbmZpZwAAAAAAAAAAAAEAAAfQAAAABkNvbmZpZwAA", "AAAAAAAAACtFdmVudCBJRHMgcnVuIGZyb20gMCB0byBvbmUgbGVzcyB0aGFuIHRoaXMuAAAAAAtldmVudF9jb3VudAAAAAAAAAAAAQAAAAQ=", "AAAAAAAAAEJDYWxsIHRoZSBldmVudCBvZmYuIEV2ZXJ5IGRlcG9zaXQgc3RpbGwgaGVsZCBjYW4gdGhlbiBiZSByZWZ1bmRlZC4AAAAAAAxjYW5jZWxfZXZlbnQAAAABAAAAAAAAAAhldmVudF9pZAAAAAQAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAGFDcmVhdGUgYW4gZXZlbnQgYW5kIHJldHVybiBpdHMgSUQuIGBkb29yX2tleWAgaXMgdGhlIHB1YmxpYyBrZXkgd2hvc2UKc2lnbmF0dXJlcyBjaGVjayBndWVzdHMgaW4uAAAAAAAADGNyZWF0ZV9ldmVudAAAAAMAAAAAAAAACW9yZ2FuaXplcgAAAAAAABMAAAAAAAAABWlucHV0AAAAAAAH0AAAAApFdmVudElucHV0AAAAAAAAAAAACGRvb3Jfa2V5AAAD7gAAACAAAAABAAAD6QAAAAQAAAAD", "AAAAAAAAAIVUaGUgYnl0ZXMgdGhlIGRvb3Iga2V5IHNpZ25zLiBUaGV5IG5hbWUgdGhlIG5ldHdvcmssIHRoaXMgY29udHJhY3QsIHRoZQpldmVudCBhbmQgdGhlIGd1ZXN0LCBzbyBhIHNpZ25hdHVyZSBpcyB1c2VsZXNzIGFueXdoZXJlIGVsc2UuAAAAAAAADGRvb3JfbWVzc2FnZQAAAAIAAAAAAAAACGV2ZW50X2lkAAAABAAAAAAAAAAIYXR0ZW5kZWUAAAATAAAAAQAAAA4=", "AAAAAAAAAGFSZXBsYWNlIHRoZSBkb29yIGtleSwgZm9yIGEgbG9zdCBwaG9uZSBvciBhIG5ldyBoZWxwZXIuIFNpZ25hdHVyZXMgZnJvbQp0aGUgb2xkIGtleSBzdG9wIHdvcmtpbmcuAAAAAAAADHNldF9kb29yX2tleQAAAAIAAAAAAAAACGV2ZW50X2lkAAAABAAAAAAAAAAIZG9vcl9rZXkAAAPuAAAAIAAAAAEAAAPpAAAAAgAAAAM=", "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"]),
      options
    );
  }

   static deploy<T = Client>(args: { config: Config }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    refund : this.txFromJson<Result<number, Error>>,  settle : this.txFromJson<Result<null, Error>>,  reserve : this.txFromJson<Result<number, Error>>,  check_in : this.txFromJson<Result<null, Error>>,  get_event : this.txFromJson<Result<Event, Error>>,  get_config : this.txFromJson<Config>,  event_count : this.txFromJson<number>,  cancel_event : this.txFromJson<Result<null, Error>>,  create_event : this.txFromJson<Result<number, Error>>,  door_message : this.txFromJson<Uint8Array>,  set_door_key : this.txFromJson<Result<null, Error>>,  list_attendees : this.txFromJson<Result<Array<[number, string, Status]>, Error>>,  get_reservation : this.txFromJson<Reservation | null>,  cancel_reservation : this.txFromJson<Result<null, Error>>
  };

  /** @deprecated Use fromJson instead. */
  public readonly fromJSON = this.fromJson;

}