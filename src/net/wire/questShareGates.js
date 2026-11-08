// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 6): moved out of src/net/wire.js verbatim - the quest-share rate's byte
// budget, the hub's own receiver-side cooldown floor (questInGate), and the matching per-sender cooldown
// constant QUEST_HUB_MIN_MS. questShareGate itself (the client-side send gate, far later in wire.js) stays
// in wire.js - it is one of the many thin tokenGate-style wrapper functions, and keeps working unchanged
// by referencing this file's facade-imported QUEST_HUB_MIN_MS, the same pattern checkpoint 4 already used
// for its own deferred gates. QUEST_SEND_MS comes from its sibling leaf module (partyTravelRates.js,
// checkpoint 4), an already-extracted leaf file, so this adds no new file to the relay's import graph
// beyond itself. wire.js imports and re-exports this file, so every existing import path and name is
// unchanged.
import { QUEST_SEND_MS } from './partyTravelRates.js';

/** QUEST1: the worst case at home - every OTHER party member sharing at their own outgoing rate. */
/** QUEST1 BUG, same flaw as questShareGate's own (above): tokenGate's bucket cap means a sub-1 rate never passes.
 *  This gated the RECEIVER's side - even a successfully-sent quest share would have been silently dropped here,
 *  every time. Fixed the same way: a cooldown between individually-arriving frames rather than a token bucket.
 *  QUEST_IN_HZ_MAX is kept as the worst-case sustained rate this describes (every other party member sharing at
 *  their own throttled rate); QUEST_IN_MIN_MS is the matching per-frame spacing. */
/** AUDIT PARTY8: the hub's quest fan pays in bytes (server/src/index.js, the quest arm) - a share's frame times the
 *  tabs it reaches. Four MiB a second, borrowing, lets one full party's largest share land whole each second and
 *  makes a second one wait, where the rate gate alone let eight 3.5 MiB fans through. (QUEST_IN_HZ_MAX and
 *  QUEST_IN_MIN_MS, the receiver-side rates this comment once named, had no reader; the receiver's own gate is
 *  questInGate below, per sender at QUEST_HUB_MIN_MS.) */
export const QUEST_ROOM_BYTES_PER_S = 4 * 1024 * 1024;
/** AUDIT DROPS C2: keyed PER SENDER (account) at home, not per room - two members sharing within QUEST_IN_MIN_MS
 *  of each other lost the second share to a per-room cooldown the honest hub was said never to trip. Each sender
 *  is held to half their own floor (QUEST_HUB_MIN_MS), the same rule the hub applies. */
export const questInGate = (at, nowMs) => (at != null && nowMs - at < QUEST_HUB_MIN_MS ? { at, pass: false } : { at: nowMs, pass: true });

/** AUDIT DROPS C1: the hub's own cooldown on one socket's shares - HALF the client's floor (the PARTY_SEND_MS /
 *  partyGate rule: a gate at exactly the client's rate drops the honest client's frame on clock skew - a share at
 *  +9990 ms by the relay's clock was dropped while the client said "Shared"). */
export const QUEST_HUB_MIN_MS = QUEST_SEND_MS / 2;
