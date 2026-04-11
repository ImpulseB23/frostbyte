# Contributing

Thanks for your interest in contributing to frostbyte.

## Getting Started

1. Fork the repo
2. Clone your fork
3. Install prerequisites: Elixir 1.19, Erlang/OTP 28 (asdf is the easiest path)
4. Run `cd server && mix deps.get` to install Elixir dependencies
5. Run `mix test` to confirm the suite passes
6. Run `mix phx.server` to start the sync server locally on port 4000

## Before You Code

- Check existing issues and PRs to avoid duplicate work
- For non-trivial changes, open an issue first to discuss the approach
- Read [`docs/`](docs/), especially [`docs/decisions/`](docs/decisions/) for architecture decisions that are locked

## Code Standards

- **Elixir**: `mix format` and `mix compile --warnings-as-errors` must pass. No warnings
- **Boundary**: cross-context calls must respect the layering declared in `lib/frostbyte/*.ex` (`Protocol → Sync → Rooms → Web`). The compiler enforces this
- **Tests**: every public function in `Frostbyte.Protocol`, `Frostbyte.Sync`, and `Frostbyte.Rooms` should have at least one test
- **TypeScript** (extension, when it lands): ESLint and Prettier must pass

## Pull Requests

- Keep PRs focused. One concern per PR
- Write a clear description of what changed and why
- All CI checks must pass before review
- Squash merge into main

## Commit Messages

Use conventional commits:

```
feat: room creation via fresh code
fix: drift correction nudges in the wrong direction at high rate
refactor: extract sync clock from room genserver
chore: bump phoenix to 1.8.6
```

## Testing

- `mix test` runs the full suite
- New functionality needs new tests
- Don't break existing tests
- Sync algorithm logic lives in `Frostbyte.Sync` as pure functions; prefer testing it there over driving it through the Room GenServer

## Architecture

The codebase has clear context boundaries enforced by [Boundary](https://hex.pm/packages/boundary). See [`docs/architecture.md`](docs/architecture.md) and [`docs/decisions/0002-single-phoenix-app-with-boundary.md`](docs/decisions/0002-single-phoenix-app-with-boundary.md).

- `Frostbyte.Protocol` owns the wire format. Pure encode/decode, no IO
- `Frostbyte.Sync` owns the clock projection and state transitions. Pure functions, no processes
- `Frostbyte.Rooms` owns the per-room GenServer and the room registry
- `FrostbyteWeb` owns the Phoenix endpoint, channels, and HTTP layer

The compiler will reject code that reaches across these layers in the wrong direction.

## Contributor License Agreement

By submitting a PR, you agree that your contributions are licensed under the same [GPL-3.0 license](LICENSE) as the project, and you grant the project maintainers the right to relicense your contributions in the future.
