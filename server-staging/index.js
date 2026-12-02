// DFO-93: thin Bun + SQLite staging backend slice. Serves /api and /ws on one origin (coordinated with DFO-92's
// client-side endpoint config, which is expected to point same-origin at these two paths) so a browser needs no
// cross-origin config to reach it. No upstream calls, no production data, no held DFO-83 workflow is touched or
// run by this file.
//
// SECURITY (DFO-93 Jira comment 56932, fixed in this revision):
//  - the invite code is never sent in a URL: it is a header on POST /api/session alone. That endpoint hands
//    back a short-lived, single-use `ticket` (identity.js ticketStore) - THAT is what rides the /ws URL, and it
//    is worthless after one use or TICKET_TTL_S seconds.
//  - every request (session mint and ws upgrade) must carry the exact configured Origin - no wildcard CORS.
//  - binds loopback-only by default; a reverse proxy (Caddy) in front terminates TLS (see README).
//  - explicit caps: concurrent connections, request body size, and raw frame size before it ever reaches the
//    wire parser.
//  - rollback is offline-only (README) - stopping this process must never fail over to any relay, upstream or
//    otherwise.
import { openDb, characterGet, characterCreate } from './db.js';
import { hostKeys, tokenMinter, verifierFor, ticketStore, randomId, randomRecovery, hashRecovery, recoveryMatches } from './identity.js';
import { createRoom } from './room.js';

const DEFAULT_MAX_CONNECTIONS = 32;
const SESSION_BODY_MAX = 1024;
const NAME_RE = /^.{1,24}$/;
const ID_SHAPE_RE = /^p[0-9a-f]{24}$/; // identity.js randomId's own shape
const RECOVERY_SHAPE_RE = /^[A-Za-z0-9_-]{20,64}$/;

/** Builds and starts the server. Exported so a test can run it in-process on an ephemeral port; index.js also
 *  runs this itself (below) when launched directly, which is the real deploy entrypoint. `maxConnections` is
 *  overridable only so the test can exercise the cap without opening 32+ real sockets - the real deploy
 *  always uses the default. */
export async function startServer({
  port = Number(process.env.STAGING_PORT ?? 7790),
  hostname = process.env.STAGING_HOST ?? '127.0.0.1',
  dbFile = process.env.STAGING_DB_FILE ?? 'staging.sqlite',
  inviteCode = process.env.STAGING_INVITE_CODE,
  allowedOrigin = process.env.STAGING_ALLOWED_ORIGIN,
  maxConnections = DEFAULT_MAX_CONNECTIONS,
} = {}) {
  if (!inviteCode) throw new Error('STAGING_INVITE_CODE is required (invite-only gate) - set it before starting');
  if (!allowedOrigin) throw new Error('STAGING_ALLOWED_ORIGIN is required (exact Origin check) - set it before starting');

  const db = openDb(dbFile);
  const { privateKey, publicKey } = await hostKeys(db);
  const mint = tokenMinter(privateKey);
  const verify = verifierFor(publicKey);
  const tickets = ticketStore();
  const room = createRoom({ db, verify });

  // CONNECTION CAP (Wroosbit review 56963): room.size() only counts sockets that completed `hello`, so a
  // socket opened and left silent never counted against MAX_CONNECTIONS - exact-head repro opened 40 such
  // sockets while health reported 0 players. `openConnections` counts every accepted upgrade regardless of
  // hello, incremented synchronously right after `srv.upgrade` succeeds (no `await` between the check below
  // and the increment, so concurrent /ws requests cannot both pass the check for the same slot) and
  // decremented in the websocket `close` handler, which Bun calls for every socket it opened.
  let openConnections = 0;

  const cors = { 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-invite-code', Vary: 'Origin' };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
  const sameOrigin = (req) => req.headers.get('origin') === allowedOrigin;

  const server = Bun.serve({
    port,
    hostname,
    maxRequestBodySize: SESSION_BODY_MAX,
    async fetch(req, srv) {
      const url = new URL(req.url);

      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (!sameOrigin(req)) return json(403, { error: 'origin refused' });

      if (url.pathname === '/api/health') return json(200, { ok: true, players: room.size(), connections: openConnections });

      if (url.pathname === '/api/session' && req.method === 'POST') {
        // The invite is ADMISSION ONLY (Jira DFO-93 comment 56938) - it says "you may play on this staging
        // session at all," never "you may claim or resume this particular character." It is checked here and
        // nowhere else gates character ownership.
        if (req.headers.get('x-invite-code') !== inviteCode) return json(403, { error: 'invite required' });
        let body;
        try { body = await req.json(); } catch { return json(400, { error: 'bad body' }); }
        const n = typeof body?.n === 'string' && NAME_RE.test(body.n) ? body.n : null;
        if (!n) return json(400, { error: 'bad name' });

        let id, saved;
        const resume = body?.resume;
        if (resume !== undefined) {
          // RESUMING AN EXISTING CHARACTER: the request body's id is never trusted on its own - it must come
          // with the recovery secret this host handed back ONCE, when that id was first created. The invite
          // code above cannot substitute for this; anyone can have it.
          const resumeId = typeof resume?.id === 'string' && ID_SHAPE_RE.test(resume.id) ? resume.id : null;
          const recovery = typeof resume?.recovery === 'string' && RECOVERY_SHAPE_RE.test(resume.recovery) ? resume.recovery : null;
          if (!resumeId || !recovery) return json(400, { error: 'bad resume' });
          saved = characterGet(db, resumeId);
          if (!saved || !(await recoveryMatches(recovery, saved.recovery_hash))) return json(403, { error: 'bad recovery' });
          id = resumeId;
        } else {
          // A BRAND-NEW CHARACTER: the server names it, never the request body (the actual fix for 56938 - the
          // first revision signed whatever `s` the body sent). The recovery secret is handed back exactly
          // once; this host keeps only its hash, and losing it means losing that character, same as any other
          // local-only guest credential (the existing app/lib/privateHost.mjs precedent).
          id = randomId();
          const recovery = randomRecovery();
          characterCreate(db, { id, name: n, recoveryHash: await hashRecovery(recovery), x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
          saved = { recovery }; // carried through to the response below, not persisted in the clear
        }

        const tok = await mint({ s: id, n }).catch(() => null);
        if (!tok) return json(400, { error: 'mint failed' });
        const ticket = tickets.mint({ s: id, n, tok });
        return json(200, { id, ticket, tok, ...(saved.recovery ? { recovery: saved.recovery } : {}) });
      }

      if (url.pathname === '/ws') {
        // Check-then-increment with no `await` between them: two concurrent /ws requests run this fetch
        // handler interleaved at `await` points only, so this synchronous span cannot both observe the same
        // under-cap count and both proceed into the cap.
        if (openConnections >= maxConnections) return json(503, { error: 'full' });
        const ticket = url.searchParams.get('ticket');
        const claim = ticket ? tickets.take(ticket) : null;
        if (!claim) return json(403, { error: 'bad or expired ticket' });
        if (srv.upgrade(req)) { openConnections += 1; return undefined; }
        return json(400, { error: 'expected websocket' });
      }

      return json(404, { error: 'no such path' });
    },
    websocket: {
      maxPayloadLength: 16 * 1024, // the wire's own MAX_FRAME_BYTES (src/net/wire.js) - refused before parseClient runs at all
      open(ws) { ws.data = room.attach(ws); },
      message(ws, raw) { ws.data?.message(raw); },
      close(ws) { ws.data?.close(); openConnections -= 1; },
    },
  });

  return { server, db, room, stop: () => { server.stop(true); db.close(); } };
}

if (import.meta.main) {
  const { server, room } = await startServer();
  console.log(`DFO-93 staging backend listening on :${server.port} (players=${room.size()})`);
}
