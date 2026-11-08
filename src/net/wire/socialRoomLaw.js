// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - the hub room's own identity (the
// World channel doubles as the hub), the ONE-SEAT and REALM-DOOR refusal words, and the social act rate
// bounds. The SOC1 section's own whole-system narrative (identity, bounds overview, ONE-SEAT) stays in
// wire.js as that section's overview - this file carries only the per-export documentation that is
// specific to what moved here. CHAT_WORLD_ROOM comes from its sibling leaf module (chatPresence.js,
// checkpoint 2); isHubShard was already a direct wire.js import (from ./hubShards.js, at the top of the
// file) before this file existed, so that file's own position in the relay's import graph is unchanged.
// wire.js imports and re-exports this file, so every existing import path and name is unchanged.
import { CHAT_WORLD_ROOM } from './chatPresence.js';
import { isHubShard } from '../hubShards.js';

/** ONE-SEAT: the word a superseded tab is closed with - said in the error frame, and the close's reason. */
export const SEAT_ELSEWHERE = 'online in another tab, window or device';
// REALM-DOOR (2026-09-29, the field: Gryphoth, "it said my client was outdated ... my character was no longer online"):
// ONLINE IS THE REALM'S, AT THE DOOR. The realm was the new build's law alone - its boot never takes a local slot online -
// and neither Worker asked, so a build from before the realm (a tab left open; the desktop app's portable exe and macOS
// copies, which never update themselves) played online as before, and a character made there after the census froze
// could never come in. The account service signs whether the character a mint names is one of the account's realm
// characters (identityToken.js `rc`), and the relay refuses a hello whose token says it is not - in every room, before
// anything is written - with these words. They are written for the build that meets them: one from before the realm
// prints a refusal as it stands ("online: ..." on the HUD, "chat: ..." under the chat box) and never retries a policy
// close; a realm-era tab knows them (systems/realmSaves.js realmDoorShut) and goes to the Online door with the realm's
// own. A close reason is at most 123 bytes.
/** REALM-DOOR: the word a hello is refused with when its token names no realm character of its account. */
export const REALM_DOOR_WORD = 'this game is out of date. Update it to play online (restart the app, or reload the page)';
/** The hub: the room whose object keeps the social state. The World channel - the one room everyone online is in. */
export const SOCIAL_ROOM = CHAT_WORLD_ROOM;
/** Is this key the hub's. */
export const isSocialRoom = (key) => String(key ?? '') === SOCIAL_ROOM || isHubShard(key);   // SCALE5c: or one of its shards - a hub link's room either way (the relay's shard hands every frame on to the bus)
/** The most social acts a socket may send a second (a friend request, an invite, a leave); the same strikes as the poses. */
export const SOCIAL_HZ_MAX = 2;
/** The most social acts the whole HUB answers a second, every socket together - an act is a few storage reads and writes,
 *  and a room-wide bound is what every other arm carries (AUDIT CHAT A2's law); over it the act is refused with 'busy'. */
export const SOCIAL_ROOM_HZ_MAX = 64;
