// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 5): moved out of src/net/wire.js verbatim - the generic token-bucket rate
// limiter, the sibling primitive to byteGate.js/floorGate.js (checkpoint 3) for the many per-frame-count
// gates (pose, foes, hit, who, act, chat, red, dm, event, social, party and more) that ride it, each its
// own thin wrapper still in wire.js, one call to this. POSE_HZ_MAX (the default rate) comes from its
// sibling leaf module (poseRateBounds.js, checkpoint 1), an already-extracted leaf file, so this adds no
// new file to the relay's import graph beyond itself. wire.js imports and re-exports this file, so every
// existing import path and name is unchanged.
import { POSE_HZ_MAX } from './poseRateBounds.js';

/** A token bucket of `rate` a second: the bucket after the frame and
 *  whether the frame passes. The pose gate and the hello gate ride it. */
/** RED1 FOUND THE FLOOR, so it is stated here rather than rediscovered:
 *  THIS GATE CANNOT EXPRESS A RATE BELOW ONE A SECOND. A fresh bucket
 *  starts with `rate` tokens and a pass costs a whole one, so any rate
 *  under 1 refuses the FIRST frame and every frame after it - a gate
 *  that reads as "slow" and behaves as "off". A slower allowance needs
 *  a different shape (a stamp of the last pass, not a bucket), and
 *  whoever needs one should write that rather than pass a fraction. */
/** FRIENDLY-SPELLS: `cap` is the bucket's depth - the burst it admits at once - and defaults to `rate`, which is
 *  every gate's shape but the cast gate's (a blast is ONE cast and one frame per mate it reaches). */
export function tokenGate(bucket, nowMs, rate = POSE_HZ_MAX, cap = rate) {
  const b = bucket ?? { tokens: cap, at: nowMs };
  const refill = ((nowMs - b.at) / 1000) * rate;
  const tokens = Math.min(cap, b.tokens + Math.max(0, refill));
  if (tokens < 1) return { bucket: { tokens, at: nowMs }, pass: false };
  return { bucket: { tokens: tokens - 1, at: nowMs }, pass: true };
}
