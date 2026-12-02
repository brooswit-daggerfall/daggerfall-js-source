// DFO-93: the smallest room that is still the real wire. Reuses src/net/wire.js's parseClient (the same pure
// parser the Cloudflare relay runs - "the relay re-exports this file", per its own header) so a hello and a pose
// from the real shipped client parse exactly as they do today; this room only implements the subset DFO-93 scoped
// in (hello/welcome/join/leave/pose - "start a new character and reach controllable gameplay", two browsers
// seeing each other move). Chat, guilds, renown, trade, quests and the rest of the full relay's ~60 message kinds
// are out of this slice by design (DFO-93: "if a large parity feature is nonessential, leave it queued").
import { parseClient } from '../src/net/wire.js';
import { characterGet, characterPut } from './db.js';

/** One room: every hello'd socket in it, keyed by character id. */
export function createRoom({ db }) {
  /** @type {Map<string, { ws: any, id: string, name: string, look: any, pose: any, secret: string }>} */
  const members = new Map();

  const send = (ws, obj) => { try { ws.send(JSON.stringify(obj)); } catch { /* socket already gone */ } };
  const broadcast = (obj, exceptId) => { for (const m of members.values()) if (m.id !== exceptId) send(m.ws, obj); };

  /** A socket's first frame. Admits a reconnect with the same id only if its secret matches (wire.js's own law:
   *  "a hello with an id the room already holds must carry the secret the first hello minted, or it is refused"). */
  function onHello(ws, hello) {
    const existing = members.get(hello.id);
    if (existing) {
      if (existing.secret !== hello.secret) { send(ws, { t: 'error', m: 'id taken' }); ws.close(4000, 'id taken'); return false; }
      try { existing.ws.close(4000, 'replaced'); } catch { /* already gone */ }
    }
    const saved = characterGet(db, hello.id);
    const pose = hello.pose ?? (saved ? { x: saved.x, y: saved.y, z: saved.z, yaw: saved.yaw, pitch: saved.pitch } : { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
    const me = { ws, id: hello.id, name: hello.name, look: hello.look, pose, secret: hello.secret };
    members.set(hello.id, me);
    characterPut(db, { id: me.id, name: me.name, ...pose });

    const peers = [...members.values()].filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name, look: m.look, pose: m.pose }));
    send(ws, { t: 'welcome', id: me.id, peers, host: false, now: Date.now() });
    broadcast({ t: 'join', id: me.id, name: me.name, look: me.look, pose: me.pose }, me.id);
    return true;
  }

  function onPose(myId, frame) {
    const me = members.get(myId);
    if (!me) return;
    me.pose = frame.p;
    characterPut(db, { id: me.id, name: me.name, ...frame.p });
    broadcast({ t: 'pose', id: me.id, p: frame.p }, me.id);
  }

  function onClose(myId) {
    if (!myId || !members.has(myId)) return;
    members.delete(myId);
    broadcast({ t: 'leave', id: myId });
  }

  /** The socket's own state across messages, since parseClient needs `hasHello`. */
  function attach(ws) {
    let myId = null;
    return {
      message(raw) {
        const text = typeof raw === 'string' ? raw : Buffer.from(raw).toString('utf8');
        const parsed = parseClient(text, { hasHello: myId !== null });
        if (parsed.error) { send(ws, { t: 'error', m: parsed.error }); return; }
        if (parsed.t === 'hello') { if (onHello(ws, parsed)) myId = parsed.id; return; }
        if (parsed.t === 'pose') { onPose(myId, parsed); return; }
        // Every other real message kind (chat, trade, guild, ...) parses fine but this slice does not act on it yet.
      },
      close() { onClose(myId); },
    };
  }

  return { attach, size: () => members.size };
}
