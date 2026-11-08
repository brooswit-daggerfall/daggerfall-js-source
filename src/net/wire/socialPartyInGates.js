// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 6): moved out of src/net/wire.js verbatim - the client's incoming-side
// gates on social, note and party frames (AUDIT SOC B3). Deferred from checkpoint 4 (the rest of the SOC1
// block) because these call tokenGate, which was not yet its own leaf module; tokenGate.js (checkpoint 5)
// now makes this safe. SOCIAL_ROOM_HZ_MAX, PARTY_HZ_MAX and PARTY_MAX come from their sibling leaf modules
// (socialRoomLaw.js, partyTravelRates.js and partyCaps.js, checkpoint 4), all already-extracted leaf
// files, so this adds no new file to the relay's import graph beyond itself. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.
import { tokenGate } from './tokenGate.js';
import { SOCIAL_ROOM_HZ_MAX } from './socialRoomLaw.js';
import { PARTY_HZ_MAX } from './partyTravelRates.js';
import { PARTY_MAX } from './partyCaps.js';

/** AUDIT SOC B3: the client's gate on social frames COMING IN, per room - CHAT-G's law, again: the relay is the
 *  player's choice, and a frame it pushes faster than an honest hub could is not the port's. An honest hub spends at
 *  most its room budget in derived frames (SOCIAL_ROOM_HZ_MAX), and the hello gate's rate in presence, so this admits
 *  an honest hub at full tilt. */
export const SOCIAL_IN_HZ_MAX = SOCIAL_ROOM_HZ_MAX;
export const socialInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SOCIAL_IN_HZ_MAX);
/** AUDIT SOC B3: a note or an error becomes a CHAT LINE (a line nobody sent), and net/chat.js keeps CHAT_KEEP of them -
 *  so those two kinds carry a rate of their own, well under the chat's, because an honest hub's notes are bounded by
 *  the reader's own lists (PENDING_MAX requests, PENDING_MAX invites, a party of PARTY_MAX). */
export const NOTE_IN_HZ_MAX = 10;
export const noteInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, NOTE_IN_HZ_MAX);
/** AUDIT SOC B3: the poses of a party's other members, at PARTY_HZ_MAX each. */
export const PARTY_IN_HZ_MAX = PARTY_HZ_MAX * (PARTY_MAX - 1);
export const partyInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PARTY_IN_HZ_MAX);
