// DFO-93: thin Bun + SQLite staging backend slice. Serves /api and /ws on one origin (coordinated with DFO-92's
// client-side endpoint config, which is expected to point same-origin at these two paths) so a browser needs no
// cross-origin config to reach it. Invite-only: every /api/token and /ws request must carry the session's
// STAGING_INVITE_CODE - the smallest "authenticated or invite-only" gate DFO-93 asks for. No upstream calls, no
// production data, no held DFO-83 workflow is touched or run by this file.
import { openDb } from './db.js';
import { hostKeys, tokenMinter } from './identity.js';
import { createRoom } from './room.js';

/** Builds and starts the server. Exported so a test can run it in-process on an ephemeral port; index.js also
 *  runs this itself (below) when launched directly, which is the real deploy entrypoint. */
export async function startServer({ port = Number(process.env.STAGING_PORT ?? 7790), dbFile = process.env.STAGING_DB_FILE ?? 'staging.sqlite', inviteCode = process.env.STAGING_INVITE_CODE } = {}) {
  if (!inviteCode) throw new Error('STAGING_INVITE_CODE is required (invite-only gate) - set it before starting');

  const db = openDb(dbFile);
  const { privateKey } = await hostKeys(db);
  const mint = tokenMinter(privateKey);
  const room = createRoom({ db });

  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
  const invited = (req, url) => (req.headers.get('x-invite-code') ?? url.searchParams.get('code')) === inviteCode;

  const server = Bun.serve({
  port,
  async fetch(req, srv) {
    const url = new URL(req.url);

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === '/api/health') return json(200, { ok: true, players: room.size() });

    if (url.pathname === '/api/token' && req.method === 'POST') {
      if (!invited(req, url)) return json(403, { error: 'invite required' });
      let body;
      try { body = await req.json(); } catch { return json(400, { error: 'bad body' }); }
      const s = typeof body?.s === 'string' ? body.s : null;
      const n = typeof body?.n === 'string' ? body.n : null;
      if (!s || !n) return json(400, { error: 'bad name' });
      const tok = await mint({ s, n }).catch(() => null);
      if (!tok) return json(400, { error: 'mint failed' });
      return json(200, { tok });
    }

    if (url.pathname === '/ws') {
      if (!invited(req, url)) return json(403, { error: 'invite required' });
      if (srv.upgrade(req)) return undefined;
      return json(400, { error: 'expected websocket' });
    }

    return json(404, { error: 'no such path' });
  },
  websocket: {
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
