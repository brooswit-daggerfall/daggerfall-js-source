// DFO-93: the smallest room that is still the real wire. Reuses src/net/wire.js's parseClient (the same pure
// parser the Cloudflare relay runs - "the relay re-exports this file", per its own header) so a hello and a pose
// from the real shipped client parse exactly as they do today. Implements the subset DFO-93 scoped in -
// hello/welcome/join/leave/pose. Chat, guilds, renown, trade, quests and the rest of the full relay's ~60
// message kinds parse without error but are not acted on; those are the queued parity gaps, by design.
//
// OWNERSHIP (DFO-93 security review, Jira comment 56932): a hello's `id` is self-chosen by the browser and the
// wire's own id+secret match only protects a character while its old socket is still live. This room's SQLite
// row for an id is never read or written on a hello that cannot also present a `tok` this host signed for that
// exact id, verified fresh (identity.js's verifierFor: a current, unexpired, subject-matching signature) - a
// browser can claim any `id` it likes, but it cannot forge or outlast that signature, so a disconnected
// character cannot be taken over or restored by someone who never held its session.
import { parseClient } from '../src/net/wire.js';
import { characterGet, characterPut } from './db.js';

/** One room: every hello'd socket in it, keyed by character id. `verify(tok, id)` resolves to verified claims
 *  or null (identity.js's verifierFor). */
export function createRoom({ db, verify }) {
  /** @type {Map<string, { ws: any, id: string, name: string, look: any, pose: any, secret: string }>} */
  const members = new Map();

  const send = (ws, obj) => { try { ws.send(JSON.stringify(obj)); } catch { /* socket already gone */ } };
  const broadcast = (obj, exceptId) => { for (const m of members.values()) if (m.id !== exceptId) send(m.ws, obj); };

  /** A socket's first frame. Live reconnect ownership is the wire's own id+secret law ("a hello with an id the
   *  room already holds must carry the secret the first hello minted"); SQLite ownership (read OR write) needs
   *  the signed, expiring token besides - a saved character is never touched without one. */
  async function onHello(ws, hello) {
    const existing = members.get(hello.id);
    if (existing) {
      if (existing.secret !== hello.secret) { send(ws, { t: 'error', m: 'id taken' }); ws.close(4000, 'id taken'); return null; }
      try { existing.ws.close(4000, 'replaced'); } catch { /* already gone */ }
    }

    const claims = await verify(hello.tok, hello.id);
    if (!claims) { send(ws, { t: 'error', m: 'bad or expired session' }); ws.close(4000, 'bad session'); return null; }

    const saved = characterGet(db, hello.id);
    const pose = hello.pose ?? (saved ? { x: saved.x, y: saved.y, z: saved.z, yaw: saved.yaw, pitch: saved.pitch } : { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
    const me = { ws, id: hello.id, name: hello.name, look: hello.look, pose, secret: hello.secret };
    members.set(hello.id, me);
    characterPut(db, { id: me.id, name: me.name, ...pose });

    const peers = [...members.values()].filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name, look: m.look, pose: m.pose }));
    send(ws, { t: 'welcome', id: me.id, peers, host: false, now: Date.now() });
    broadcast({ t: 'join', id: me.id, name: me.name, look: me.look, pose: me.pose }, me.id);
    return me;
  }

  function onPose(myId, frame) {
    const me = members.get(myId);
    if (!me) return;
    me.pose = frame.p;
    characterPut(db, { id: me.id, name: me.name, ...frame.p });
    broadcast({ t: 'pose', id: me.id, p: frame.p }, me.id);
  }

  /** Only removes `myId` if this specific connection still owns it - a same-id reconnect's OLD socket closing
   *  after the NEW one already took the seat must not evict the new one (the self-review's finding 56931). */
  function onClose(myId, myRecord) {
    if (!myId || members.get(myId) !== myRecord) return;
    members.delete(myId);
    broadcast({ t: 'leave', id: myId });
  }

  /** The socket's own state across messages, since parseClient needs `hasHello`. */
  function attach(ws) {
    let myId = null;
    let myRecord = null;
    return {
      async message(raw) {
        const text = typeof raw === 'string' ? raw : Buffer.from(raw).toString('utf8');
        const parsed = parseClient(text, { hasHello: myId !== null });
        if (parsed.error) { send(ws, { t: 'error', m: parsed.error }); return; }
        if (parsed.t === 'hello') {
          const me = await onHello(ws, parsed);
          if (me) { myId = parsed.id; myRecord = me; }
          return;
        }
        if (parsed.t === 'pose') { onPose(myId, parsed); return; }
        // Every other real message kind (chat, trade, guild, ...) parses fine but this slice does not act on it yet.
      },
      close() { onClose(myId, myRecord); },
    };
  }

  return { attach, size: () => members.size };
}
