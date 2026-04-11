# Frostbyte

Keep watch parties in sync across Netflix, YouTube, Twitch, and more.

Frostbyte is a browser extension + Elixir sync engine that keeps everyone's
video playback locked together. You still watch through your own account on
the real platform. Frostbyte only synchronizes the play, pause, and seek
events.

Open source. Work in progress.

## Layout

```
branding/   logo, icons, favicons
docs/       architecture, protocol, ADRs
server/     phoenix sync server (elixir 1.19 / otp 28)
```

## Docs

Start at [docs/README.md](docs/README.md). The architecture overview is in
[docs/architecture.md](docs/architecture.md) and the decision records live
in [docs/decisions/](docs/decisions/).

## Status

v1 in progress. Not yet usable.
