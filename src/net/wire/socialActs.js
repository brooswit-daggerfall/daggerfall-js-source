// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 4): moved out of src/net/wire.js verbatim - the hub's own act/note/frame
// vocabulary, and the Bay's pixel-map size a party pose's px/py are measured against. A leaf with no
// dependency on any other wire schema/validator. wire.js imports and re-exports this file, so every
// existing import path and name is unchanged.

/** A hub error's bound (UTF-16 units) - the hub's refusal of one act, in words. */
export const SOCIAL_ERROR_MAX = 120;
/** The map's size in pixels (MapsFile: 1000 x 500) - the Bay's; a party pose's `px`/`py` lie in the world past it
 *  (TV-BEYOND: WORLD_PIXEL_BOUND). */
export const MAP_PIXELS_X = 1000;
export const MAP_PIXELS_Y = 500;
/** Every act a client may send the hub, and what each must name: 'acct' an account, 'peer' a peer, 'target' either one, 'party' a party, '' nothing. */
export const SOCIAL_ACTS = Object.freeze({
  'friend.request': 'target', 'friend.accept': 'acct', 'friend.decline': 'acct', 'friend.cancel': 'acct', 'friend.remove': 'acct',
  'party.invite': 'target', 'party.accept': 'party', 'party.decline': 'party', 'party.leave': '', 'party.kick': 'acct',
  'party.lead': 'acct',   // PARTY-LEAD (world162): the leader hands the lead to a member
});
/** Every note the hub says, as a code the CLIENT puts words to (net/social.js noteText) - the relay writes no chat line. */
export const NOTE_CODES = Object.freeze(['friend.requested', 'friend.accepted', 'party.invited', 'party.declined', 'party.joined', 'party.left', 'party.kicked', 'party.leader', 'party.lapsed']);
/** Every frame the hub sends under t:'social'. */
export const SOCIAL_KINDS = Object.freeze(['state', 'presence', 'party', 'invite', 'note', 'error']);
