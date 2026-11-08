// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - world-room memory/frame
// bounds and TTLs. isInstanceRoom was already a direct wire.js import (from net/instanceRoom.js, earlier
// in the file) before this file existed, so that file's own position in the relay's import graph is
// unchanged. wire.js imports and re-exports this file, so every existing import path and name is unchanged.
import { isInstanceRoom } from '../instanceRoom.js';

/** The largest world frame the room stores (UTF-16 units) - WORLD1; anything else keeps MAX_FRAME_BYTES. */
export const WORLD_FRAME_MAX = 512 * 1024;
/** AUDIT WORLD6a B3: a BUILDING's memory is a shelf or two and a handful of doors (a shop shelf measured at 2-4 KB;
 *  a whole shop single-digit KB), and the namespace of buildings is 10^18 names an attacker may fill for
 *  WORLD_TTL_MS each - so an interior room stores this much and no more, at both ends. */
export const WORLD_FRAME_MAX_INTERIOR = 64 * 1024;
/** The world-frame cap a ROOM earns once its key is known: an interior's, else the dungeon's. */
export const worldFrameMaxFor = (key) => (String(key ?? '').startsWith('interior:') ? WORLD_FRAME_MAX_INTERIOR : WORLD_FRAME_MAX);
/** AUDIT WORLD6a B7: a context's mark on the memory it publishes (AUDIT WORLD B1) - `Math.random().toString(36)
 *  .slice(2)` could be ONE character, and a collision refused the room's memory in silence; twelve base-36 digits
 *  of the clock and the roll, always. */
export const mintSharedStamp = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
/** The least time between two of one host's world frames, ms; a sooner one is dropped. */
export const WORLD_MIN_MS = 5000;
/** The room's storage chunk for a world: under 128 KiB, a key-value-backed Durable Object's most for a value (this Room is
 *  SQLite-backed - server/wrangler.toml v1 - and holds 2 MB a value; AUDIT WB12d S2: a court's fight record is one). */
export const WORLD_CHUNK = 96 * 1024;
/** How a world frame begins on the wire - the one frame admitted past MAX_FRAME_BYTES, told before any parse. */
export const WORLD_PREFIX = '{"t":"world"';
/** A world room's memory is forgotten this long after the room last drained, unless someone came back (AUDIT WORLD A3). */
export const WORLD_TTL_MS = 30 * 24 * 3600 * 1000;
/** INSTANCES (bible/11-Multiplayer/Instances.md): an instance's memory is forgotten this long after its room last drained.
 *  The public world is a bounded set of places; instances are a character's and a quest's, so they are not - and past
 *  RESPAWN-30's half-hour a room's foes and containers are back anyway. A quest that ends never keys its room again
 *  (net/instanceRoom.js, the epoch), so what it remembered goes with this clock. */
export const INSTANCE_TTL_MS = 7 * 24 * 3600 * 1000;
/** The memory's clock for a world room `key`: an instance's own, every other room's WORLD_TTL_MS. */
export const worldTtlMsFor = (key) => (isInstanceRoom(key) ? INSTANCE_TTL_MS : WORLD_TTL_MS);
/** WORLD8 (Mac: "I would like dungeons and the world to respawn every hour"): THE HOUR'S RESPAWN - a foe of the
 *  room's layout dead this long, and a container the room emptied this long ago, come back: the foe rebuilt fresh at
 *  its marker by the host (the stream then says so), the container this client's own roll again. The stamps are the
 *  relay's clock (a wall millisecond, the shared clock's own), on the memory's records and on every act; a record
 *  with no stamp (a memory written before WORLD8) is applied as it stands. RESPAWN-30 (2026-10-14, Mac: "Reduce dungeon
 *  cooldown from 1 hour to 30 minutes" - "I meant the chest and foe respawn"): half an hour, the zone's halls' and a Super
 *  dungeon's (systems/dungeon/dungeonRespawn.js - a normal dungeon keeps its twenty minutes and an elite one its forty). */
export const RESPAWN_MS = 30 * 60 * 1000;
/** WORLD8: whether a stamp is past RESPAWN_MS by `nowMs` - false for no stamp, no clock (offline), or a stamp ahead. */
export const respawnDue = (stampMs, nowMs) => Number.isFinite(stampMs) && Number.isFinite(nowMs) && nowMs - stampMs >= RESPAWN_MS;
