// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 7): moved out of src/net/wire.js verbatim - the identity-string shape
// patterns (a peer/account id, its secret, and an identity token). Pure, no dependency on any other wire
// schema/validator. None of these three are exported from wire.js's own public surface today (ID_RE,
// SECRET_RE and TOKEN_RE are all module-private `const`s there) - wire.js imports this file for its own
// internal use (hello parsing, hitOwnerOf, whoIdOf and more) but does NOT re-export these names, so the
// existing public export contract is unchanged exactly as it stood before this split.

export const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
export const SECRET_RE = /^[A-Za-z0-9_-]{8,64}$/;
/** ACC1d: what an identity token LOOKS like - `v1.<base64url body>.<base64url sig>`,
 *  which is `src/net/identityToken.js`'s own shape. Bounded because an
 *  unbounded string reaches WebCrypto on the relay, and the verifier
 *  refuses an oversized one anyway (TOKEN_MAX there); this is the
 *  cheaper refusal, before a frame is even accepted.
 *
 *  SEASON1 part two (world149): THE BODY'S BOUND IS 640, it was 512. A token wearing every optional claim at once - a
 *  seat title and its claim, every glyph, an aura, a mute, the Renown cap, a guild, the realm's word and now a Season's
 *  banner ribbon - is 540 characters of body (523 before the ribbon, already past it), so a hello the service signed
 *  would have been refused here as 'bad token' (test/ui/shadowfang.test.js AUDIT B8, which now wears all of them). The
 *  verifier's 1024 (TOKEN_MAX) still bounds the whole.
 *
 *  AUDIT LEGACY III O11 (world174 - world172 on its branch, re-hashed in place): 800 - identityToken.js TOKEN_BODY_MAX, which the minter asks
 *  too. Every claim at once had reached 639 of 640, and a house (LEGACY7) took such a token past it: minted, then
 *  refused here at every hello. With a house at its bounds and the realm character (`ci`) the body is 778.
 *
 *  WIKIMAID (world214): 864 - the WikiMaid's glyph took every claim at once, a house and the arms to 808 of 800. SHOP (world274): 896 - the Origin's, to 867. PVP-VILLAIN-KEEP (world281): 928 - `vl`, a house and every claim but the crowns: 899.
 *
 *  THE VERSION PREFIX IS NOT SPELLED OUT HERE. identityToken.js is the
 *  one home for which version exists and the verifier refuses anything
 *  else before parsing a byte; a second copy of `v1` in this file would
 *  be a second thing to forget on the day there is a v2. */
export const TOKEN_RE = /^[A-Za-z0-9]{1,8}\.[A-Za-z0-9_-]{1,928}\.[A-Za-z0-9_-]{1,128}$/;
