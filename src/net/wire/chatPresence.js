// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - the chat channel's presence
// bounds (the "chat/presence" group DFO-77 names), a leaf with no dependency on any other wire schema/
// validator. wire.js imports and re-exports this file, so every existing import path and name is unchanged.

/** Over-rate chat lines dropped in a row before the socket is closed. */
export const CHAT_STRIKES_MAX = 20;
/** The most sockets a CHAT room holds - one room hears the whole world, so it runs deeper than a cell's. */
export const CHAT_SOCKETS_MAX = 2048;
/** The most hellos a CHANNEL admits a second (AUDIT CHAT A1: the gate is never off; a channel's hello costs no look and no storage read, so it runs deeper). */
export const CHAT_HELLO_HZ_MAX = 50;
/** ROSTER-G (2026-09-16, Mac: "Players dont show in online"): THE CHANNEL HAS A ROSTER, and this is how many names its
 *  welcome carries. CHAT-R1 asked for "all currently online players" and the panel was wired to the PRESENCE
 *  session - the peers in the player's own map cell - so a friend two towns over never showed. The one room every
 *  player is in is the world channel (CHAT_WORLD_ROOM), so its welcome names who is in it ({id, name}, no look, no
 *  pose - nothing is drawn from a channel) and its join and leave are said. Nearest-first has no meaning in a channel;
 *  the list is socket order, cut at this many, and `n` in the welcome is the true count so a cut list still says
 *  how many are online. Above the panel's own ROSTER_ROWS_MAX (200) and a full event (SOCKETS_MAX, 256). */
export const CHAT_ROSTER_MAX = 512;
/** The most chat lines a whole CHANNEL relays a second (AUDIT CHAT A2: the fan is every line to everyone - the room's budget, not the socket's). */
export const CHAT_ROOM_HZ_MAX = 20;
/** The World tab's room: the one chat channel there is. */
export const CHAT_WORLD_ROOM = 'chat:world';
