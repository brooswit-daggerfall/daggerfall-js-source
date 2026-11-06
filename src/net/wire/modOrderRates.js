// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - the server-line, mute, DM,
// renown and guild order rate bounds, a leaf with no dependency on any other wire schema/validator.
// wire.js imports and re-exports this file, so every existing import path and name is unchanged.

/** ═══ RED1: THE SERVER'S OWN LINE ════════════════════════════════
 *
 * Mac (2026-09-22): "I want to set up a red text system (kind of like
 * warframe) where I can message chat as the server."
 *
 * A LINE NOBODY IS SPEAKING. It carries no id and no name, because it
 * is not a person - which is also what makes it unforgeable in the
 * one way that matters: `net/chat.js`'s own note says a notice
 * recognised by the string 'Server' would be one rename away from a
 * player announcing a fake one, so this arrives as its OWN FRAME TYPE
 * and the client marks it from the type rather than from any field.
 *
 * IT IS BOUNDED LIKE A CHAT LINE because it IS one - `sanitizeChat`
 * runs on it at both ends. A broadcast is not a licence to put four
 * kilobytes over everybody's screen.
 *
 * RED_HZ_MAX IS DELIBERATELY BELOW CHAT_HZ_MAX. A player's line
 * reaches the room; this reaches EVERY PLAYER IN THE GAME, so the
 * thing that would be merely annoying at chat's rate is the whole
 * population's screen at this one.
 *
 * AND IT IS 1 RATHER THAN THE 0.5 THIS WAS FIRST WRITTEN AS, because
 * `tokenGate` CANNOT EXPRESS A RATE BELOW ONE A SECOND: a fresh bucket
 * starts with `rate` tokens and the gate needs a whole one, so at 0.5
 * the very first frame is refused and every one after it - the feature
 * would have been silently dead rather than slow. The pins caught it;
 * the constraint is now written down at `tokenGate` itself so the next
 * slice that wants "one every ten seconds" meets it before shipping.
 */
export const RED_HZ_MAX = 1;
/** MOD1: mute orders a socket may carry a second. One: an order is a
 *  moderator's deliberate act, and tokenGate cannot go lower. */
export const MUTE_HZ_MAX = 1;
/** TITLE-N: the Dungeon Master's lines a second - RED_HZ_MAX's reason: /dm reaches everyone on the World channel, and
 *  tokenGate cannot go lower than one. Its own bucket, so a DM narrating spends none of the server line's. */
export const DM_HZ_MAX = 1;
/** RENOWN1: renown orders a socket may carry a second. One, and far more than a level rises: the gate is only there so a
 *  socket cannot make the room verify signatures without limit. */
export const RENOWN_HZ_MAX = 1;
/** AUDIT RENOWN1 (SEC-2/WIRE-1): the ROOM's renown fans a second, every carrier together. A rise is a frame to everyone
 *  in the room, and RENOWN_HZ_MAX bounds a socket, not the room it fans to - forty sockets of one account made a room
 *  of a hundred send 5,600 frames a second. Four: a room of honest players rises a few times an hour, so this is only a
 *  ceiling on what many sockets can make one room say. Over it a rise is dropped unanswered, and its carrier sends it
 *  again (RENOWN_RESEND_MS) because it has not heard its echo. */
export const RENOWN_ROOM_HZ_MAX = 4;
/** AUDIT RENOWN1 WIRE-2: how long after an order the client sends it again down a socket whose room has not answered
 *  with the level - the relay's echo of the rise, or its word that the room already holds it. */
export const RENOWN_RESEND_MS = 3_000;
/** AUDIT RENOWN1 WIRE-2: how long the client keeps an order to send - inside the order's own minute (identityToken.js
 *  ORDER_TTL_S, 60), with ten seconds for the clocks and the wire; past it the relay would refuse it, and the next hello
 *  carries the level. A number and not `(ORDER_TTL_S - 10) * 1000`: identityToken.js imports this file, so its constant
 *  is not yet made when this one is (test/net/auditrenown1.test.js holds the two together). */
export const RENOWN_ORDER_KEEP_MS = 50_000;
/** GUILD1c: guild orders a socket may carry a second, `guild` and `guildout` on one bucket - RENOWN_HZ_MAX's reason: a
 *  membership moves a few times in a character's life, and the gate is there so a socket cannot make the room verify
 *  signatures without limit. */
export const GUILD_ORDER_HZ_MAX = 1;
/** GUILD1c: the ROOM's guild-tag fans a second, every carrier together (RENOWN_ROOM_HZ_MAX's reason). Over it the
 *  change still lands and its carrier hears it; the rest of the room reads the tag off its next roster. */
export const GUILD_ROOM_HZ_MAX = 4;
/** GUILD1c: how long the client keeps a guild order to carry down a socket welcomed after it - RENOWN_ORDER_KEEP_MS's
 *  number and reason: inside the order's own minute, with ten seconds for the clocks and the wire. */
export const GUILD_ORDER_KEEP_MS = 50_000;
