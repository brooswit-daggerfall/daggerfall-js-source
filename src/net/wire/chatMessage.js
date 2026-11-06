// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - a chat line's shape and rate
// bounds, a leaf with no dependency on any other wire schema/validator. wire.js imports and re-exports
// this file, so every existing import path and name is unchanged.

/** A chat line's bound (UTF-16 units) - CHAT1. */
export const CHAT_MAX = 240;
/** CHAT-POST: the widest item record on a chat line (JSON length), under MAX_FRAME_BYTES with the line's wrapper. */
export const CHAT_ITEM_MAX = 6 * 1024;
/** CHAT-POST: how many linked pieces one line may carry (typed message with several [Name] inserts). */
export const CHAT_ITEMS_MAX = 4;
/** CHAT-POST: the widest sum of those records' JSON, so the whole chat frame fits MAX_FRAME_BYTES. */
export const CHAT_ITEMS_BYTES = 8 * 1024;
/** CHAT-POST: one item on a chat line, by SHAPE - a plain object whose JSON fits CHAT_ITEM_MAX. The receiving client
 *  projects through validLootItem before a card is drawn; the relay is pure and cannot import the game's item law. */
export function validChatItem(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Object.keys(v);
  if (!keys.length || keys.length > 48) return null;
  for (const k of keys) if (!k || k.length > 128 || k === '__proto__') return null;
  try { if (JSON.stringify(v).length > CHAT_ITEM_MAX) return null; } catch { return null; }
  return v;
}
/** CHAT-POST: one to CHAT_ITEMS_MAX items, each validChatItem, their JSON under CHAT_ITEMS_BYTES - or null. */
export function validChatItems(v) {
  if (!Array.isArray(v) || v.length < 1 || v.length > CHAT_ITEMS_MAX) return null;
  const out = [];
  let bytes = 0;
  for (const raw of v) {
    const one = validChatItem(raw);
    if (!one) return null;
    try { bytes += JSON.stringify(one).length; } catch { return null; }
    if (bytes > CHAT_ITEMS_BYTES) return null;
    out.push(one);
  }
  return out;
}
/** The most chat lines a client may send a second; the bucket's burst is the same number. */
export const CHAT_HZ_MAX = 2;
/** SAFE6 (2026-10-17, bible/11-Multiplayer/Chat-Safety-Arc.md section 7): A NEW VOICE'S PACE. A guest (the token's `k`),
 *  or an account still wearing the sprout (titles.js SPROUT_S), says one line in a public channel (chatStamp.js
 *  PUBLIC_TABS) every NEW_VOICE_GAP_MS - an ordinary conversation's pace, and a throwaway account's flood slowed to it.
 *  Party, guild and a place's talk are not slowed. Measured on the ACCOUNT's meter in each room (server/src/index.js
 *  `_paces` - AUDIT SAFE RELAY-8: it was the socket's, which K sockets or a reconnect multiplied), spent only by a line
 *  the room's budget lets through, refused with {t:'slowed', ms}. */
export const NEW_VOICE_GAP_MS = 4000;
/** SAFE4: the public path the account service pushes a signed mute or ban order to (server/src/index.js) - the hub
 *  applies it and hands it to its target. The Worker checks the signature before the hub is woken. */
export const SAFE_LAW_PATH = '/v1/law';
