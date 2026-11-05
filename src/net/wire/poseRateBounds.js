// @ts-check
// DFO-77 (WIRE-SPLIT): moved out of src/net/wire.js verbatim - the room's hello/pose rate and socket-count
// bounds, a leaf with no dependency on any other wire schema/validator. wire.js imports and re-exports
// this file, so every existing import path and name is unchanged.

/** The streaming world's shard: a square of map pixels. */
export const WORLD_CELL = 16;
/** How far, in map pixels, a pose travels inside a world cell. */
export const RANGE_PIXELS = 3;
/** The most poses a client may send per second; the rest are dropped. */
export const POSE_HZ_MAX = 20;
/** The most hellos a ROOM admits per second (AUDIT ONLINE A6: a reconnect storm is 2N frames a cycle for everyone). */
export const HELLO_HZ_MAX = 10;
/** GATE-DOOR (2026-10-18; bible/11-Multiplayer/Scale-Arc.md THE PLAN PAST 1,000, GATE-DOOR): THE HELLOS A GATE'S COURT
 *  ADMITS A SECOND - a court and its copies, its whole crowd at the door in the seconds the gate opens. At HELLO_HZ_MAX a
 *  court let 256 players arriving within five seconds in over 28 (636 busy refusals, the median player in at 11.9 s), and a
 *  player whose court said nothing for COURT_SILENT_MS was cast out of it; at this rate the same crowd is in within its
 *  arrival (none refused), 1,024 arriving over twenty seconds refused 61 times (the client's own retry ladder at the court's
 *  rate, twenty seeds). A hello costs a court some 1.4 ms at 256 sockets (the real Room on the pins' fake), so a door this
 *  deep spends some 70 ms of the court's second while the crowd comes in - and nothing once it has. Burst the same: a
 *  court's opening is a burst. Still spent before the token is read (SCALE5a: a busy refusal leaves it unspent). */
export const GATE_HELLO_HZ_MAX = 48;
/** The most sockets one room holds; past it the upgrade is refused. */
export const SOCKETS_MAX = 256;
/** AUDIT WB A1: how long a socket may stand open without its hello before a full room takes its seat back. A client
 *  says hello the moment it opens; ten seconds is a slow network, not a player. */
export const HELLO_WAIT_MS = 10_000;
/** The most peers a welcome carries: the nearest, in a world cell (AUDIT ONLINE A5). */
export const ROSTER_MAX = 64;
/** Over-rate poses dropped in a row before the socket is closed (AUDIT ONLINE A8: ungated ingress is a bill). */
export const DROP_STRIKES_MAX = 200;
/** The largest frame the room reads (UTF-16 units); bigger ones close the socket. */
export const MAX_FRAME_BYTES = 16 * 1024;
