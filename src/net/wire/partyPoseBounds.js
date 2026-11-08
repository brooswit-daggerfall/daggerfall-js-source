// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - a party pose's bounty-share and
// live-buff payload bounds. A leaf with no dependency on any other wire schema/validator (BOUNTY_POSE_ID_RE
// keeps its own copy of bountyBoard.js's shape rather than importing it, same reasoning as the rest of this
// file - the relay's bundle does not reach into the game's systems). wire.js imports and re-exports this
// file, so every existing import path and name is unchanged.

/** BOUNTY1 (2026-09-28): a party pose's bounties (validPartyPose `bq`) - at most eight rows, each a bounty id in
 *  systems/bounty/bountyBoard.js's shape (day.px.py.slot.level; the wire keeps its own copy of the law, so the relay's bundle
 *  does not reach into the game's systems). */
export const BOUNTY_POSE_MAX = 8;
/** BOUNTY-TIER: the highest level a party pose's `lv` carries. */
export const BOUNTY_POSE_LV_MAX = 99;
/** LAIR-WORLD (2026-10-26): a town's pixel the world's (worldPixelOk's four digits either side of the Bay's corner), as
 *  bountyBoard.js BOUNTY_ID_RE reads it - a board past the Bay posts too. A relay before it drops such a row: the share is
 *  not taken up, nothing closes. */
export const BOUNTY_POSE_ID_RE = /^\d{1,7}\.-?\d{1,4}\.-?\d{1,4}\.[0-3]\.\d{1,2}$/;
/** AUDIT 28: a bounty row's kills (a pack is never more than this) and a paid row's minute (the classic clock). */
export const BOUNTY_POSE_KILLS_MAX = 99;
export const BOUNTY_POSE_MINUTE_MAX = 0x7fffffff;
/** PARTY-BUFFS (2026-09-27): a party pose's live spell effects (validPartyPose `fx`) - at most eight, each a spell
 *  icon, the rounds left and the spell's name, bounded so eight of them are a few hundred bytes. */
export const PARTY_FX_MAX = 8;
export const PARTY_FX_NAME_MAX = 24;
export const PARTY_FX_ROUNDS_MAX = 9999;
