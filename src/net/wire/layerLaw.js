// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 12, 2026-11-28, source-only - see the Nov 19/22/28 bounded
// activation, Jira DFO-77 comments 55326/55333/55580/55581/56575/56579): moved out of
// src/net/wire.js verbatim - the SCALE5d layer-overflow law: the layer headers, the layer
// predicate and the layer-key helpers. isCellRoom and isWorldRoom were already direct wire.js
// imports (from ./wire/worldCellRoomPredicates.js, checkpoint 10) before this file existed, so
// that file's own position in the relay's import graph is unchanged. groundRoom stays in
// wire.js, deferred - it still needs isLayered, now moved here, so wire.js imports isLayered
// back for groundRoom's own use without re-exporting a second binding (groundRoom's facade
// re-export of isLayered is this file's own). wire.js imports and re-exports this file, so every
// existing import path and name is unchanged.
import { isCellRoom, isWorldRoom } from './worldCellRoomPredicates.js';

/** SCALE5d (2026-10-11, Mac's decision 3 - a full city overflows into a layer rather than refusing `room full`;
 *  bible/11-Multiplayer/Scale-Arc.md SCALE5d): A CROWDED PLACE OVERFLOWS INTO LAYERS - copies of the same place, each
 *  an object of its own, whose players do not see each other. A room is still its KEY everywhere (every law that reads
 *  or compares a key reads the same one); the Worker picks the OBJECT: the place's own first - or the layer the page
 *  asks for (`?ly=`, its party's) - and past a full one the next (`key#n`), round to LAYERS_MAX. The object hears which
 *  layer it is from the Worker (LAYER_HEADER - never the page's word) and says it in its welcome (`ly`). An open-world
 *  cell, a building and a dungeon layer; a channel, an event room and every other room does not (a fight is one
 *  object's: SCALE5d part two). */
export const LAYERS_MAX = 8;
export const LAYER_HEADER = 'x-df-layer';
/** The header a full room's refusal carries, so the Worker tells it from any other 503. */
export const LAYER_FULL_HEADER = 'x-df-full';
/** AUDIT SCALE II R3-3: the header the Worker's walk sets on its FIRST try alone, when the page asked a layer (`?ly=`) -
 *  an asked layer past the place that holds no socket answers LAYER_EMPTY_HEADER, and the walk starts again at the
 *  place: `?ly=` was any page's private, empty copy of any cell, building or dungeon (in the Wild zone, a hiding place
 *  from its fights). An empty layer is admitted only when the walk reaches it in turn, every layer before it full. */
export const LAYER_ASK_HEADER = 'x-df-ask';
/** AUDIT SCALE II R3-3: the header an asked, empty layer's refusal carries. */
export const LAYER_EMPTY_HEADER = 'x-df-empty';
/** AUDIT SCALE II R1-5: the header the Worker's walk sets on its LAST try alone - the one refusal it cannot get past, which
 *  is the only `room full` a page hears, and the only one a room counts (double13). */
export const LAYER_LAST_HEADER = 'x-df-last';
/** Does `key` overflow into layers? */
export const isLayered = (key) => isCellRoom(key) || isWorldRoom(key);
/** A layer named on the wire (`?ly=`, the header) - 1 to LAYERS_MAX - 1 - or 0, the place itself, for anything else. */
export const layerOf = (v) => { const s = String(v ?? ''); return /^[1-9]$/.test(s) && Number(s) < LAYERS_MAX ? Number(s) : 0; };
/** The object a layer of `key` is: the key itself for the place, `key#n` for its copies. */
export const layerName = (key, ly) => (ly > 0 ? `${key}#${ly}` : key);
