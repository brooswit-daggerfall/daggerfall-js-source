// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - the hub's own act-repeat
// cooldown and its idle-account sweep bounds (AUDIT SOC's "four lenses"). A leaf with no dependency on any
// other wire schema/validator. wire.js imports and re-exports this file, so every existing import path and
// name is unchanged.

// AUDIT SOC (2026-09-16, Mac: "Can we do an audit of everything just merged. Just want it to be perfection"): the
// hub's four lenses found the bounds SOC1 had not written, and they live here beside the ones it had.
/** AUDIT SOC A1/A8: the least time between two acts of one KIND at the SAME target from one account - a friend
 *  request or a party invite re-sent inside it is 'already asked': nothing written, nothing fanned. The room-wide
 *  chat law bounds what everyone hears; a DIRECTED act costs its target a state frame and a chat line, and a
 *  request/cancel pair measured as a 40x amplifier aimed at one player. */
export const SOCIAL_REPEAT_MS = 60_000;
/** AUDIT SOC A3: an account NOBODY'S LIST NAMES - no friends, no request either way, no live invite, no party - is
 *  forgotten this long after it was last seen. "A friend list that forgets people is worse than a kilobyte" stands
 *  for every account a list names; a record no list names dangles nothing when it goes, and without this one script
 *  at the hello gate's rate minted 4.3 million permanent records a day. */
export const ACCOUNT_IDLE_MS = 30 * 24 * 3600 * 1000;
/** AUDIT SOC A3/A4: the hub sweeps on an alarm this often, one bounded page of records and of parties per firing
 *  (SWEEP_PAGE, the runtime's batch size), and a page that was full is followed SWEEP_STEP_MS later. */
export const ACCOUNT_SWEEP_MS = 6 * 3600 * 1000;
export const SWEEP_STEP_MS = 60_000;
export const SWEEP_PAGE = 128;
