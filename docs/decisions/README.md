# Architecture Decision Records

Short, dated records of the significant choices that shape Frostbyte.
Format is loosely [Michael Nygard's ADR template](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions):
Status, Context, Decision, Consequences.

New ADRs get the next number and a status of `proposed`, `accepted`,
`deprecated`, or `superseded by NNNN`. Past decisions are not edited after
acceptance - if the answer changes, write a new ADR that supersedes it.

## Index

- [0001 - Monorepo](0001-monorepo.md)
- [0002 - Single Phoenix app with Boundary](0002-single-phoenix-app-with-boundary.md)
- [0003 - Elixir + Phoenix for the sync server](0003-elixir-phoenix-stack.md)
- [0004 - Extension-first client with tiered platform adapters](0004-extension-first.md)
- [0005 - Hetzner single VM for v1 hosting](0005-hetzner-single-vm.md)
- [0006 - mix release + systemd instead of containers](0006-mix-release-not-containers.md)
- [0007 - Landing page as a separate static site](0007-landing-page-separate-static-site.md)
