// DFO-93: the staging session's own signing key, guest-token minter, connection-ticket store, and character
// id/recovery-secret generators. `index.js`'s POST /api/session is the one place that uses all of these: the
// invite code gates admission only (comment 56938), a NEW character's id and recovery secret are both minted
// here rather than trusted from the request body, a RESUME must present that exact recovery secret
// (`recoveryMatches`, constant-time), and either way the response carries a short-lived single-use `ticket`
// (worthless in a URL after one use or `TICKET_TTL_S` seconds - comment 56932) and a signed, expiring `tok`
// (identityToken.js, unchanged - the same format app/lib/privateHost.mjs's own minter uses) over that id,
// which `room.js` requires, verified fresh, before it will read or write that id's SQLite row.
import { timingSafeEqual } from 'node:crypto';
import { mintToken, verifyToken, claimsValid, importPublicKeyB64 } from '../src/net/identityToken.js';
import { kvGet, kvSet } from './db.js';

const subtle = globalThis.crypto.subtle;
const TOKEN_TTL_S = 300;
export const TICKET_TTL_S = 20;

/** A fresh character id, matching the shape privateServer.js's own device subject uses
 *  (`^p[0-9a-f]{24}$`, identityToken.js's ID_RE) - SERVER-GENERATED (Jira DFO-93 comment 56938: a session must
 *  never sign whatever id the request body names). */
export function randomId() {
  return 'p' + Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(12))).toString('hex');
}

/** A fresh recovery secret: the one credential that proves a later `/api/session` call resuming this id is
 *  the same player who created it, not just anyone who knows the id (ids are public on the wire - every pose
 *  carries one) or holds the shared invite (the invite is admission to the staging session, nothing more). */
export function randomRecovery() {
  return Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
}

export async function hashRecovery(recovery) {
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(recovery));
  return Buffer.from(digest).toString('hex');
}

/** Constant-time compare of two hex hashes of equal expected length - a recovery check must not leak timing
 *  about how many leading bytes matched. */
export async function recoveryMatches(recovery, hash) {
  if (typeof recovery !== 'string' || typeof hash !== 'string') return false;
  const got = Buffer.from(await hashRecovery(recovery), 'hex');
  const want = Buffer.from(hash, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

/** The staging host's Ed25519 pair, made once and kept in the database (kv: 'identity'). */
export async function hostKeys(db) {
  const kept = kvGet(db, 'identity');
  if (kept) {
    const { pub, pkcs8 } = JSON.parse(kept);
    const privateKey = await subtle.importKey('pkcs8', Buffer.from(pkcs8, 'base64'), { name: 'Ed25519' }, false, ['sign']);
    return { privateKey, publicKey: await importPublicKeyB64(pub, { subtle }), publicB64: pub };
  }
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64url');
  const pkcs8 = Buffer.from(await subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
  kvSet(db, 'identity', JSON.stringify({ pub, pkcs8 }));
  return { privateKey: kp.privateKey, publicKey: kp.publicKey, publicB64: pub };
}

/** A minter that never signs the same bytes twice for the same subject in the same second
 *  (identityToken.js's Ed25519 is deterministic - privateHost.mjs's own tokenMinter law). */
export function tokenMinter(privateKey, { now = () => Date.now() } = {}) {
  const lastI = new Map();
  return async ({ s, n }) => {
    const nowS = Math.floor(now() / 1000);
    let i = nowS;
    const last = lastI.get(s);
    if (last !== undefined && i >= last) i = last - 1;
    if (i < nowS - 60) i = nowS;
    lastI.set(s, i);
    const who = { s, n, k: 'guest' };
    if (!claimsValid({ ...who, i, e: i + TOKEN_TTL_S })) return null;
    return mintToken(who, privateKey, { subtle, nowS: i, ttlS: TOKEN_TTL_S });
  };
}

/** Verifies a hello's `tok` was signed by this host for exactly `id` and has not expired. Returns the verified
 *  claims, or null for anything else - a missing/malformed/expired/wrong-subject token alike, so `room.js` has
 *  one boolean to act on. */
export function verifierFor(publicKey, { now = () => Date.now() } = {}) {
  return async (tok, id) => {
    if (typeof tok !== 'string') return null;
    const nowS = Math.floor(now() / 1000);
    const out = await verifyToken(tok, publicKey, { subtle, nowS }).catch(() => ({ ok: false }));
    if (!out.ok || out.claims.s !== id) return null;
    return out.claims;
  };
}

/** One-time, short-lived connection tickets: `mint` hands one out bound to {s, n, tok}; `take` returns that
 *  payload exactly once and never again (used or expired), so a ticket seen in a log or a referer is already
 *  worthless. */
export function ticketStore({ ttlS = TICKET_TTL_S, now = () => Date.now() } = {}) {
  const tickets = new Map();
  return {
    mint(payload) {
      const ticket = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
      tickets.set(ticket, { payload, expiresAt: now() + ttlS * 1000 });
      return ticket;
    },
    take(ticket) {
      const got = tickets.get(ticket);
      tickets.delete(ticket); // single-use whether or not it was still valid
      if (!got || got.expiresAt < now()) return null;
      return got.payload;
    },
  };
}
