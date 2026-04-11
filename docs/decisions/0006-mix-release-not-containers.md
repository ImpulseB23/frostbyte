# 0006. mix release + systemd instead of containers

**Status**: accepted, 2026-04-11

## Context

Standard deployment options for an Elixir service in 2026:

1. **`mix release` + systemd**: build a release locally or in CI, rsync the
   tarball to the server, restart a systemd unit. Elixir releases are
   already self-contained (they bundle the ERTS runtime, deps, and your
   compiled app into a single directory).
2. **Docker image + docker compose / plain docker**: build an image, push
   to a registry, pull and run on the server.
3. **Docker image + Kubernetes / Nomad**: the same but orchestrated.
4. **Kamal / mrsk**: pull-based Docker deploys with built-in health checks
   and zero-downtime rollouts.

## Decision

**`mix release` + systemd**, directly on the VM. No Docker, no
orchestrator.

Build process:
- Locally or in CI: `MIX_ENV=prod mix release`
- `rsync -a _build/prod/rel/frostbyte/ deploy@host:/opt/frostbyte/releases/<ts>/`
- `ssh deploy@host "ln -sfn /opt/frostbyte/releases/<ts> /opt/frostbyte/current && sudo systemctl restart frostbyte"`

Systemd handles process supervision, auto-restart on crash, log forwarding
to journald, and boot ordering.

## Rationale

1. **Releases already are self-contained artifacts.** The tarball includes
   the entire Erlang runtime and every dep. There is nothing Docker would
   add in terms of reproducibility that `mix release` doesn't already give
   us.
2. **Hot code upgrades, one of Elixir's signature features, become
   painful inside containers.** Every container restart throws away state
   we might otherwise preserve.
3. **Distributed Erlang clustering inside Docker networking has known
   gotchas** around epmd port allocation and node name resolution. Doable,
   but extra yak-shaving for no benefit.
4. **Operational simplicity.** One extra layer (the container runtime)
   is one extra thing to debug, monitor, and secure. On a single VM with
   one app, we gain nothing and lose debugging clarity.
5. **Deploys are faster without Docker.** Build, rsync, restart. No image
   push, pull, extract cycle.
6. **We are not multi-tenant.** Docker's isolation value is highest when
   you run many unrelated things on one box. We run one thing.

Containers make sense when:
- You're orchestrating many services with k8s / Nomad.
- You're running a polyglot fleet and want consistent packaging.
- You need the isolation for security / noisy neighbors.

None of that applies to Frostbyte in v1.

## Consequences

- Deploys are one-shot rsync + systemctl restart. Simple, fast, reliable,
  slightly more hands-on than `git push`-driven PaaS deploys.
- Release restarts cause a < 1 second blip in which channels briefly
  disconnect. Phoenix channels reconnect automatically on the client side,
  so users see this as a momentary hiccup, not an outage.
- If we ever want multi-machine, zero-downtime, blue-green deploys, the
  `mix release` output is the same artifact you'd ship to Kamal, Kubernetes,
  or Fly. Changing the deployment target is a matter of changing the
  deploy script, not rebuilding the app.
- CI/CD can be added later (GitHub Actions running `mix release` and
  rsyncing via an SSH key). Until then, deploys happen from a dev machine
  with a local build.
