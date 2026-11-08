// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - the generic byte-bucket rate
// limiter primitives, pure and with no dependency on any other wire schema/validator. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.

/** A byte budget: `rate` bytes a second, a second's worth at most; passes when the cost fits, spending it. */
/** A byte bucket of `rate` a second.
 *
 *  SLAM11 (2026-09-16, AUDIT SLAM): `borrow`. The bucket is CAPPED at `rate`, so without it a single charge larger than
 *  `rate` can never pass - not slowly, NEVER, however long the caller waits - and three arms charged a whole fan
 *  (`frame x listeners`) indivisibly. The dungeon's memory push at 200 players with a 100 KiB memory was 19.5 MiB
 *  against a 4 MiB cap: 0 of 199 sockets were ever handed the room's memory, it latched nothing and retried the same
 *  unpayable sum on every publish, and doors, levers and emptied containers silently never synced. The act fan had
 *  the same cliff at ~5 KiB while `actFrameFits` told its author 16 KiB would land.
 *
 *  With `borrow`, a frame passes when the bucket is not IN DEBT (`bytes >= 0`) and takes the bucket negative by
 *  whatever it costs; nothing else passes until the rate has repaid the debt. The RATE law holds on average, the
 *  debt is bounded by one fan (nothing passes while negative), and a must-deliver fan lands whole rather than
 *  never. It is for arms whose frame MUST reach everyone and comes rarely - the memory, a door - and NOT for a
 *  continuous stream like the foes, where one oversized fan would block the next second of frames and dropping
 *  the frame whole is the kinder failure (the next full frame heals it). */
export function byteGate(bucket, nowMs, cost, rate, borrow = false) {
  const b = bucket ?? { bytes: rate, at: nowMs };
  const bytes = Math.min(rate, b.bytes + Math.max(0, ((nowMs - b.at) / 1000) * rate));
  if (borrow ? bytes < 0 : bytes < cost) return { bucket: { bytes, at: nowMs }, pass: false };
  return { bucket: { bytes: bytes - cost, at: nowMs }, pass: true };
}
/** FOES-FIRST (2026-10-21): byteGate's bucket spent down to a FLOOR - passes when the cost leaves at least `floor`,
 *  spending it. A floor of 0 is byteGate's own law; a positive one holds a reserve back from this caller; a negative
 *  one lets it borrow that far and no further, so the debt is bounded by the floor (byteGate's `borrow` bounds it by
 *  the frame's own cost, which a stream cannot afford - SLAM11) and the rate holds on average. The room's foes fan
 *  asks it with FOES_FULL_RESERVE either way round (server/src/index.js `_foesFan`). The refill is byteGate's own: asked
 *  for nothing, it answers the bucket refilled to now, whatever it holds. */
export function floorGate(bucket, nowMs, cost, rate, floor) {
  const held = byteGate(bucket, nowMs, 0, rate).bucket;
  if (held.bytes - cost < floor) return { bucket: held, pass: false };
  return { bucket: { bytes: held.bytes - cost, at: nowMs }, pass: true };
}
