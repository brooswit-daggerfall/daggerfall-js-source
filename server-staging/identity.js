// DFO-93: the staging session's own signing key, guest-token minter, and a short-lived one-time connection
// ticket store. Security review (Jira DFO-93 comment 56932) on the first revision: character state must be
// bound to a verified, expiring server session, not a browser-claimed id, and the shared invite must never
// ride in a WebSocket URL. This file is the fix: `mintSession` is the one place that takes the invite code and
// hands back BOTH a short-lived single-use `ticket` (for the /ws upgrade URL alone - worthless after one use
// or `TICKET_TTL_S` seconds, so it is safe to be in a URL at all) and a signed, expiring `tok` (identityToken.js,
// unchanged - the same format app/lib/privateHost.mjs's own minter uses) whose subject `room.js` requires to
// equal the hello's `id` before it will read or write that id's SQLite row.
import { mintToken, verifyToken, claimsValid, importPublicKeyB64 } from '../src/net/identityToken.js';
import { kvGet, kvSet } from './db.js';

const subtle = globalThis.crypto.subtle;
const TOKEN_TTL_S = 300;
export const TICKET_TTL_S = 20;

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
