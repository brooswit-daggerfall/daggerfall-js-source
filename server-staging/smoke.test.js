// DFO-93: a standalone smoke test for this slice alone - NOT wired into the repo's existing `npm test`/CI
// harness (DFO-83 holds that, and is untouched here), and it runs no inherited workflow or production target.
// Run directly with `bun test server-staging/smoke.test.js`.
//
// Proves, at the protocol level, the acceptance DFO-93 asks for: a second client joining the same session
// observes the first player (join + pose), using the real client wire format (src/net/wire.js parses both
// sides), plus the invite gate and SQLite-backed restore of a character's last pose across a restart.
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { startServer } from './index.js';

const DB_FILE = `/tmp/dfo93-smoke-${Date.now()}.sqlite`;
const CODE = 'dfo93-smoke-code';
let handle;
let base;

beforeAll(async () => {
  handle = await startServer({ port: 0, dbFile: DB_FILE, inviteCode: CODE });
  base = `http://127.0.0.1:${handle.server.port}`;
});

afterAll(() => {
  handle.stop();
  for (const suffix of ['', '-wal', '-shm']) { try { unlinkSync(DB_FILE + suffix); } catch { /* not present */ } }
});

function wsUrl() { return `ws://127.0.0.1:${handle.server.port}/ws?code=${CODE}`; }

function nextMessage(ws) {
  return new Promise((resolve) => ws.addEventListener('message', (e) => resolve(JSON.parse(e.data)), { once: true }));
}

function helloFrame(id, name) {
  return JSON.stringify({
    t: 'hello', id, secret: 'secret-'.padEnd(12, '0') + id,
    name, look: { race: 'Breton', gender: 'male' }, pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
  });
}

test('rejects /api/token and /ws without the invite code', async () => {
  const res = await fetch(`${base}/api/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: 'x', n: 'y' }) });
  expect(res.status).toBe(403);

  const ws = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws`);
  const closed = new Promise((resolve) => ws.addEventListener('close', resolve));
  await closed;
});

test('mints a token with the invite code', async () => {
  const res = await fetch(`${base}/api/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE },
    body: JSON.stringify({ s: 'guest-abc', n: 'Tester' }),
  });
  expect(res.status).toBe(200);
  const { tok } = await res.json();
  expect(typeof tok).toBe('string');
});

test('two clients: hello, welcome, join, and pose cross to the other player', async () => {
  const a = new WebSocket(wsUrl());
  await new Promise((resolve) => a.addEventListener('open', resolve));
  a.send(helloFrame('pAAAAAAAAAAAAAAAAAAAAAAAAA', 'Alice'));
  const welcomeA = await nextMessage(a);
  expect(welcomeA.t).toBe('welcome');
  expect(welcomeA.peers).toEqual([]);

  const b = new WebSocket(wsUrl());
  await new Promise((resolve) => b.addEventListener('open', resolve));
  const joinSeenByA = nextMessage(a); // Alice should hear Bob join
  b.send(helloFrame('pBBBBBBBBBBBBBBBBBBBBBBBBB', 'Bob'));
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

test('a reconnect with the right id+secret restores its last pose from SQLite', async () => {
  const id = 'pCCCCCCCCCCCCCCCCCCCCCCCCC';
  const secret = 'secret-0000' + id;
  const c1 = new WebSocket(wsUrl());
  await new Promise((resolve) => c1.addEventListener('open', resolve));
  c1.send(JSON.stringify({ t: 'hello', id, secret, name: 'Cara', look: { race: 'Breton', gender: 'female' }, pose: { x: 5, y: 0, z: 7, yaw: 0, pitch: 0 } }));
  await nextMessage(c1); // welcome
  c1.send(JSON.stringify({ t: 'pose', p: { x: 99, y: 0, z: 88, yaw: 0, pitch: 0 } }));
  await Bun.sleep(20); // let the room persist it before we disconnect
  c1.close();
  await Bun.sleep(20);

  const c2 = new WebSocket(wsUrl());
  await new Promise((resolve) => c2.addEventListener('open', resolve));
  c2.send(JSON.stringify({ t: 'hello', id, secret, name: 'Cara', look: { race: 'Breton', gender: 'female' } })); // no pose this time: restored from SQLite
  const welcome = await nextMessage(c2);
  expect(welcome.t).toBe('welcome');
  c2.close();

  const { characterGet } = await import('./db.js');
  const row = characterGet(handle.db, id);
  expect(row).toMatchObject({ x: 99, z: 88 });
});
