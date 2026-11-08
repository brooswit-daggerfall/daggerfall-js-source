// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - the quest-share frame's cap
// and rate bounds, a leaf with no dependency on any other wire schema/validator. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.

/** QUEST1 (2026-09-20, revised): sharing an accepted quest with the party - systems/quest/questShare.js's own envelope
 *  (Quest.getSaveData()'s shape). First measured at "a few hundred bytes to a few KB for most quests" - wrong in
 *  practice: a quest with several resources and a handful of full-text messages routinely runs past
 *  MAX_FRAME_BYTES (16 KiB), which a live report caught ("the quest is too complex to share" on an ordinary side
 *  quest, not an edge case). Given its own bigger cap instead, same reasoning FOES_FRAME_MAX gets one over
 *  MAX_FRAME_BYTES - and its OWN isolated arm in the pre-parse oversized-frame gate (_message, server/src/index.js),
 *  built separately from the WORLD_PREFIX/FOES_PREFIX one rather than folded into it: that arm's own law is
 *  world-room-shaped throughout (host-only frames, a cell's stream ingress budget) and none of that applies to a
 *  hub-scoped, per-party frame, so a quest frame is metered and capped on its own before falling through to the
 *  same parse+dispatch the ordinary path already has for `m.t === 'quest'`.
 *  Hub-scoped like 'social'/'party', not world-room-scoped like 'foes'/'act', because party members sharing a quest
 *  may not be standing in the same room at all - the one thing this act needs from the hub is "who is in my party
 *  right now", which the hub already tracks for the party pose view. A deliberate, rare, one-off player action, not
 *  a stream: QUEST_HZ_MAX is a full order of magnitude under even SOCIAL_HZ_MAX.
 *  It also does NOT use the generic social-act shape (whose validator is deliberately a closed
 *  {k, acct?, peer?, party?} set with no room for a payload field, AUDIT SOC B11) - it is its own top-level frame,
 *  same reasoning 'party' (the pose) already gets one instead of riding inside 'social'. */
/** The quest-share frame's own cap - FOES_FRAME_MAX's own scale, not MAX_FRAME_BYTES's: a quest's own save-data
 *  envelope (many resources, several full-text messages) is a state dump, not a chat line. */
export const QUEST_FRAME_MAX = 64 * 1024;
/** How a quest-share frame begins on the wire - same fast-prefix law as WORLD_PREFIX/FOES_PREFIX. */
export const QUEST_PREFIX = '{"t":"quest"';
/** Quest shares a socket may send a second, hub-side and at home - one player's deliberate click, never a stream. */
export const QUEST_HZ_MAX = 0.1;
/** The hub's own per-room bound on quest-share acts, the same shape SOCIAL_ROOM_HZ_MAX gives every other hub act. */
export const QUEST_ROOM_HZ_MAX = 8;
/** The longest a quest's own display name may run (UTF-16 units) - a party-chat note's bound on the words around it. */
export const QUEST_NAME_MAX = 80;
