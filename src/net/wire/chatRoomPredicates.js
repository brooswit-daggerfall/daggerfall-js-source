// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 9, 2026-11-19, source-only - see the Nov 19 bounded activation,
// Jira comment 55326): moved out of src/net/wire.js verbatim - the chat-room and region-room key
// predicates. CHAT_ROOMS and CHAT_REGION_PREFIX come from their sibling leaf module (chatChannels.js,
// checkpoint 3), an already-extracted leaf file, so this adds no new file to the relay's import graph
// beyond itself. wire.js imports and re-exports this file, so every existing import path and name is
// unchanged.
import { CHAT_ROOMS, CHAT_REGION_PREFIX } from './chatChannels.js';

/** Is this key a channel's: one of CHAT_ROOMS - no poses relayed, no roster, every line to everyone. */
export const isChatRoom = (key) => CHAT_ROOMS.has(String(key ?? ''));
/** TV3: is this a REGION's channel - the one room a traveller mark is told in (the world channel is everyone's, and a
 *  mark there would be the whole Iliac Bay's). */
export const isRegionRoom = (key) => isChatRoom(key) && String(key).startsWith(CHAT_REGION_PREFIX);
