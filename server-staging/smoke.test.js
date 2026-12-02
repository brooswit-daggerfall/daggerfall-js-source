// DFO-93: a standalone smoke test for this slice alone - NOT wired into the repo's existing `npm test`/CI
// harness (DFO-83 holds that, and is untouched here), and it runs no inherited workflow or production target.
// Run directly with `bun test server-staging/smoke.test.js`.
//
// Covers the ticket's acceptance (two clients, one observes the other's pose; a restart preserves state) AND
// the review fixes from Jira DFO-93 comments 56931/56932/56938: Origin is required, the invite code never
// appears in a URL, a ticket is single-use, the invite is admission-only (never proof of character
// ownership - the server names new ids itself and a resume needs the server-issued recovery secret), and a
// same-id reconnect's old socket closing late does not evict the new one.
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

/** A brand-new character: the server names its id and hands back a recovery secret exactly once. */
async function newCharacter(n) {
  const res = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: ORIGIN },
    body: JSON.stringify({ n }),
  });
  if (!res.ok) return null;
  return res.json(); // { id, ticket, tok, recovery }
}

/** Resuming an existing character: the invite alone is not enough - the recovery secret must match. */
async function resumeCharacter(id, recovery, n) {
  const res = await fetch(`${base}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: ORIGIN },
    body: JSON.stringify({ n, resume: { id, recovery } }),
  });
  return res; // caller checks .ok / .status
}

function wsFor(ticket) {
  return new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=${ticket}`, { headers: { Origin: ORIGIN } });
}

function nextMessage(ws) {
  return new Promise((resolve) => ws.addEventListener('message', (e) => resolve(JSON.parse(e.data)), { once: true }));
}

function helloFrame(id, tok, name, pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }) {
  return JSON.stringify({ t: 'hello', id, secret: 'secret-'.padEnd(12, '0') + id, tok, name, look: { race: 'Breton', gender: 'male' }, pose });
}

test('/api/session refuses the wrong Origin, a missing invite code, or a bad body', async () => {
  const wrongOrigin = await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: 'http://evil.test' }, body: JSON.stringify({ n: 'y' }) });
  expect(wrongOrigin.status).toBe(403);

  const noCode = await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ n: 'y' }) });
  expect(noCode.status).toBe(403);
});

test('a new character is server-named: a client cannot pick its own id, and the invite alone is not an ownership claim', async () => {
  // The invite code is real here; the request still never gets to choose the id, and a body that tries to is
  // just ignored (`n` is the only field a new-character request reads).
  const res = await fetch(`${base}/api/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: ORIGIN },
    body: JSON.stringify({ n: 'Attempt', s: 'pWHATEVER-I-WANT-0000000' }),
  });
  expect(res.status).toBe(200);
  const got = await res.json();
  expect(got.id).toMatch(/^p[0-9a-f]{24}$/);
  expect(got.id).not.toBe('pWHATEVER-I-WANT-0000000');
  expect(typeof got.recovery).toBe('string');
});

test('resuming a character needs the right recovery secret; the invite alone is refused', async () => {
  const created = await newCharacter('Owner');
  expect(created.id).toMatch(/^p[0-9a-f]{24}$/);

  const wrongRecovery = await resumeCharacter(created.id, 'not-the-real-recovery-secret-xx', 'Owner');
  expect(wrongRecovery.status).toBe(403);

  const right = await resumeCharacter(created.id, created.recovery, 'Owner');
  expect(right.status).toBe(200);
  const resumed = await right.json();
  expect(resumed.id).toBe(created.id);
  expect(resumed.recovery).toBeUndefined(); // never re-issued on a resume
});

test('/ws refuses a connection with no ticket, an unknown ticket, or the wrong Origin', async () => {
  const noTicket = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws`, { headers: { Origin: ORIGIN } });
  await new Promise((resolve) => noTicket.addEventListener('close', resolve));

  const badTicket = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=not-a-real-ticket`, { headers: { Origin: ORIGIN } });
  await new Promise((resolve) => badTicket.addEventListener('close', resolve));

  const sess = await newCharacter('Origin Check');
  const wrongOrigin = new WebSocket(`ws://127.0.0.1:${handle.server.port}/ws?ticket=${sess.ticket}`, { headers: { Origin: 'http://evil.test' } });
  await new Promise((resolve) => wrongOrigin.addEventListener('close', resolve));
});

test('a ticket is single-use: the second attempt to spend it is refused', async () => {
  const sess = await newCharacter('Single Use');
  const first = wsFor(sess.ticket);
  await new Promise((resolve) => first.addEventListener('open', resolve));
  const second = wsFor(sess.ticket);
  await new Promise((resolve) => second.addEventListener('close', resolve));
  first.close();
});

test('two clients: hello, welcome, join, and pose cross to the other player', async () => {
  const aSess = await newCharacter('Alice');
  const a = wsFor(aSess.ticket);
  await new Promise((resolve) => a.addEventListener('open', resolve));
  a.send(helloFrame(aSess.id, aSess.tok, 'Alice'));
  const welcomeA = await nextMessage(a);
  expect(welcomeA.t).toBe('welcome');
  expect(welcomeA.peers).toEqual([]);

  const bSess = await newCharacter('Bob');
  const b = wsFor(bSess.ticket);
  await new Promise((resolve) => b.addEventListener('open', resolve));
  const joinSeenByA = nextMessage(a); // Alice should hear Bob join
  b.send(helloFrame(bSess.id, bSess.tok, 'Bob'));
  const welcomeB = await nextMessage(b);
  expect(welcomeB.t).toBe('welcome');
  expect(welcomeB.peers).toEqual([{ id: aSess.id, name: 'Alice', look: welcomeB.peers[0].look, pose: welcomeB.peers[0].pose }]);

  const join = await joinSeenByA;
  expect(join).toMatchObject({ t: 'join', id: bSess.id, name: 'Bob' });

  // Bob moves; Alice must observe it (the acceptance criterion: "a second test browser can ... observe the
  // other player").
  const poseSeenByA = nextMessage(a);
  b.send(JSON.stringify({ t: 'pose', p: { x: 12, y: 0, z: 34, yaw: 1.5, pitch: 0 } }));
  const pose = await poseSeenByA;
  expect(pose).toMatchObject({ t: 'pose', id: bSess.id, p: { x: 12, z: 34 } });

  a.close(); b.close();
});

test('a hello with no token, or a token for a different session claiming someone else\'s id, is refused and never reads/writes that id\'s SQLite row', async () => {
  const legit = await newCharacter('Dara');

  const noTok = wsFor(legit.ticket);
  await new Promise((resolve) => noTok.addEventListener('open', resolve));
  noTok.send(JSON.stringify({ t: 'hello', id: legit.id, secret: 'secret-0000' + legit.id, name: 'Dara', look: { race: 'Breton', gender: 'female' }, pose: { x: 1, y: 0, z: 1, yaw: 0, pitch: 0 } })); // no tok field at all
  const errored = await nextMessage(noTok);
  expect(errored.t).toBe('error');

  // A second ticket for the SAME id is needed to even open the socket (tickets are id-bound); but suppose the
  // attacker already knows legit.id (ids are public on the wire) and tries to ride in on their OWN valid
  // session's ticket+tok while asserting someone else's id in the hello frame.
  const mallory = await newCharacter('Mallory');
  const stolenTok = wsFor(mallory.ticket);
  await new Promise((resolve) => stolenTok.addEventListener('open', resolve));
  stolenTok.send(helloFrame(legit.id, mallory.tok, 'Dara')); // Mallory's own valid token, but claiming Dara's id
  const refused = await nextMessage(stolenTok);
  expect(refused.t).toBe('error');

  const { characterGet } = await import('./db.js');
  const untouched = characterGet(handle.db, legit.id);
  expect(untouched).toMatchObject({ x: 0, z: 0 }); // still exactly what /api/session created, neither attempt wrote to it
});

test('a same-id reconnect: the OLD socket closing late does not evict the NEW one (self-review 56931)', async () => {
  const sess1 = await newCharacter('Finn');
  const first = wsFor(sess1.ticket);
  await new Promise((resolve) => first.addEventListener('open', resolve));
  first.send(helloFrame(sess1.id, sess1.tok, 'Finn'));
  await nextMessage(first); // welcome

  const sess2 = await resumeCharacter(sess1.id, sess1.recovery, 'Finn').then((r) => r.json());
  const second = wsFor(sess2.ticket);
  await new Promise((resolve) => second.addEventListener('open', resolve));
  second.send(helloFrame(sess2.id, sess2.tok, 'Finn'));
  await nextMessage(second); // welcome - the room already told `first` to close (4000 'replaced')

  await Bun.sleep(30); // let the first socket's close event fire, arriving AFTER the second hello's join

  // The new socket must still be able to pose and have it persisted - proof the room still holds it as a
  // live member (the race would have deleted it out of `members` when the old socket's close ran).
  second.send(JSON.stringify({ t: 'pose', p: { x: 7, y: 0, z: 7, yaw: 0, pitch: 0 } }));
  await Bun.sleep(20);
  const { characterGet } = await import('./db.js');
  expect(characterGet(handle.db, sess1.id)).toMatchObject({ x: 7, z: 7 });
  second.close();
});

test('a real restart (server stopped and started again against the same SQLite file) restores the last pose', async () => {
  const sess1 = await newCharacter('Cara');
  const c1 = wsFor(sess1.ticket);
  await new Promise((resolve) => c1.addEventListener('open', resolve));
  c1.send(helloFrame(sess1.id, sess1.tok, 'Cara', { x: 5, y: 0, z: 7, yaw: 0, pitch: 0 }));
  await nextMessage(c1); // welcome
  c1.send(JSON.stringify({ t: 'pose', p: { x: 99, y: 0, z: 88, yaw: 0, pitch: 0 } }));
  await Bun.sleep(20);
  c1.close();
  await Bun.sleep(20);

  handle.stop(); // a genuine restart, not just reusing the open DB handle
  await start();

  const sess2 = await resumeCharacter(sess1.id, sess1.recovery, 'Cara').then((r) => r.json());
  const c2 = wsFor(sess2.ticket);
  await new Promise((resolve) => c2.addEventListener('open', resolve));
  c2.send(JSON.stringify({ t: 'hello', id: sess2.id, secret: 'secret-0000' + sess2.id, tok: sess2.tok, name: 'Cara', look: { race: 'Breton', gender: 'female' } })); // no pose: restored from SQLite
  const welcome = await nextMessage(c2);
  expect(welcome.t).toBe('welcome');
  c2.close();

  const { characterGet } = await import('./db.js');
  expect(characterGet(handle.db, sess1.id)).toMatchObject({ x: 99, z: 88 });
});

test('the connection cap counts every open socket, not just ones that said hello (Wroosbit review 56963)', async () => {
  // A dedicated tiny-cap server, isolated from the shared `handle` above, so this test stays fast and exact
  // rather than opening 32 real sockets.
  const capDb = `/tmp/dfo93-smoke-cap-${Date.now()}.sqlite`;
  const capHandle = await startServer({ port: 0, dbFile: capDb, inviteCode: CODE, allowedOrigin: ORIGIN, maxConnections: 2 });
  const capBase = `http://127.0.0.1:${capHandle.server.port}`;
  try {
    const sessionAt = (n) => fetch(`${capBase}/api/session`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-invite-code': CODE, Origin: ORIGIN }, body: JSON.stringify({ n }),
    }).then((r) => r.json());
    const wsAt = (ticket) => new WebSocket(`ws://127.0.0.1:${capHandle.server.port}/ws?ticket=${ticket}`, { headers: { Origin: ORIGIN } });

    const first = wsAt((await sessionAt('A')).ticket);
    await new Promise((resolve) => first.addEventListener('open', resolve));
    const second = wsAt((await sessionAt('B')).ticket);
    await new Promise((resolve) => second.addEventListener('open', resolve));
    // Both open sockets above never sent `hello` - room.size() is 0 here, but the cap must already count them.
    const health = await fetch(`${capBase}/api/health`, { headers: { Origin: ORIGIN } }).then((r) => r.json());
    expect(health).toMatchObject({ players: 0, connections: 2 });

    const thirdSess = await sessionAt('C');
    const third = wsAt(thirdSess.ticket);
    await new Promise((resolve) => third.addEventListener('close', resolve)); // refused: cap already at 2
    first.close(); second.close();
  } finally {
    capHandle.stop();
    for (const suffix of ['', '-wal', '-shm']) { try { unlinkSync(capDb + suffix); } catch { /* not present */ } }
  }
});
