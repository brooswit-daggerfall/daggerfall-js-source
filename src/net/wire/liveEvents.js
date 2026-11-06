// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - EVENT1's live-event vocabulary
// and validator, a leaf with no dependency on any other wire schema/validator. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.

/**
 * EVENT1 (2026-09-25, Mac: "I wanna do a fun live event for the server ... turn the skies of Daggerfall into a detailed
 * oblivion styled dread in prep for the world bosses. Red lightning and such"). THE LIVE EVENTS A DEV MAY STAGE for
 * every player online at once. A word, not a recipe: what an event LOOKS like is the client's (world/dreadSky.js), so
 * the relay carries one of these names and nothing a stager could shape into anything else. Appended, never
 * reordered or renamed - a client that does not know a word shows no event, so a new one is safe against an old build.
 */
export const LIVE_EVENTS = Object.freeze(['dread', 'sunbaby', 'rocket', 'newera']);   // SUNBABY1: the sun baby's sky of flowers (world/sunbabySky.js), world163; ROCKET1: the rocket's mounds, farting horses and frenzy (world/rocketEvent.js), world253
/** EVENT1: stages a second - a dev's deliberate act, and tokenGate cannot go lower (RED_HZ_MAX's reason). */
export const EVENT_HZ_MAX = 1;
/** EVENT1: the hub's storage key for the event staged now - its own prefix, apart from every one a drain or the hub's
 *  sweep deletes (`hellos`, `look:`, `secret:`, `party:`, `world:`, `acct:`): an event outlives the players who saw it
 *  begin, and ends when a dev ends it. */
export const EVENT_KEY = 'event:live';
/** EVENT1: a live event as the relay says it - `{kind, at}`, a known word and the relay's ms it was staged; null is none. */
export const validLiveEvent = (e) => e != null && typeof e === 'object' && !Array.isArray(e) && LIVE_EVENTS.includes(e.kind) && Number.isSafeInteger(e.at) && e.at > 0;
