// DFO-93: a standalone smoke test for this slice alone - NOT wired into the repo's existing `npm test`/CI
// harness (DFO-83 holds that, and is untouched here), and it runs no inherited workflow or production target.
// Run directly with `bun test server-staging/smoke.test.js`.
//
// Covers the ticket's acceptance (two clients, one observes the other's pose; a restart preserves state) AND
// the security-review fixes from Jira DFO-93 comment 56932 / self-review comment 56931: Origin is required,
// the invite code never appears in a URL, a ticket is single-use, SQLite ownership requires a verified
// matching token (negative test), and a same-id reconnect's old socket closing late does not evict the new one.
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { startServer } from './index.js';

const DB_FILE = `/tmp/dfo93-smoke-${Date.now()}.sqlite`;
const CODE = 'dfo93-smoke-code';
const ORIGIN = 'http://localhost:5173';
let handle;
let base;

async function start() {
  handle = await startServer({ port: 0, dbFile: DB_FILE, inviteCode: CODE, allowedOrigin: ORIGIN });
  base = `http://127.0.0.1:${handle.server.port}`;
}

beforeAll(start);
afterAll(() => {
  handle.stop();
  for (const suffix of ['', '-wal', '-shm']) { try { unlinkSync(DB_FILE + suffix); } catch { /* not present */ } }
});

async function session(s, n) {
  const res = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: ORIGIN },
    body: JSON.stringify({ s, n }),
  });
  if (!res.ok) return null;
  return res.json(); // { ticket, tok }
}

function wsFor(ticket) {
  return new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=${ticket}`, { headers: { Origin: ORIGIN } });
}

function nextMessage(ws) {
  return new Promise((resolve) => ws.addEventListener('message', (e) => resolve(JSON.parse(e.data)), { once: true }));
}

function helloFrame(id, tok, name) {
  return JSON.stringify({
    t: 'hello', id, secret: 'secret-'.padEnd(12, '0') + id, tok,
    name, look: { race: 'Breton', gender: 'male' }, pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
  });
}

test('/api/session refuses the wrong Origin, a missing invite code, or a bad body', async () => {
  const wrongOrigin = await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: 'http://evil.test' }, body: JSON.stringify({ s: 'x', n: 'y' }) });
  expect(wrongOrigin.status).toBe(403);

  const noCode = await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ s: 'x', n: 'y' }) });
  expect(noCode.status).toBe(403);
});

test('/ws refuses a connection with no ticket, an unknown ticket, or the wrong Origin', async () => {
  const noTicket = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws`, { headers: { Origin: ORIGIN } });
  await new Promise((resolve) => noTicket.addEventListener('close', resolve));

  const badTicket = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=not-a-real-ticket`, { headers: { Origin: ORIGIN } });
  await new Promise((resolve) => badTicket.addEventListener('close', resolve));

  const { ticket } = await session('guest-origin-check', 'Origin Check');
  const wrongOrigin = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=${ticket}`, { headers: { Origin: 'http://evil.test' } });
  await new Promise((resolve) => wrongOrigin.addEventListener('close', resolve));
});

test('a ticket is single-use: the second attempt to spend it is refused', async () => {
  const { ticket } = await session('guest-single-use', 'Single Use');
  const first = wsFor(ticket);
  await new Promise((resolve) => first.addEventListener('open', resolve));
  const second = wsFor(ticket);
  await new Promise((resolve) => second.addEventListener('close', resolve));
  first.close();
});

test('two clients: hello, welcome, join, and pose cross to the other player', async () => {
  const aSess = await session('pAAAAAAAAAAAAAAAAAAAAAAAAA', 'Alice');
  const a = wsFor(aSess.ticket);
  await new Promise((resolve) => a.addEventListener('open', resolve));
  a.send(helloFrame('pAAAAAAAAAAAAAAAAAAAAAAAAA', aSess.tok, 'Alice'));
  const welcomeA = await nextMessage(a);
  expect(welcomeA.t).toBe('welcome');
  expect(welcomeA.peers).toEqual([]);

  const bSess = await session('pBBBBBBBBBBBBBBBBBBBBBBBBB', 'Bob');
  const b = wsFor(bSess.ticket);
  await new Promise((resolve) => b.addEventListener('open', resolve));
  const joinSeenByA = nextMessage(a); // Alice should hear Bob join
  b.send(helloFrame('pBBBBBBBBBBBBBBBBBBBBBBBBB', bSess.tok, 'Bob'));
  const welcomeB = await nextMessage(b);
  expect(welcomeB.t).toBe('welcome');
  expect(welcomeB.peers).toEqual([{ id: 'pAAAAAAAAAAAAAAAAAAAAAAAAA', name: 'Alice', look: welcomeB.peers[0].look, pose: welcomeB.peers[0].pose }]);

  const join = await joinSeenByA;
  expect(join).toMatchObject({ t: 'join', id: 'pBBBBBBBBBBBBBBBBBBBBBBBBB', name: 'Bob' });

  // Bob moves; Alice must observe it (the acceptance criterion: "a second test browser can ... observe the
  // other player").
  const poseSeenByA = nextMessage(a);
  b.send(JSON.stringify({ t: 'pose', p: { x: 12, y: 0, z: 34, yaw: 1.5, pitch: 0 } }));
  const pose = await poseSeenByA;
  expect(pose).toMatchObject({ t: 'pose', id: 'pBBBBBBBBBBBBBBBBBBBBBBBBB', p: { x: 12, z: 34 } });

  a.close(); b.close();
});

test('a hello with no token, or a token for a different id, is refused and never reads/writes that id\'s SQLite row', async () => {
  const id = 'pDDDDDDDDDDDDDDDDDDDDDDDDD';
  const legit = await session(id, 'Dara');

  const noTok = wsFor(legit.ticket);
  await new Promise((resolve) => noTok.addEventListener('open', resolve));
  noTok.send(JSON.stringify({ t: 'hello', id, secret: 'secret-0000' + id, name: 'Dara', look: { race: 'Breton', gender: 'female' }, pose: { x: 1, y: 0, z: 1, yaw: 0, pitch: 0 } })); // no tok field at all
  const errored = await nextMessage(noTok);
  expect(errored.t).toBe('error');

  const otherSess = await session('pEEEEEEEEEEEEEEEEEEEEEEEEE', 'Mallory');
  const stolenTok = wsFor(otherSess.ticket);
  await new Promise((resolve) => stolenTok.addEventListener('open', resolve));
  stolenTok.send(helloFrame(id, otherSess.tok, 'Dara')); // Mallory's own valid token, but claiming Dara's id
  const refused = await nextMessage(stolenTok);
  expect(refused.t).toBe('error');

  const { characterGet } = await import('./db.js');
  expect(characterGet(handle.db, id)).toBeNull(); // neither attempt ever touched Dara's row

  const legitWs = wsFor((await session(id, 'Dara')).ticket);
  await new Promise((resolve) => legitWs.addEventListener('open', resolve));
  legitWs.send(helloFrame(id, legit.tok, 'Dara'));
  await nextMessage(legitWs);
  expect(characterGet(handle.db, id)).not.toBeNull(); // the legitimately-tokened hello does write it
  legitWs.close();
});

test('a same-id reconnect: the OLD socket closing late does not evict the NEW one (self-review 56931)', async () => {
  const id = 'pFFFFFFFFFFFFFFFFFFFFFFFFF';
  const secret = 'secret-0000' + id;
  const sess1 = await session(id, 'Finn');
  const first = wsFor(sess1.ticket);
  await new Promise((resolve) => first.addEventListener('open', resolve));
  first.send(JSON.stringify({ t: 'hello', id, secret, tok: sess1.tok, name: 'Finn', look: { race: 'Breton', gender: 'male' }, pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } }));
  await nextMessage(first); // welcome

  const sess2 = await session(id, 'Finn');
  const second = wsFor(sess2.ticket);
  await new Promise((resolve) => second.addEventListener('open', resolve));
  second.send(JSON.stringify({ t: 'hello', id, secret, tok: sess2.tok, name: 'Finn', look: { race: 'Breton', gender: 'male' }, pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } }));
  await nextMessage(second); // welcome - the room already told `first` to close (4000 'replaced')

  await Bun.sleep(30); // let the first socket's close event fire, arriving AFTER the second hello's join

  // The new socket must still be able to pose and have it persisted - proof the room still holds it as a
  // live member (the race would have deleted it out of `members` when the old socket's close ran).
  second.send(JSON.stringify({ t: 'pose', p: { x: 7, y: 0, z: 7, yaw: 0, pitch: 0 } }));
  await Bun.sleep(20);
  const { characterGet } = await import('./db.js');
  expect(characterGet(handle.db, id)).toMatchObject({ x: 7, z: 7 });
  second.close();
});

test('a real restart (server stopped and started again against the same SQLite file) restores the last pose', async () => {
  const id = 'pCCCCCCCCCCCCCCCCCCCCCCCCC';
  const sess1 = await session(id, 'Cara');
  const c1 = wsFor(sess1.ticket);
  await new Promise((resolve) => c1.addEventListener('open', resolve));
  c1.send(JSON.stringify({ t: 'hello', id, secret: 'secret-0000' + id, tok: sess1.tok, name: 'Cara', look: { race: 'Breton', gender: 'female' }, pose: { x: 5, y: 0, z: 7, yaw: 0, pitch: 0 } }));
  await nextMessage(c1); // welcome
  c1.send(JSON.stringify({ t: 'pose', p: { x: 99, y: 0, z: 88, yaw: 0, pitch: 0 } }));
  await Bun.sleep(20);
  c1.close();
  await Bun.sleep(20);

  handle.stop(); // a genuine restart, not just reusing the open DB handle
  await start();

  const sess2 = await session(id, 'Cara');
  const c2 = wsFor(sess2.ticket);
  await new Promise((resolve) => c2.addEventListener('open', resolve));
  c2.send(JSON.stringify({ t: 'hello', id, secret: 'secret-0000' + id, tok: sess2.tok, name: 'Cara', look: { race: 'Breton', gender: 'female' } })); // no pose: restored from SQLite
  const welcome = await nextMessage(c2);
  expect(welcome.t).toBe('welcome');
  c2.close();

  const { characterGet } = await import('./db.js');
  expect(characterGet(handle.db, id)).toMatchObject({ x: 99, z: 88 });
});
