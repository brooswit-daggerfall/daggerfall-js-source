// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 7): moved out of src/net/wire.js verbatim - the generic finite-number and
// bounded-integer shape checks, plus the party pose's own world-pixel clamp. WORLD_PIXEL_BOUND comes from
// its sibling leaf module (poseGeometryBounds.js, checkpoint 1), an already-extracted leaf file, so this
// adds no new file to the relay's import graph beyond itself. None of these three are exported from
// wire.js's own public surface today (all module-private `const`s there, used throughout the pose and foe
// validators) - wire.js imports this file for its own internal use but does NOT re-export these names, so
// the existing public export contract is unchanged exactly as it stood before this split.
import { WORLD_PIXEL_BOUND } from './poseGeometryBounds.js';

export const finite = (v) => typeof v === 'number' && Number.isFinite(v);
export const uint = (v, max) => (finite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : null);
/** TV-BEYOND: a number as the world's pixel, clamped into WORLD_PIXEL_BOUND (the party pose's own clamp, both ways). */
export const worldPixelIn = (v) => (finite(v) ? Math.max(1 - WORLD_PIXEL_BOUND, Math.min(WORLD_PIXEL_BOUND - 1, Math.floor(v))) : null);
