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
import { openDb } from './db.js';
import { hostKeys, tokenMinter, verifierFor, ticketStore } from './identity.js';
import { createRoom } from './room.js';

const MAX_CONNECTIONS = 32;
const SESSION_BODY_MAX = 1024;

/** Builds and starts the server. Exported so a test can run it in-process on an ephemeral port; index.js also
 *  runs this itself (below) when launched directly, which is the real deploy entrypoint. */
export async function startServer({
  port = Number(process.env.STAGING_PORT ?? 7790),
  hostname = process.env.STAGING_HOST ?? '127.0.0.1',
  dbFile = process.env.STAGING_DB_FILE ?? 'staging.sqlite',
  inviteCode = process.env.STAGING_INVITE_CODE,
  allowedOrigin = process.env.STAGING_ALLOWED_ORIGIN,
} = {}) {
  if (!inviteCode) throw new Error('STAGING_INVITE_CODE is required (invite-only gate) - set it before starting');
  if (!allowedOrigin) throw new Error('STAGING_ALLOWED_ORIGIN is required (exact Origin check) - set it before starting');

  const db = openDb(dbFile);
  const { privateKey, publicKey } = await hostKeys(db);
  const mint = tokenMinter(privateKey);
  const verify = verifierFor(publicKey);
  const tickets = ticketStore();
  const room = createRoom({ db, verify });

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

      if (url.pathname === '/api/health') return json(200, { ok: true, players: room.size() });

      if (url.pathname === '/api/session' && req.method === 'POST') {
        if (req.headers.get('x-invite-code') !== inviteCode) return json(403, { error: 'invite required' });
        let body;
        try { body = await req.json(); } catch { return json(400, { error: 'bad body' }); }
        const s = typeof body?.s === 'string' ? body.s : null;
        const n = typeof body?.n === 'string' ? body.n : null;
        if (!s || !n) return json(400, { error: 'bad name' });
        const tok = await mint({ s, n }).catch(() => null);
        if (!tok) return json(400, { error: 'mint failed' });
        const ticket = tickets.mint({ s, n, tok });
        return json(200, { ticket, tok });
      }

      if (url.pathname === '/ws') {
        if (room.size() >= MAX_CONNECTIONS) return json(503, { error: 'full' });
        const ticket = url.searchParams.get('ticket');
        const claim = ticket ? tickets.take(ticket) : null;
        if (!claim) return json(403, { error: 'bad or expired ticket' });
        if (srv.upgrade(req)) return undefined;
        return json(400, { error: 'expected websocket' });
      }

      return json(404, { error: 'no such path' });
    },
    websocket: {
      maxPayloadLength: 16 * 1024, // the wire's own MAX_FRAME_BYTES (src/net/wire.js) - refused before parseClient runs at all
      open(ws) { ws.data = room.attach(ws); },
      message(ws, raw) { ws.data?.message(raw); },
      close(ws) { ws.data?.close(); },
    },
  });

  return { server, db, room, stop: () => { server.stop(true); db.close(); } };
}

if (import.meta.main) {
  const { server, room } = await startServer();
  console.log(`DFO-93 staging backend listening on :${server.port} (players=${room.size()})`);
}
