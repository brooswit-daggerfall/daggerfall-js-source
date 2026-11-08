// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - the region/language/trade/lfg
// chat channel constants and the party/guild chat room budgets. PROVINCE_REGIONS_RELAY_MIN and
// relaySupportsProvinceRegions are WORLD_WIDE_RELAY_MIN/relaySupportsWorldWide under their chat-channel
// names, from poseGeometryBounds.js (checkpoint 1); CHAT_ROOMS needs CHAT_WORLD_ROOM from chatPresence.js
// (checkpoint 2) and HUB_SHARD_ROOMS/REGION_SHARD_ROOMS, both already a direct wire.js import (from
// ./hubShards.js, at the top of the file) before this file existed, so that file's own position in the
// relay's import graph is unchanged. wire.js imports and re-exports this file, so every existing import
// path and name is unchanged.
import { WORLD_WIDE_RELAY_MIN, relaySupportsWorldWide } from './poseGeometryBounds.js';
import { CHAT_WORLD_ROOM } from './chatPresence.js';
import { HUB_SHARD_ROOMS, REGION_SHARD_ROOMS } from '../hubShards.js';

/** CHAT-CHAN (2026-09-23, kurkku: "regional chat that everyone in the region can see (so players in Wayrest see
 *  messages from other players in Wayrest and so on)"): A REGION IS A CHANNEL of its own, one room per Daggerfall region
 *  - the politic map's 62 (formats/mapsFile.js REGION_NAMES; the region a pixel belongs to is the POLITIC map's word,
 *  PlayerGPS.CurrentRegionIndex's). The client joins the room of the region it stands in and moves with it. A room per
 *  region rather than a region field on the hub's lines: the relay's whole machinery for a channel - the roster (who is
 *  in Wayrest), the badges, the mute, the rate, the room's budget - is a room's, and a region room is that machinery
 *  with nothing new in it. */
export const CHAT_REGION_PREFIX = 'chat:region.';
/** WW-R (2026-10-24, bible/03-World/World-Wide.md WW-R): the Bay's 62 and the provinces' nine past it - formats/mapsTables.js
 *  REGION_NAMES' length (pinned equal; not imported: this file is the relay's, and its graph stays as it is). */
export const CHAT_REGION_COUNT = 71;
/** WW-R: the Bay's own regions' channels, every relay's. */
export const CHAT_BAY_REGIONS = 62;
/** WW-R: the first relay that opens a province's channel - an older one refuses the key; a client on one keeps its region
 *  tab off past the Bay. */
export const PROVINCE_REGIONS_RELAY_MIN = WORLD_WIDE_RELAY_MIN;   // AUDIT TESA II Z2: the world-wide relay's one number
export const relaySupportsProvinceRegions = relaySupportsWorldWide;
/** The region's channel key, or null for an index the politic map does not have - WW-R: or a province's past the Bay where
 *  the relay opens none (`provincesOk` false: an older relay's). */
export const chatRegionRoom = (index, provincesOk = true) => (Number.isInteger(index) && index >= 0 && index < (provincesOk ? CHAT_REGION_COUNT : CHAT_BAY_REGIONS) ? `${CHAT_REGION_PREFIX}${index}` : null);
/** CHAT-LANG (2026-10-11, the players: "More chat channels per-language"): A LANGUAGE IS A CHANNEL of its own, the
 *  region's shape - one room per language, everyone who chose it in it wherever they stand, the World channel's whole
 *  machinery (the roster, the badges, the mute, the rate, the room's budget) with nothing new in it. A player holds at
 *  most one (the Language tab, net/chat.js), chosen by them (`chatLang`, ui prefs) - never guessed from the browser.
 *  Keyed by the language's ISO 639-1 code, named in its own tongue. */
export const CHAT_LANG_PREFIX = 'chat:lang.';
export const CHAT_LANGS = Object.freeze({
  en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español', pt: 'Português', it: 'Italiano', nl: 'Nederlands',
  pl: 'Polski', ru: 'Русский', fi: 'Suomi', sv: 'Svenska', tr: 'Türkçe', ja: '日本語', zh: '中文', ko: '한국어',
});
/** The language's channel key, or null for a code the table does not have. */
export const chatLangRoom = (code) => (typeof code === 'string' && Object.hasOwn(CHAT_LANGS, code) ? `${CHAT_LANG_PREFIX}${code}` : null);
/** CHAT-TRADE (2026-10-14, Mac: "New channels: Trading, LFG"): THE TRADE AND LFG CHANNELS - the language channel's
 *  shape, one room each, everyone who JOINED it in it wherever they stand, the World channel's whole machinery (the
 *  roster, the badges, the mute, the rate, the room's budget) with nothing new in it. A player is in neither until they
 *  join (`/join trade`, the Settings' Chat card - `chatTrade`, `chatLfg`), so the tab bar holds none of their tabs and no
 *  socket is held for them until then. Unsharded: a room only those who chose it are in is a region's size. */
export const CHAT_TRADE_ROOM = 'chat:trade';
export const CHAT_LFG_ROOM = 'chat:lfg';
/** Every channel the relay will open (AUDIT CHAT A1: a whitelist - a later tab is a later entry, and nothing else is a
 *  channel). CHAT-CHAN: the world channel and the 62 region channels, enumerated, so the whitelist stays a list.
 *  CHAT-LANG: and the language channels, one per CHAT_LANGS row (unsharded - a language's room is a region's size).
 *  CHAT-TRADE: and the Trade and LFG channels. */
export const CHAT_ROOMS = Object.freeze(new Set([CHAT_WORLD_ROOM, ...Array.from({ length: CHAT_REGION_COUNT }, (_, i) => chatRegionRoom(i)), ...HUB_SHARD_ROOMS, ...REGION_SHARD_ROOMS, ...Object.keys(CHAT_LANGS).map(chatLangRoom), CHAT_TRADE_ROOM, CHAT_LFG_ROOM]));   // SCALE5c: and the hub's shards (net/hubShards.js); part two: and each region's
/** CHAT-CHAN: the channels a LINE may name inside a room (`{t:'chat', text, ch}`). A party's line is said on the hub
 *  link and heard by the party's members alone; a line naming anything else is refused whole - it is never allowed to
 *  fall through to the room's own fan, where a party line said to an old or a confused relay would reach everyone. */
export const CHAT_LINE_CHANNELS = Object.freeze(['party', 'guild', 'staff']);   // GUILD1c: a guild's line, said on the hub link and heard by the guild's members online alone   // STAFF-PANEL5-FREEZE: a staff chat thread's nudge, said on the hub link by its player and heard by the thread's members alone (server/src/staffFreeze.js) - the line itself is the account service's
/** CHAT-CHAN: the hub's budget for PARTY lines, lines a second across every party - apart from CHAT_ROOM_HZ_MAX,
 *  which AUDIT CHAT A2 priced for a line whose fan is EVERYONE online. A party line's fan is its party (PARTY_MAX seats,
 *  their tabs), so priced out of the World's budget one talkative party would silence the World channel, and a busy
 *  World channel every party. The sender's own gate (chatGate) bounds each party line's socket as it bounds any line.
 *  The client gates party lines coming in on this number too (partyChatInGate): an honest hub never delivers more. */
export const PARTY_CHAT_ROOM_HZ_MAX = 40;
/** GUILD1c: the hub's budget for GUILD lines, lines a second across every guild - PARTY_CHAT_ROOM_HZ_MAX's reason: a
 *  guild's fan is its members online, priced apart from the World's everyone and from the parties'. The client gates
 *  guild lines coming in on this number too (guildChatInGate). */
export const GUILD_CHAT_ROOM_HZ_MAX = 40;
