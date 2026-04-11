# Architecture

High level picture of how the pieces fit together.

## Parts

**Browser extension (client).** Injected into the tab of the streaming site the
user is watching. Content scripts hook the site's `<video>` element to observe
and control playback. A background service worker holds the WebSocket
connection to the sync server. Built on the WebExtensions API (Manifest V3)
so one codebase targets Chrome and Firefox.

**Sync server.** Phoenix application running on a single Hetzner VM. Accepts
WebSocket connections from extensions, groups them into rooms, runs the clock
sync + event scheduling algorithm, and broadcasts state changes. Stateless on
disk (rooms live only in memory as GenServers, no database in v1).

**Landing page.** Static site, separate codebase in `landing/` (not built yet).
Served at the root domain. Only job is explaining the product and linking to
the extension stores and GitHub. Completely independent of the sync server.

## Request path

```
[extension content script in netflix.com tab]
        ▲    captures play/pause/seek
        │    applies scheduled events
        ▼
[extension background service worker]
        ▲    holds websocket to wss://ws.frostbyte.tv/socket/websocket
        ▼
[cloudflare edge · proxied]
        ▲
        ▼
[caddy on hetzner · tls + reverse proxy]
        ▲
        ▼
[phoenix endpoint · /socket]
        ▲
        ▼
[FrostbyteWeb.UserSocket → FrostbyteWeb.RoomChannel]
        ▲
        ▼
[Frostbyte.Rooms → room GenServer]
        ▲
        ▼
[Frostbyte.Sync · pure functional core]
        ▲
        ▼
[Frostbyte.Protocol · encode/decode]
```

The apex `frostbyte.tv` serves the static landing page only. The realtime
sync endpoint lives at `ws.frostbyte.tv` so the two surfaces have
independent caching, DNS, and failure modes.

Boundary enforces that the arrows can only point in that direction. Web layer
can call Rooms. Rooms can call Sync. Sync can call Protocol. Reaching across
levels (Web calling Sync directly, for example) is a compile error.

## Room lifecycle

1. A user opens the extension and clicks "Create Room". Extension asks the
   server for a fresh 6-character code and opens the WebSocket.
2. Server's `Frostbyte.Rooms` context spawns a new `Room` GenServer under a
   DynamicSupervisor. Room is keyed by the code in a `Registry`.
3. Other users enter the code in their extension. Extension joins the
   `room:<code>` channel. `RoomChannel.join/3` calls `Frostbyte.Rooms.join/2`,
   which forwards to the Room process.
4. The first user to join is automatically the controller. The creator can
   grant or revoke controller permission on anyone in the room.
5. When everyone leaves, the Room process shuts down and the code is freed.

Rooms are ephemeral. If the server restarts, all rooms are gone. Users can
create a new one with the same code if they want.

## Sync model (one paragraph version)

The server holds an authoritative session clock representing "what timestamp
in the video we should be at right now". Clients periodically run an NTP-style
handshake to learn their offset from the server clock. When a controller hits
pause, the server broadcasts `{pause, at_server_time: T+200ms}`. Every client
translates T+200ms into its own local time and schedules a `video.pause()` at
that exact moment. The 200ms buffer exceeds typical WS latency so the effect
lands simultaneously across all clients. Full details in
[sync-algorithm.md](sync-algorithm.md).

## Scale target

v1 targets 1,000 concurrent users on a single €7/mo CAX21 ARM box at Hetzner
Falkenstein. The actual ceiling is much higher - BEAM handles hundreds of
thousands of WebSocket connections per node - but 1k is the shipping goal.
Multi-region and clustering are post-v1 concerns.

## Deployment shape

- Single Hetzner VM, Ubuntu 24.04
- Phoenix as a `mix release`, run by systemd
- Caddy in front for auto TLS via Let's Encrypt
- No Docker, no Kubernetes, no Redis, no Postgres, no message broker
- `deploy` user with passwordless sudo, SSH key only, UFW locked to 22/80/443
- Server provisioning captured in [server-setup.md](server-setup.md)

The minimalism is deliberate. Everything you'd normally reach for (Redis for
PubSub, Postgres for state, Kafka for events) has a native Phoenix or Elixir
answer that's faster and has one fewer thing to operate.
