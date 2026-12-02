// DFO-93: the staging session's own signing key and guest-token minter, the same shape app/lib/privateHost.mjs
// uses for a player's own private server - built once here instead of copied, since the token format
// (src/net/identityToken.js) is pure JS the Cloudflare relay and this Bun one can both import unchanged.
import { mintToken, claimsValid, importPublicKeyB64 } from '../src/net/identityToken.js';
import { kvGet, kvSet } from './db.js';

const subtle = globalThis.crypto.subtle;
const TOKEN_TTL_S = 300;

/** The staging host's Ed25519 pair, made once and kept in the database (kv: 'identity'). */
export async function hostKeys(db) {
  const kept = kvGet(db, 'identity');
  if (kept) {
    const { pub, pkcs8 } = JSON.parse(kept);
    const privateKey = await subtle.importKey('pkcs8', Buffer.from(pkcs8, 'base64'), { name: 'Ed25519' }, false, ['sign']);
    return { privateKey, publicB64: pub };
  }
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64url');
  const pkcs8 = Buffer.from(await subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
  kvSet(db, 'identity', JSON.stringify({ pub, pkcs8 }));
  return { privateKey: kp.privateKey, publicB64: pub };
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

export async function publicKeyOf(publicB64) {
  return importPublicKeyB64(publicB64, { subtle });
}

export { TOKEN_TTL_S };
