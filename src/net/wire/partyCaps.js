// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - the friend-list, party-size and
// party-invite/seat-lifetime bounds. A leaf with no dependency on any other wire schema/validator. wire.js
// imports and re-exports this file, so every existing import path and name is unchanged.

/** The most friends an account keeps. */
export const FRIENDS_MAX = 64;
/** The most requests an account holds each way, and the most party invites it holds. */
export const PENDING_MAX = 32;
/** A party's size. SOC1 shipped Mac's "4 person party system"; PARTY8 (Mac, 2026-09-22: "increase the party limit
 *  to 8") doubles it. Every rate the hub and the client derive from it (PARTY_IN_HZ_MAX, QUEST_IN_HZ_MAX,
 *  QUEST_IN_MIN_MS) follows, and the relay version below moves with it - a party of five is a frame a world93 client
 *  refuses. */
export const PARTY_MAX = 8;
/** The most invites one party has outstanding at once. */
export const PARTY_INVITES_MAX = 8;
/** How long a party invite stands before it is nothing. */
export const INVITE_TTL_MS = 120_000;
/** How long a party seat is kept for a member that went offline - a page refresh, a dropped line - before it lapses. */
export const PARTY_OFFLINE_MS = 5 * 60 * 1000;
/** The most tabs (peer ids) one account is named with in a row - an account with more is not one person. */
export const ACCOUNT_TABS_MAX = 8;
/** A place name's bound on a party pose (UTF-16 units). */
export const PARTY_LOC_MAX = 32;
