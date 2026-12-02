# DFO-93: thin Bun + SQLite staging backend

A deliberately small slice (not the full DFO-7 Bun/SQLite migration): enough to start a new character and
join the same session as a second player on the real client's existing wire protocol. See `brief` on DFO-93
and the wire format comment at the top of `../src/net/wire.js`.

**Revision note:** two earlier revisions of this slice were reviewed and must not be deployed:
`e791f3e4` kept the invite code in the `/ws` URL and let any hello inherit a disconnected character's saved
SQLite row with no server-verified check (comments 56931/56932); `20c43dfa` fixed those but still let the
request body name its own character id, so the shared invite alone could mint a verified session for
*any* existing character (comment 56938). This file describes the revision that fixes all three.

## What this is

- `index.js` — a `Bun.serve` app exposing `/api/health`, `/api/session` and a `/ws` upgrade, all on one
  origin, bound to loopback by default.
- `identity.js` — an Ed25519 keypair (kept in SQLite), a guest-token minter, and a short-lived one-time
  connection-ticket store. Reuses `src/net/identityToken.js` unchanged.
- `room.js` — one shared room. Reuses `src/net/wire.js`'s `parseClient` unchanged, so `hello`/`pose` frames
  from the real client parse exactly as the Cloudflare relay parses them today. Implements `hello → welcome`,
  `join`, `leave`, `pose` — the subset DFO-93 scoped in. Every other real message kind (chat, trade, guild,
  quests, ...) parses without error but this slice does not act on it; those are the queued parity gaps, not
  protocol bugs.
- `db.js` — `bun:sqlite`. Two tables: `kv` (the host's signing key) and `characters` (id, name, a recovery
  hash, last pose). A restart re-opens the same file and every character rejoins where it left off —
  `smoke.test.js` proves this directly, by actually stopping and restarting the server against the same file.

## What this is not

- Not the full relay: no chat, guilds, renown, trade, quests, siege, cards, economy, or any of the invented
  DFO content DFO-7 means to drop. One shared room, not the streaming world's many cell rooms.
- Not a production deploy. No upstream calls, no live accounts, no production secrets. Point this only at a
  disposable, test-only SQLite file.
- Not a replacement for DFO-83's held workflows — this adds no GitHub Actions and does not touch, run, or
  redeploy any of them.

## Security model

- **The invite is admission only — never an ownership claim.** `POST /api/session` takes it as a header
  (`x-invite-code`), and it decides one thing: whether this staging session will talk to you at all. It is
  checked nowhere else and it proves nothing about which character you may play.
- **A new character's id is server-generated**, never read from the request body (`identity.js randomId`,
  shape `p[0-9a-f]{24}`). The server also generates a `recovery` secret and hands it back exactly once in
  the `/api/session` response; only its SHA-256 hash is kept (`characters.recovery_hash`). Losing it means
  losing that character — the same deal `app/lib/privateHost.mjs`'s own device subject already makes, just
  server-issued instead of client-chosen, which is what makes it unguessable.
- **Resuming an existing character requires that exact recovery secret**, compared with a constant-time
  check (`identity.js recoveryMatches`) — `{ resume: { id, recovery } }` in the `/api/session` body. A
  correct invite code with a missing or wrong recovery secret is refused (403); it never falls back to
  minting a fresh character under the id that was asked for, which would let anyone squat on it. See
  `smoke.test.js`'s "invite alone is refused" and "server-named, not client-chosen" tests.
- **SQLite ownership also requires a verified, expiring session at hello time.** `/api/session` returns a
  signed `tok` (Ed25519, 300s TTL) over that same server-issued id. `room.js` refuses to read or write a
  character's saved row unless the hello's `tok` verifies fresh against this host's own key AND its subject
  exactly equals the hello's `id` — this is on top of the recovery check above, not instead of it: a hello
  cannot forge or outlast the signature, so a disconnected character's saved state cannot be taken over or
  restored by a session that never passed the recovery check for it.
- **Exact `Origin` is required** on every request (`STAGING_ALLOWED_ORIGIN`) — `/api/session` and the `/ws`
  upgrade both refuse a mismatch.
- **No wildcard CORS** — `Access-Control-Allow-Origin` reflects only the one configured origin.
- **Binds loopback-only by default** (`STAGING_HOST`, default `127.0.0.1`) — put a reverse proxy in front for
  TLS and external exposure (Caddy example below).
- **Explicit limits**: at most 32 concurrently open sockets, a 1 KiB cap on the `/api/session` body, and a
  16 KiB cap on a raw WebSocket frame (the wire's own `MAX_FRAME_BYTES`) enforced by the socket layer before
  a byte of it ever reaches `parseClient`. The connection cap counts every accepted `/ws` upgrade, not only
  ones that went on to say `hello` — an earlier revision counted `room.size()` (hello'd characters only), so
  a socket that opened and said nothing never counted against it (Wroosbit review, Jira comment 56963).
  `/api/health`'s `connections` field reports the real open-socket count; `players` is still hello'd
  characters only.

## Launch (staging/local)

```sh
cd server-staging
STAGING_PORT=7790 \
STAGING_HOST=127.0.0.1 \
STAGING_DB_FILE=/absolute/path/to/a/disposable/staging.sqlite \
STAGING_INVITE_CODE='pick-a-long-random-string' \
STAGING_ALLOWED_ORIGIN='https://daggerfall-staging.brooswit.nexus' \
bun run index.js
```

Required env (the process refuses to start without either of the first two):
- `STAGING_INVITE_CODE` — no default; pick a fresh one per environment.
- `STAGING_ALLOWED_ORIGIN` — the exact origin the staging client is served from.
- `STAGING_PORT` — default `7790`.
- `STAGING_HOST` — default `127.0.0.1` (loopback-only; a reverse proxy sits in front).
- `STAGING_DB_FILE` — default `staging.sqlite` (relative to cwd). Use an absolute path to a disposable,
  test-only file; never point this at any file with real player data.

### Reverse proxy (Caddy) example

```
daggerfall-staging.brooswit.nexus {
  reverse_proxy /api/* 127.0.0.1:7790
  reverse_proxy /ws    127.0.0.1:7790
  # everything else served by the static staging build
}
```

## Same-origin contract with DFO-92

DFO-92 is isolating the client's endpoints by environment. This backend expects the staging build's `/api`
and `/ws` to resolve, same-origin, to this process via the reverse proxy above. This repo's backend files
(`server-staging/`) are kept separate from DFO-92's client-side changes; nothing here edits `src/`.

## Health check

```sh
curl -s -H 'Origin: https://daggerfall-staging.brooswit.nexus' https://daggerfall-staging.brooswit.nexus/api/health
# {"ok":true,"players":<n>}
```

## Verifying it end to end (what was actually run for this ticket)

```sh
bun test server-staging/smoke.test.js
```

This starts the server in-process on an ephemeral port and, using real `WebSocket` clients and the real
`hello`/`welcome`/`join`/`pose` wire frames:
- confirms `/api/session` and `/ws` both refuse the wrong `Origin`, a missing invite code, a missing ticket,
  and an already-spent ticket;
- confirms a new character's id is server-generated even when the request body tries to name one itself, and
  that resuming a character with the right invite code but the wrong (or no) recovery secret is refused;
- has client A `hello`, then client B join and `hello` — A receives `join` for B, B's `welcome` lists A as a
  peer — then B poses and A receives that `pose` (the ticket's "second test browser can join ... and observe
  the other player");
- confirms a hello with no token, or with a different session's valid token claiming someone else's `id`, is
  refused and never touches that id's SQLite row (negative ownership test);
- confirms a same-id reconnect's OLD socket closing late does not evict the NEW one (self-review 56931);
- stops the server, restarts it against the same SQLite file, and resumes the same character (invite +
  its real recovery secret) — confirms the room restores its last stored pose (the exit gate: "restart and
  tested restore preserve state").

This is protocol-level evidence (two real WebSocket clients speaking the real wire format), not a rendered
two-browser gameplay recording — the full DFO client's boot and asset pipeline were out of scope for this
slice. **Hosted, two-real-browser visual verification is the next step owned by Tayne's isolated staging
deploy, per the ticket.**

## Rollback

This is a new, self-contained directory (`server-staging/`) with no edits to any existing file, no new
GitHub Actions, and no changes to `wrangler.toml`/the Cloudflare relay. Rollback is **offline-only**: stop
the `bun run index.js` process (or the unit/container running it) and leave it stopped. Do not fail over to
the Cloudflare relay or any other relay, upstream or otherwise — DFO-1's own rule is that when no matching
self-hosted backend answers, the client suppresses Online/Sign-in and stays on Offline. The SQLite file is
local to this process and touches nothing else; delete `server-staging/` to remove the code entirely.
