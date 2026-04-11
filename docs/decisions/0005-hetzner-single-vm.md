# 0005. Hetzner single VM for v1 hosting

**Status**: accepted, 2026-04-11

## Context

We need a place to run the sync server. v1 capacity target is 1,000
concurrent users, which is a rounding error for BEAM. The realistic choices:

- **Fly.io**: first-class Elixir support, trivial multi-region clustering,
  bundled TLS + load balancer. ~$30-55/mo for a shared-cpu-2x/4GB equivalent.
  Bandwidth billed at $0.02/GB.
- **Hetzner Cloud**: bare VPS, 5-8× cheaper per vCPU/RAM unit. ~€4-8/mo for
  equivalent specs. 20 TB/month bandwidth included per VM. DIY TLS, DIY
  deploy, DIY clustering.
- **AWS / GCP / DigitalOcean**: all 2-4× Hetzner for comparable specs.
  Managed features we don't need.

Latency matters for the sync algorithm (every 10ms of client-server RTT
widens the scheduling window). Both Fly and Hetzner have multi-region
capability (Hetzner has FSN/NBG/HEL in EU, ASH/HIL in US, SIN in APAC).

## Decision

**Single Hetzner Cloud VM in Falkenstein (EU) for v1.** Ubuntu 24.04, 2
vCPU, 4+ GB RAM. Runs the Phoenix release directly under systemd with
Caddy in front for TLS. No container runtime, no orchestration.

Multi-region and clustering are deferred until we have users outside
Europe complaining about RTT.

## Rationale

1. **The workload is CPU-bound on BEAM, not bandwidth-bound.** Hetzner's
   cheap ARM CAX line gives the best price per WebSocket connection in the
   business. Fly's per-hour billing adds up fast once you stop iterating.
2. **Bandwidth is free at our scale on Hetzner** (20 TB included). On Fly,
   the instant we touch a chatty feature the egress bill grows noticeably.
3. **Fly's platform conveniences aren't worth the premium for a solo-owner
   project.** TLS + zero-downtime deploys + load balancing are a one-day
   setup on Hetzner and then they never change.
4. **Latency at 1k users is already fine from a single EU node** to both
   EU and US clients (sub-120ms), which is well within the sync algorithm's
   tolerance.
5. **Migration risk is low.** `mix release` output is portable; if we ever
   move to Fly or anywhere else, the deploy script changes, the app doesn't.

## Consequences

- We own the ops: OS patches, monitoring, incident response, backups. For
  v1 this is acceptable because the footprint is tiny (one VM, no DB).
- No managed zero-downtime deploys. A restart takes < 1 second and
  Phoenix channels reconnect automatically, so short blips are acceptable.
- If the VM dies hard, we have to reprovision from the
  [server-setup.md](../server-setup.md) runbook. Budget ~10 minutes from
  fresh Ubuntu to receiving traffic again, plus ~15 minutes if Erlang has
  to recompile.
- Scale-up plan: when we need multi-region, add a second VM in ASH and a
  third in SIN. libcluster with static topology handles the discovery.
  PubSub via Phoenix's PG adapter handles cross-node fanout. Estimated
  cost at 10k concurrent users across three regions: ~€25/month total.
