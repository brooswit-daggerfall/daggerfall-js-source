# DFO-93: thin Bun + SQLite staging backend

A deliberately small slice (not the full DFO-7 Bun/SQLite migration): enough to start a new character and
join the same session as a second player on the real client's existing wire protocol. See `brief` on DFO-93
and the wire format comment at the top of `../src/net/wire.js`.

## What this is

- `index.js` — a `Bun.serve` app exposing `/api/health`, `/api/token` and a `/ws` upgrade, all on one origin.
- `room.js` — one shared room. Reuses `src/net/wire.js`'s `parseClient` unchanged, so `hello`/`pose` frames
  from the real client parse exactly as the Cloudflare relay parses them today. Implements `hello → welcome`,
  `join`, `leave`, `pose` — the subset DFO-93 scoped in. Every other real message kind (chat, trade, guild,
  quests, ...) parses without error but this slice does not act on it; those are the queued parity gaps, not
  protocol bugs.
- `identity.js` — an Ed25519 keypair (kept in SQLite) and a guest-token minter, the same shape as
  `app/lib/privateHost.mjs`'s own private-server minter, reusing `src/net/identityToken.js` unchanged.
- `db.js` — `bun:sqlite`. Two tables: `kv` (the host's signing key) and `characters` (id, name, last pose).
  A restart re-opens the same file and every character rejoins where it left off — `smoke.test.js` proves
  this directly.

## What this is not

- Not the full relay: no chat, guilds, renown, trade, quests, siege, cards, economy, or any of the invented
  DFO content DFO-7 means to drop. One shared room, not the streaming world's many cell rooms.
- Not a production deploy. No upstream calls, no live accounts, no production secrets. Point this only at a
  disposable, test-only SQLite file.
- Not a replacement for DFO-83's held workflows — this adds no GitHub Actions and does not touch, run, or
  redeploy any of them.

## Launch (staging/local)

```sh
cd server-staging
STAGING_PORT=7790 \
STAGING_DB_FILE=/absolute/path/to/a/disposable/staging.sqlite \
STAGING_INVITE_CODE='pick-a-long-random-string' \
bun run index.js
```

Required env:
- `STAGING_INVITE_CODE` — required; the server refuses to start without it (the invite-only gate). No default,
  and none is baked in here — pick a fresh one per environment.
- `STAGING_PORT` — default `7790`.
- `STAGING_DB_FILE` — default `staging.sqlite` (relative to cwd). Use an absolute path to a disposable,
  test-only file; never point this at any file with real player data.

## Same-origin contract with DFO-92

DFO-92 is isolating the client's endpoints by environment. This backend expects the staging build's `/api`
and `/ws` to resolve, same-origin, to this process — i.e. a reverse proxy in front of this port terminates
TLS and forwards `/api/*` and `/ws` here unchanged. This repo's backend files (`server-staging/`) are kept
separate from DFO-92's client-side changes; nothing here edits `src/`.

## Health check

```sh
curl -s http://<host>/api/health
# {"ok":true,"players":<n>}
```

## Verifying it end to end (what was actually run for this ticket)

```sh
bun test server-staging/smoke.test.js
```

This starts the server in-process on an ephemeral port and, using real `WebSocket` clients and the real
`hello`/`welcome`/`join`/`pose` wire frames:
- confirms `/api/token` and `/ws` both refuse a request without the invite code;
- mints a guest token with the invite code;
- has client A `hello`, then client B join and `hello` — A receives `join` for B, B's `welcome` lists A as a
  peer — then B poses and A receives that `pose` (the ticket's "second test browser can join ... and observe
  the other player");
- disconnects a character after moving, reopens the server's own SQLite file, and reconnects the same
  id+secret with no pose in its hello — confirms the room restores its last stored pose (the exit gate:
  "restart and tested restore preserve state").

This is protocol-level evidence (two real WebSocket clients speaking the real wire format), not a rendered
two-browser gameplay recording — the full DFO client's boot and asset pipeline were out of scope for this
slice. **Hosted, two-real-browser visual verification is the next step owned by Tayne's isolated staging
deploy, per the ticket.**

## Rollback

This is a new, self-contained directory (`server-staging/`) with no edits to any existing file, no new
GitHub Actions, and no changes to `wrangler.toml`/the Cloudflare relay. Rollback is: stop the `bun run
index.js` process (or the unit/container running it) and point the reverse proxy back at the existing
Cloudflare relay; delete `server-staging/` to remove the code. The SQLite file is local to this process and
touches nothing else.
