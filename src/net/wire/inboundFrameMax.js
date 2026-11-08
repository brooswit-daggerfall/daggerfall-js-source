// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 6): moved out of src/net/wire.js verbatim - the widest frame an honest
// relay sends a client. A leaf with no dependency on any other wire schema/validator beyond its siblings:
// WORLD_FRAME_MAX comes from worldFrameLimits.js (checkpoint 3), ROSTER_MAX and MAX_FRAME_BYTES from
// poseRateBounds.js (checkpoint 1), both already-extracted leaf files, so this adds no new file to the
// relay's import graph beyond itself. wire.js imports and re-exports this file, so every existing import
// path and name is unchanged.
import { WORLD_FRAME_MAX } from './worldFrameLimits.js';
import { ROSTER_MAX, MAX_FRAME_BYTES } from './poseRateBounds.js';

/** AUDIT SOC B20: the widest frame an honest relay sends a client - a welcome carrying a room's memory (WORLD_FRAME_MAX)
 *  and a full roster of hellos (ROSTER_MAX looks, each under the hello's own MAX_FRAME_BYTES). Past it a frame is
 *  dropped UNPARSED: JSON.parse of a relay's megabytes was the one cost no door bounded, and the relay is the
 *  player's choice. */
export const INBOUND_FRAME_MAX = WORLD_FRAME_MAX + ROSTER_MAX * MAX_FRAME_BYTES;
