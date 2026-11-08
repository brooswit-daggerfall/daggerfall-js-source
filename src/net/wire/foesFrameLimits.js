// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - the foes/own-lane frame
// bounds and the shared frameCap helper. frameCap's own QUEST_PREFIX comes from its sibling leaf module
// (questFrameLimits.js, checkpoint 3) rather than from wire.js itself, and its MAX_FRAME_BYTES comes from
// poseRateBounds.js (checkpoint 1) - both already-extracted leaf files, so this adds no new file to the
// relay's import graph beyond itself. wire.js imports and re-exports this file, so every existing import
// path and name is unchanged.
import { QUEST_PREFIX, QUEST_FRAME_MAX } from './questFrameLimits.js';
import { MAX_FRAME_BYTES } from './poseRateBounds.js';
import { WORLD_PREFIX, WORLD_FRAME_MAX } from './worldFrameLimits.js';

/** WORLD2: the largest foes frame (UTF-16 units) - the host's live foes, a delta a few times a second. */
export const FOES_FRAME_MAX = 64 * 1024;
/** WORLD2: foes frames a second at most, on their own bucket (a stream beside the poses, never starving them). */
export const FOES_HZ_MAX = 12;
/** How a foes frame begins on the wire - the other frame admitted past MAX_FRAME_BYTES, told before any parse. */
export const FOES_PREFIX = '{"t":"foes"';
/** OWN1 (2026-09-26, Mac: "Dungeons and buildings"): a world room's SECOND lane - any hello'd socket's OWN foes (a
 *  building's every foe, a dungeon's quest foes shared with a party), streamed as a cell's are, beside the host's. Told
 *  by its prefix before the parse and capped as the foes frame is. */
export const OWN_PREFIX = '{"t":"own"';
/** The cap a frame's PREFIX earns before any parse (WORLD1/WORLD2): a world frame WORLD_FRAME_MAX, a foes frame
 *  FOES_FRAME_MAX, anything else MAX_FRAME_BYTES; the type keeps the cap after the parse (AUDIT WORLD A2). */
export function frameCap(text) { return text.startsWith(WORLD_PREFIX) ? WORLD_FRAME_MAX : text.startsWith(FOES_PREFIX) || text.startsWith(OWN_PREFIX) ? FOES_FRAME_MAX : text.startsWith(QUEST_PREFIX) ? QUEST_FRAME_MAX : MAX_FRAME_BYTES; }   // OWN1: the own lane's cap is the foes frame's
/** AUDIT WORLD2 A5: a room's foes fan spends this many bytes a second - the frame's size times its listeners; one host
 *  at FOES_HZ_MAX and FOES_FRAME_MAX into SOCKETS_MAX listeners would have been 191 MiB/s out of one object. */
export const FOES_ROOM_BYTES_PER_S = 4 * 1024 * 1024;
/** FOES-FIRST (2026-10-21, bible/11-Multiplayer/Scale-Arc.md FOES-FIRST): THE FULL FRAMES' RESERVE in the room's foes
 *  budget (and the own lane's). Every frame spent one bucket alike, so in a crowded cell the small deltas, every FOES_MS
 *  from every owner, kept it below what a FULL frame's fan costs, and the full frames - the sweep, the grants, the
 *  sites sprung, the handovers - were the ones dropped: 1.2% of them got through a 30-owner, 60-socket cell
 *  (tools/foesFirstBench.mjs, over the real Room; 100% now). A delta now spends the bucket down to this and no
 *  further; a frame that goes FIRST (a full frame, at most once each FOES_FIRST_MS a sender, or the first frame of a
 *  sender unheard for FOES_UNHEARD_MS) may spend it and borrow as much again (floorGate's floor at minus this). A
 *  quarter of the budget: a full fan of up to twice this (2 MiB - a 16 KiB frame to 128 listeners) goes straight into
 *  a room the deltas hold at the reserve, the deltas keep three quarters of the burst, and the deepest debt a full
 *  frame leaves is a quarter of a second of the rate, so the room's bytes a second stay at the budget on average. */
export const FOES_FULL_RESERVE = FOES_ROOM_BYTES_PER_S / 4;
