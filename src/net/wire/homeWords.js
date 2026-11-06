// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - QUEST-HOME's home-order rate
// bounds and home-word validators. homeMapIdOk/homeBuildingKeyOk/HOME_ORDER_KEYS_MAX were already a direct
// wire.js import (from net/homeLaw.js, earlier in the file) before this file existed, so that file's own
// position in the relay's import graph is unchanged. wire.js imports and re-exports this file, so every
// existing import path and name is unchanged.
import { homeMapIdOk, homeBuildingKeyOk, HOME_ORDER_KEYS_MAX } from '../homeLaw.js';

/**
 * FIELD BUGS 2026-10-14 QUEST-HOME (Mac, 2026-10-15: "Close both"): A HOME THAT MOVED, SAID TO EVERY PAGE ONLINE. A page
 * reads every town's homes at its boot (server-account/src/homes.js homeLayouts) and knows nothing of a house bought
 * after it, so a quest could still pick its residence in one. The service answers each act that moves a home with a
 * signed home order (identityToken.js mintHomeOrder), the acting client carries it to the hub, and the hub - the one room
 * every online player holds a socket to - checks it with the key it holds and fans it as a home word to everyone:
 * `{t:'home', l:[{m, u, d, i}]}`, town `m`'s buildings `u` homes now and `d` homes no more, `i` the order's second. The hub
 * also holds the words of the last HOME_WORDS_KEEP_MS (HOME_WORDS_MAX at most) and says them on every welcome, so a page
 * whose boot read went out before a purchase and whose hub link opened after it still hears it.
 *
 * Orders a socket may carry a second - GUILD_ORDER_HZ_MAX's reason: a home moves a few times a day, and the gate is there
 * so a socket cannot make the hub verify signatures without limit.
 */
export const HOME_ORDER_HZ_MAX = 1;
/** QUEST-HOME: how long the client keeps a home order to carry to a hub socket welcomed after it - GUILD_ORDER_KEEP_MS's
 *  number and reason. */
export const HOME_ORDER_KEEP_MS = 50_000;
/** QUEST-HOME: how long the hub holds a home word for a page that joins after it, and how many it holds. */
export const HOME_WORDS_KEEP_MS = 10 * 60_000;
export const HOME_WORDS_MAX = 128;
/** QUEST-HOME: the hub's storage key for the words it holds - its own prefix, apart from every one a drain or the hub's
 *  sweep deletes (EVENT_KEY's reason). */
export const HOME_WORDS_KEY = 'homewords:held';
/** QUEST-HOME: home words a page takes in a second - a frame is a list (a welcome's whole held list is one), and the
 *  relay is the player's own choice (`?server=`), so what one says is gated coming in as a chat line is. */
export const HOME_IN_HZ_MAX = 4;
/** QUEST-HOME: one home word as the hub says it - `{m, u, d, i}` - or null: a town, its buildings that are homes now
 *  and are none, never one twice and never none at all, and the order's second (identityToken.js homeOrderValid's
 *  shapes, homeLaw.js HOME_ORDER_KEYS_MAX's bound). */
export function validHomeWord(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w) || !homeMapIdOk(w.m) || !Number.isSafeInteger(w.i) || w.i <= 0) return null;
  if (!Array.isArray(w.u) || !Array.isArray(w.d)) return null;
  const all = [...w.u, ...w.d];
  if (!all.length || all.length > HOME_ORDER_KEYS_MAX || !all.every(homeBuildingKeyOk) || new Set(all).size !== all.length) return null;
  return { m: w.m, u: [...w.u], d: [...w.d], i: w.i };
}
/** QUEST-HOME: a home frame's words, each valid, in the order said - null for a frame that is no home frame. */
export function validHomeFrame(m) {
  if (!m || !Array.isArray(m.l) || !m.l.length || m.l.length > HOME_WORDS_MAX) return null;
  const words = m.l.map(validHomeWord);
  return words.every(Boolean) ? words : null;
}
