# 0001. Monorepo

**Status**: accepted, 2026-04-11

## Context

Frostbyte has at least three shippable artifacts that evolve together:

1. The Phoenix sync server.
2. The browser extension (Chrome + Firefox, shared codebase).
3. A landing page (static, marketing).

Potentially later: a standalone web app that embeds YouTube and Twitch with
the same sync engine.

Each of these references the wire protocol definition in the others. A
change to the protocol needs atomic updates on both sides.

## Decision

Single Git repository at `ImpulseB23/frostbyte`, with top-level directories
for each artifact:

```
frostbyte/
├── branding/
├── docs/
├── server/       phoenix app
├── extension/    (later)
└── landing/      (later)
```

Shared docs and protocol specs live at the repo root in `docs/` so both
sides can reference the same canonical source.

## Consequences

- Protocol changes can be reviewed in a single PR that touches both server
  and client.
- CI gets slightly more complex (conditional builds per directory) but
  nothing Git-based CI can't handle.
- Contributors clone one repo and have everything.
- Release versioning is per-artifact, not per-repo. Tags can be prefixed:
  `server-v0.1.0`, `extension-v0.1.0`.
- If the project ever outgrows a monorepo, splitting is a mechanical
  `git subtree split` operation.
