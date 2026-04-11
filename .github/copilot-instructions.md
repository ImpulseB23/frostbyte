# copilot instructions for frostbyte

these instructions are loaded by github copilot for both chat and code review in
this repository. keep them concise and factual.

## what this project is

frostbyte is a watch-party sync service. a browser extension plus an elixir
realtime server keep everyone's video playback locked to a single authoritative
server clock. each viewer streams from their own account on the real platform
(netflix, youtube, disney+, twitch, etc.). the server never re-broadcasts video,
only sync events.

## repo layout

```
server/     phoenix 1.8 + elixir 1.19 + otp 28 sync server
landing/    vite + vue 3 + typescript static landing (frostbyte.tv)
extension/  browser extension · not yet scaffolded
docs/       architecture, protocol spec, sync algorithm, decision records
branding/   brand assets
```

## architecture layering

the server uses [boundary](https://hex.pm/packages/boundary) to enforce strict
context layering at compile time. contexts call each other in one direction:

```
frostbyte_web  →  frostbyte.rooms  →  frostbyte.sync  →  frostbyte.protocol
```

- `frostbyte.protocol` owns wire format encode/decode. pure functions, no io.
- `frostbyte.sync` owns session clock projection, drift math, scheduling.
  pure functions, no processes.
- `frostbyte.rooms` owns the per-room `genserver` and the `dynamicsupervisor`.
- `frostbyte_web` owns the phoenix endpoint, channels, and http layer.

reaching across layers in the wrong direction is a compile error. do not
propose a fix that routes a call past a boundary.

## testing

```bash
cd server && mix test                          # 62 tests currently
cd landing && bun run build                    # type-check + vite build
```

mix must pass with `--warnings-as-errors`. format is enforced via
`mix format --check-formatted`. ci runs all of this on every pr.

## review priorities

when reviewing prs, weight these in order:

1. **correctness in the sync algorithm.** clock projection, drift correction,
   lead-time scheduling, stale-action rejection. see docs/sync-algorithm.md.
2. **boundary violations.** a module that reaches into another context's
   internals is always wrong even if the code "works".
3. **test coverage for new server functions.** every public function in
   protocol, sync, and rooms should have a test.
4. **no hacks, no placeholder code, no todo/fixme comments.** frostbyte is
   held to faang-level standards. hacks get rejected even if they pass tests.
5. **commit messages follow conventional commits** and are lowercase and
   casual. no ai attribution, no co-authored-by trailers, ever.

## code style

- elixir: idiomatic phoenix, use `with` for happy-path chains, keep modules
  under ~300 lines. no `try`/`rescue` unless catching a specific transformable
  error. prefer pattern matching in function heads over case.
- typescript: single-file vue components with composition api and
  `<script setup lang="ts">`. plain css in scoped style blocks. no tailwind,
  no component libraries.
- no em dashes anywhere. no emoji in code, docs, or commits unless the user
  explicitly asked for them.

## what NOT to propose

- adding redis, postgres, kafka, or kubernetes. the architecture is
  deliberately minimal. see adr 0005 and 0006.
- adding a second language to the server (go, rust). see adr 0003.
- adding a framework to the landing (nuxt, next.js). the landing is a plain
  vite spa and stays that way.
- switching from gpl-3.0.
- removing boundary.
