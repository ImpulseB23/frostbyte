# 0002. Single Phoenix app with Boundary

**Status**: accepted, 2026-04-11

## Context

Phoenix projects can be structured as:

1. A **single Phoenix app** with Phoenix contexts (`lib/frostbyte/rooms/`,
   `lib/frostbyte/sync/`, etc.). Contexts are a convention, not enforced.
2. An **umbrella project** with multiple OTP apps (`apps/engine`,
   `apps/web`). The Elixir compiler enforces boundaries between apps.
3. A single app with the [Boundary](https://hex.pm/packages/boundary)
   library, which gives compile-time enforcement without the umbrella
   overhead.

Umbrella projects add real cost: duplicated `.formatter.exs`, duplicated
Credo and Dialyzer config, per-app `mix.exs`, refactoring friction when
moving modules between apps, and a frozen-at-day-0 guess about where the
right boundaries are. José Valim (Elixir's creator) has publicly walked
back his earlier Phoenix 1.3 umbrella recommendations and now suggests
single apps with contexts as the default.

Boundary offers compile-time boundary enforcement as a Mix compiler
plugin. You declare `use Boundary, deps: [...], exports: [...]` in each
top-level module and the compiler rejects forbidden cross-calls.

## Decision

Single Phoenix app at `server/`, with Boundary from day 1. Four contexts
declared as `top_level?: true` boundaries:

- `Frostbyte.Protocol` - wire protocol encode/decode, no deps
- `Frostbyte.Sync` - pure sync algorithm, deps: `Protocol`
- `Frostbyte.Rooms` - room lifecycle and GenServer, deps: `Sync, Protocol`
- `FrostbyteWeb` - endpoint and channels, deps: `Rooms, Protocol`

Plus `Frostbyte.Application` as a promoted top-level boundary that
declares deps on everything it supervises.

### Why `top_level?: true` on every context

Boundary's rule engine only lets a boundary depend on a sibling, a parent,
or something an ancestor already depends on. Nested sub-boundaries under
`Frostbyte` would be strictly private to their parent - nothing outside
`Frostbyte` (including `FrostbyteWeb`) could reach into them.

Promoting each context to `top_level?: true` makes them siblings at the
top level, so the web layer and the application module can declare
layered deps against them. The trade is that the boundary hierarchy and
the namespace hierarchy are visually decoupled: `Frostbyte.Rooms` lives
under `Frostbyte` in the filesystem but is an independent top-level
boundary in Boundary's graph.

The alternative was a flat `Frostbyte` boundary with `exports: [Rooms,
Sync, Protocol]`, which matches the namespace visually but gives up all
internal enforcement between contexts. We chose enforcement.

## Consequences

- Compile fails on forbidden cross-calls. `FrostbyteWeb` cannot reach
  past `Rooms` into `Sync` or `Protocol` internals by accident.
- New contexts added later need their own `use Boundary, top_level?: true,
  deps: [...]` declaration and must be added to `Frostbyte.Application`'s
  deps list.
- Graduating to an umbrella later (if the project ever needs it) is still
  a mechanical refactor. Boundary's layering already encodes the right
  split points.
- Developers need to remember that filesystem structure is a hint, not a
  contract. The contract lives in the `use Boundary` declarations.
