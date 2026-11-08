// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - the party pose send rate, the
// traveller-mark (region-channel) cadence bounds, and the quest-share client-side floor. A leaf with no
// dependency on any other wire schema/validator. wire.js imports and re-exports this file, so every
// existing import path and name is unchanged.

/** The most party poses a socket may send a second; the client sends one a second at most, and only when it changed. */
export const PARTY_HZ_MAX = 2;
/** The client's own floor between two party poses, ms (half the relay's rate, so a late one never trips the gate). */
export const PARTY_SEND_MS = 1000;
/** TV3 (2026-09-28, bible/06-Systems/Travel-View.md, Mac: "being able to see other players traveling also"; his call:
 *  "Region-wide from the start"): THE TRAVELLER MARK - where a player stands in their REGION, told on the region channel
 *  every online client already holds (`chat:region.N`, CHAT_REGION_PREFIX), kept on the socket's attachment and fanned
 *  to the room. A mark is a map pixel, a byte fraction within it each way, a heading byte, the way they go (foot, horse,
 *  cart, ship) and whether a Travel Options journey drives them - {px, py, fx, fy, h, m, tv}, nothing else: the NAME
 *  is the relay's, off the verified token (`badged`), never the frame's.
 *
 *  THE COST IS THE CADENCE (RELAY-H1's figure: a room awake a whole hour is ~460 GB-s of the free tier's 13,000 a day).
 *  A frame wakes the region's object and it stays in memory a few seconds after, so a cadence under that window keeps a
 *  region awake for as long as anyone in it moves. The floor is TRAV_SEND_MIN_MS, a pixel crossing sends (at the
 *  floor), a standing player refreshes every TRAV_KEEPALIVE_MS, and a client ALONE in its region sends nothing at all
 *  (the room's own join tells it when someone arrives, and the joiner's welcome carries the mark from then on). */
export const TRAV_SEND_MIN_MS = 10_000;
/** TV3: a standing player's mark is refreshed this often (ms) - and a mark older than TRAV_STALE_MS is gone, at the
 *  relay's welcome and in the client's book, so a player whose client died mid-road does not stand there for ever. */
export const TRAV_KEEPALIVE_MS = 120_000;
export const TRAV_STALE_MS = 300_000;
/** TV3: the hub's cooldown on one socket's marks - half the client's floor (AUDIT DROPS C1's rule: a gate at exactly
 *  the client's rate drops the honest client's frame on clock skew). */
export const TRAV_HUB_MIN_MS = TRAV_SEND_MIN_MS / 2;
/** TV3: the most marks one region room fans a second, every socket together (AUDIT CHAT A2's room-wide law) - and so
 *  the most a client takes in from its region; the most a joiner's welcome carries. */
export const TRAV_ROOM_HZ_MAX = 20;
export const TRAV_IN_HZ_MAX = TRAV_ROOM_HZ_MAX;
export const TRAV_WELCOME_MAX = 256;
/** TV3: the ways a traveller goes, by the mark's `m`. */
export const TRAV_MODES = Object.freeze(['foot', 'horse', 'cart', 'ship']);
/** The client's own floor between two quest shares, ms - QUEST_HZ_MAX's own period (one every ten seconds), so the
 *  client never even tries a send the hub would only drop. */
export const QUEST_SEND_MS = 10_000;
