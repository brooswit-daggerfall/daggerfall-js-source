// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 11, 2026-11-28, source-only - see the Nov 19/22/28 bounded
// activation, Jira DFO-77 comments 55326/55333/55580/55581/56575): moved out of src/net/wire.js
// verbatim - the GROUND/GRANT/CELL/LOOT hello-door build-version numbers, their wire maxes, their
// close reasons, and the LOOT-DOOR room predicate. streamsFoes was already a direct wire.js import
// (from ./wire/worldCellRoomPredicates.js, checkpoint 10) before this file existed, so that file's
// own position in the relay's import graph is unchanged. groundRoom stays in wire.js, deferred - it
// needs isLayered, which is not yet its own leaf, so moving groundRoom now would need a forward
// import into a file that does not exist yet. It keeps working unchanged in place; it does not read
// anything from this file (it only reads isLayered and nativePoseRoom, neither of which moved here).
// wire.js imports and re-exports this file, so every existing import path and name is unchanged.
import { streamsFoes } from './worldCellRoomPredicates.js';

/** GROUND-GATE (FIELD BUGS 2026-10-17f; Mac's call on bible/03-World/Landforms.md C2, TWO BUILDS IN ONE ROOM): THE GROUND
 *  THIS BUILD STANDS ON, by number. A pose's height is the sender's own ground's (world.js sheds only the floating
 *  origin), so a copy built before the ground last moved - a macOS or portable desktop copy, which never updates itself,
 *  or a tab open since - drew every peer standing tens of metres in the air (or under the sand), and was drawn so. Its
 *  hello says this number in a ground room (`gl`), and the relay, while `groundGate` is on (net/relayCfg.js), refuses
 *  a hello there that says less or none (GROUND_OLD_REASON). test/net/fb1017f_groundgate.test.js holds it to a fingerprint of
 *  the ground itself: a change to the ground fails that pin until this moves (and RELAY_VERSION with it). */
export const GROUND_LAW = 5;   // 5: FB1029 GROUND (bible/01-Overview/bugs/Field-Bugs-2026-10-29c.md) - ACROSS-EDGE, the ground about a Bay town rises to meet it across its pixel's edge; ROAD-DRY, the Bay's paving over the sea stands over the sea's line. 4: AUDIT FB1028 A2-A3 (bible/03-World/Town-Shapes.md TS2 at FB1028) - a town's ease meets its pixel's seam at the grade outside the samples its buildings stand on, and keeps the land's order beside tall relief. 3: FB1028 TOWN-GROUND (bible/03-World/Town-Shapes.md TS2) - a Bay town's ease meets its sea, its slope and its pixel's edge, and its crops' tiles are its ground. 2: BAY-LEFT-GROUND (bible/03-World/Landforms.md) - the ground past the Bay: its towns' sites pull their land to their level (D1), and the print reads it there
/** The most `gl` a hello may say - a later build's number, read; past it, read as none. */
export const GROUND_LAW_WIRE_MAX = 65535;
/** GROUND-GATE: the refusal's close reason - a word of its own, since a WebSocket close's reason is at most 123 bytes;
 *  the relay's words for the player ride the error frame before it (server/src/index.js GROUND_OLD_WORDS), which every
 *  build shows as its own (net/online.js). */
export const GROUND_OLD_REASON = 'old ground';
/** GRANT-DOOR (2026-10-19, Mac: "Spec + B + A"; bible/11-Multiplayer/Spawn-Grants.md section 20): THE SPAWN GRANTS THIS
 *  BUILD STANDS ON, by number. A foes room's hello says it (`gv`); the relay keeps it on the socket and vouches for it on
 *  every foes frame it fans from that socket (`g` 1, server/src/index.js fanOut), so a reader holds such a sender to
 *  grants from its first frame - a record of its with none is `ungranted` (scenes/grantHost.js). While `grantDoor` is on
 *  (net/relayCfg.js) a foes room refuses a hello that says less or none (GRANT_OLD_REASON): an older build, or a changed
 *  one that leaves it off to be read as one - so nobody there is outside the law. */
export const GRANT_HELLO_LAW = 1;
/** The most `gv` a hello may say - a later build's number, read; past it, read as none. */
export const GRANT_HELLO_LAW_WIRE_MAX = 65535;
/** LEASE1 (net/roomLease.js): the longest lease the wire carries. */
export const LEASE_WIRE_MAX = 256;
/** GRANT-DOOR: the refusal's close reason (a WebSocket close's reason is at most 123 bytes); the words ride the error frame
 *  before it, GROUND-GATE's own (server/src/index.js GROUND_OLD_WORDS: update the game). */
export const GRANT_OLD_REASON = 'old grants';
/** COST-2 part two (bible/11-Multiplayer/Scale-Arc.md COST-2): THE CELL LAW THIS BUILD STANDS ON, by number. A cell's hello
 *  says it (`cv`): 1 - the page names the rooms it holds on every halo (`?of=`, HALO_OF_PARAM), keeps what each socket
 *  covers (the welcome's `cells`) and joins again on CLOSE_REPARTITION. A COARSE NODE refuses a cell's hello that says
 *  less or none (CELL_OLD_REASON, with GROUND-GATE's words: update the game) - a page without `of` would open a halo into
 *  the object its own socket is in and be replaced by it. A fine cell's object refuses nobody, so at L0 nothing changes. */
export const CELL_HELLO_LAW = 1;
/** The most `cv` a hello may say - a later build's number, read; past it, read as none. */
export const CELL_HELLO_LAW_WIRE_MAX = 65535;
/** The cell door's close reason (a WebSocket close's reason is at most 123 bytes). */
export const CELL_OLD_REASON = 'old cells';
/** LOOT-DOOR (AUDIT HORIZONTAL B7; bible/06-Systems/Professions-Arc.md 57.8): THE LOOT THIS BUILD READS, by number - 1: a
 *  Master's work and a Mounted Trophy. An older law drops a piece it cannot read, so an older build in a room's seat said
 *  a container without it, and every peer landed that. A loot room's hello says it (`ll`); while `lootDoor` is on
 *  (net/relayCfg.js) the relay refuses a hello there that says less or none (LOOT_OLD_REASON). It moves, and RELAY_VERSION
 *  with it, when the item law takes a piece an older law refuses. */
export const LOOT_HELLO_LAW = 2;   // 2: HAND-WRAPS - the Hand Wraps (563)
/** The most `ll` a hello may say - a later build's number, read; past it, read as none. */
export const LOOT_HELLO_LAW_WIRE_MAX = 65535;
/** LOOT-DOOR: the rooms whose words carry a shared list - a world room's acts (a container) and a cell's or a world
 *  room's foes and hits (a body's pile); the relay routes those frames in no other room. */
export const lootRoom = (key) => streamsFoes(key);
/** LOOT-DOOR: the refusal's close reason (a WebSocket close's reason is at most 123 bytes); the words are GROUND-GATE's. */
export const LOOT_OLD_REASON = 'old loot';
