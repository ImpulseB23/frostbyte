# 0003. Elixir + Phoenix for the sync server

**Status**: accepted, 2026-04-11

## Context

The sync server has a simple but demanding workload:

- Hundreds to thousands of long-lived WebSocket connections.
- Small messages (~200 bytes) broadcast to room members with low latency.
- Per-room state held in memory.
- One bad room must not affect the others.
- Graceful reconnection and presence tracking without custom plumbing.
- Eventually multi-region for global latency.

Candidate stacks considered:

- **Go + gorilla/websocket + Redis pub/sub**: fine, but everything Redis gives
  us is already in Phoenix natively. Extra moving parts.
- **Node.js + Socket.io**: works, but single-threaded event loop, no process
  isolation for rooms, weaker supervision story.
- **Rust + tungstenite + custom actor layer**: overkill, slow to iterate,
  every problem we'd solve has been solved twice in Phoenix already.
- **Elixir + Phoenix**: rooms as GenServers under a DynamicSupervisor,
  Phoenix.PubSub for cross-node fanout, Phoenix.Presence for membership,
  Phoenix.Channels for the transport, Let-It-Crash supervision for
  per-room isolation. BEAM's standard sweet spot.

## Decision

Elixir 1.19 on Erlang/OTP 28, Phoenix 1.8, Bandit HTTP server. Single app
with Boundary for compile-time layering (see ADR 0002).

Dependencies kept minimal. The first `mix.exs` is just Phoenix + telemetry
+ jason + DNSCluster + Bandit + Boundary. No Ecto, no LiveView, no Swoosh,
no Tailwind, no esbuild, no asset pipeline. This is a pure WebSocket + JSON
server.

## Consequences

- One language, one runtime. No second service to operate until profiling
  proves we need one.
- Per-room crash isolation is free via DynamicSupervisor.
- Multi-region clustering later via libcluster + Phoenix.PubSub PG adapter
  is a known pattern.
- BEAM scales to millions of WS connections on a single box, so we're
  unlikely to hit runtime limits for a long time.
- Developer pool is smaller than Node or Go, but Elixir is approachable
  enough that a new contributor can ramp in a few days.
- We're committed to Phoenix's channel protocol, which is fine. If we ever
  need to switch to raw WebSocket framing we can, but there's no reason to.
