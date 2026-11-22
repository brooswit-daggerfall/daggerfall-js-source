// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 10, 2026-11-22, source-only - see the Nov 19/22 bounded activation,
// Jira DFO-77 comments 55326/55333/55580): moved out of src/net/wire.js verbatim - the world-room,
// dungeon-tag, cell-room, foes-streaming and native-pose room predicates. INSTANCE_TAG_SOURCE,
// isBattleRoom and privateInteriorOf were already direct wire.js imports (from ../instanceRoom.js,
// ../siege/siegeRef.js and ../privateInterior.js, all at the top of the file) before this file existed,
// so those files' own position in the relay's import graph is unchanged. wire.js imports and re-exports
// this file, so every existing import path and name is unchanged.
import { INSTANCE_TAG_SOURCE } from '../instanceRoom.js';
import { isBattleRoom } from '../siege/siegeRef.js';
import { privateInteriorOf } from '../privateInterior.js';

/** Does this room keep a world (WORLD1): a dungeon's, today - the one place whose world is one self-contained
 *  snapshot with a restore arm at both hosts; towns, cells and buildings are the next rooms. The key is a MAP ID's
 *  (roomKeyFor's `dungeon:m<mapId>`), not a prefix (AUDIT WORLD A3): a client can name any room, and a world room
 *  is a Durable Object that keeps up to WORLD_FRAME_MAX for WORLD_TTL_MS - the Bay's dungeons are a bounded set,
 *  eighty free characters are not.
 *  AUDIT WORLD34 A1 (THE ROOT): the bound was eight digits, and a real MapTableData.MapId is a 32-bit integer -
 *  Privateer's Hold is 187853213, Daggerfall 1291010263 (world/dungeon/dungeonTextures.js MAIN_STORY_DUNGEON_IDS) - so
 *  every real dungeon failed this law at BOTH ends, was joined all the same, relayed poses and nothing else, and
 *  every player kept stepping their own foes with no word said. Ten digits is the unsigned 32-bit bound. */
//  WORLD6a (Mac, 2026-09-14: "Lets tackle #1 next"): AND A BUILDING - `interior:m<mapId>.<buildingKey>`, the room
//  roomKeyFor has minted for every interior since ONLINE1 (a real map id, unsigned; a building key from
//  BuildingDirectory.MakeBuildingKey, (x<<16)+(y<<8)+i or the 1<<24 sentinel - eight digits at most). A town's cell
//  and the fixed city's room are still no world room: the exterior's memory is the next slice's.
//  AUDIT WORLD6a B4: no zero and no leading zero in either number - roomKeyFor never mints a 0 id ("no map row") or
//  a 0 key ("a door the directory cannot key"), and a padded alias (`m0000000187853213`) was refused by the digit
//  bound alone, which is luck, not law. The wire admits exactly what the game can name, and nothing the relay would
//  pay for that no player can reach.
//  SD-ONLINE (2026-10-05, Mac: "Large, medium and small should all play into account online" - "World mixes sizes";
//  bible/11-Multiplayer/Super-Dungeons.md section 13): AND A DUNGEON'S ROOM IS ITS LAYOUT'S, as a building's is (WD3).
//  Online every dungeon is built at the size the world gives it - small, medium or large by its map id
//  (world/smallerDungeons.js onlineDungeonSize) - and its streams, acts and memory address foes, doors and piles by
//  their index in THAT layout, while an older page still lays every dungeon whole and this relay keeps a room's memory
//  for WORLD_TTL_MS. So a re-laid dungeon's room carries its size, `dungeon:m<mapId>.m` or `.s` (DUNGEON_ROOM_TAGS,
//  below), and two layouts never share a stream or a memory; a dungeon built whole keeps the room - and the memory -
//  it always had.
//  INSTANCES (2026-10-15, bible/11-Multiplayer/Instances.md): AND AN INSTANCE OF EITHER - the public room with its owner
//  and epoch after it (net/instanceRoom.js INSTANCE_TAG_SOURCE, its one home), a dungeon's whole (never `.m` or `.s`).
//  A world room like its public twin - its host, its acts, its loot, its memory (on worldTtlMsFor's clock) - which only
//  its owner and the owner's party may enter (the relay's hello, instanceAdmits).
const WORLD_ROOM = new RegExp(`^(?:dungeon:m[1-9]\\d{0,9}(?:(?:\\.[ms])?(?:\\.c[1-9]\\d{0,2})?|${INSTANCE_TAG_SOURCE})|interior:m[1-9]\\d{0,9}\\.[1-9]\\d{0,7}(?:${INSTANCE_TAG_SOURCE})?)$`);   // DELVE II (AUDIT DLV5-6 M3): a curated block's room, `.c<n>` after the size's - an older page lays that slot as Daggerfall's
export const isWorldRoom = (key) => WORLD_ROOM.test(String(key ?? ''));
/** SD-ONLINE: the tag a dungeon's room name carries for the size it was built at (smallerDungeons.js builtDungeonSize);
 *  the whole dungeon carries none. One home, both ends: roomKeyFor mints it, WORLD_ROOM admits it. DELVE II: the size
 *  word may name a curated block after it (smallerDungeons.js dungeonRoomSize, `medium+2`), its tag `.c2` after the size's. */
export const DUNGEON_ROOM_TAGS = Object.freeze({ medium: '.m', small: '.s' });
export const dungeonRoomTag = (size) => {
  const [s, c] = String(size ?? '').split('+');
  return (Object.hasOwn(DUNGEON_ROOM_TAGS, s) ? DUNGEON_ROOM_TAGS[s] : '') + (/^[1-9]\d{0,2}$/.test(c ?? '') ? `.c${c}` : '');
};
//  WORLD6b (Mac, 2026-09-14: "Continue"): A CELL STREAMS ITS FOES. The open country's room is a sixteen-pixel cell
//  (worldRoom), and nothing in it is a layout every client builds alike: every foe was one client's roll, near that
//  client, on terrain only the clients near it have built - so a cell has no HOST simulation and keeps no memory
//  (it is no world room), and A FOE IS ITS SPAWNER'S: the spawner steps it and streams it, everyone else in the cell
//  puppets it, and a blow on another's foe goes to its OWNER as a hit (`data.to`). The relay fans a cell's foes frames
//  from ANYONE hello'd (each on its own bucket, under the room's byte budget) and routes a cell's hit to the socket
//  `to` names; a world room keeps WORLD2's host law untouched.
//  TV-BEYOND: a cell west or north of the Bay is a cell too (a negative key) - the world's cells lie within
//  WORLD_PIXEL_BOUND / WORLD_CELL of the Bay's corner, three digits either way.
const CELL_ROOM = /^world:-?\d{1,3},-?\d{1,3}$/;
export const isCellRoom = (key) => CELL_ROOM.test(String(key ?? ''));
/** A room whose foes ride the wire: a world room (the host's) or a cell (each spawner's). */
export const streamsFoes = (key) => isWorldRoom(key) || isCellRoom(key);
/** NET-SMOOTH 1: the rooms whose poses are MapsFile's frame (scenes/world.js `nativeFrame`): a world cell, a siege's
 *  battle or a Royal Tourney (the overworld's own rooms), and an owned interior or boat. Its place is in world units, 40 to
 *  the metre; every other room's is the scene's metres - and a pose's HEIGHT is the scene's metres in both (world.js sheds
 *  only the floating origin from it). SLIM-FRAME: moved here from net/online.js, which re-exports it - the relay rounds a
 *  slim pose by it (slimPose), so the law both ends run has one home. */
export const nativePoseRoom = (key) => isCellRoom(key) || isBattleRoom(key) || !!privateInteriorOf(key);
