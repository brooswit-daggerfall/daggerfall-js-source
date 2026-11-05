// @ts-check
// DFO-77 (WIRE-SPLIT): moved out of src/net/wire.js verbatim - the shared world clock, a leaf with no
// dependency on any other wire schema/validator. wire.js imports and re-exports this file, so every
// existing import path and name is unchanged (test/net/relayversion.test.js's graph/hash pin covers it).

/** WORLD5: the instant the online world stood at the classic game start - 2026-09-14T00:00:00Z. */
export const ONLINE_EPOCH_MS = Date.UTC(2026, 8, 14, 0, 0, 0);
/** WORLD5: DaggerfallDateTime.classicGameStartTime in classic minutes (gameDate.js CLASSIC_GAME_START_TIME - pinned equal). */
export const ONLINE_EPOCH_MINUTES = 523530;
/** WORLD5: classic minutes per real millisecond at TimeScale 12 (worldTick.js CLASSIC_MINUTES_PER_SECOND / 1000 - pinned equal). */
export const ONLINE_MINUTES_PER_MS = 12 / 60 / 1000;
/** WORLD5: the online world's clock, classic minutes, for a wall-clock instant (ms). One home for every client. */
export const sharedClassicMinutes = (nowMs) => ONLINE_EPOCH_MINUTES + (nowMs - ONLINE_EPOCH_MS) * ONLINE_MINUTES_PER_MS;
/** OL3: the inverse - the relay-clock millisecond at which the shared world reads a classic minute (a room's expiry, a loan's due date, as real time). */
export const wallMsForClassicMinutes = (classicMinutes) => ONLINE_EPOCH_MS + (classicMinutes - ONLINE_EPOCH_MINUTES) / ONLINE_MINUTES_PER_MS;
