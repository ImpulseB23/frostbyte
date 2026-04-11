# <picture><source srcset="branding/logo/svg/Frostbyte_Logo_White.svg" media="(prefers-color-scheme: dark)" /><img src="branding/logo/svg/Frostbyte_Logo_Black.svg" alt="frostbyte" width="20" /></picture> frostbyte

watch parties in lockstep, across every streaming platform you already pay for

[![website](https://img.shields.io/badge/website-frostbyte.tv-55dbff?style=for-the-badge&logo=googlechrome&logoColor=white)](https://frostbyte.tv)
[![download](https://img.shields.io/badge/download-soon-2c568b?style=for-the-badge&logo=googlechrome&logoColor=white)](#)
[![contribute](https://img.shields.io/badge/contribute-open%20guide-238636?style=for-the-badge&logo=git&logoColor=white)](CONTRIBUTING.md)
[![docs](https://img.shields.io/badge/docs-architecture%20notes-1f6feb?style=for-the-badge&logo=readthedocs&logoColor=white)](docs/)

---

frostbyte syncs play, pause, and seek across everyone in a watch party so you never see the goal a second before your friend does. each viewer streams the content from their own account on the real platform. nothing gets re-broadcast, nothing touches the video itself.

- **frame-accurate sync** for VOD on Netflix, YouTube, Disney+, Prime Video, Twitch, and more
- **room-based control** with role permissions so the right person holds the remote
- **no accounts needed** for v1, just share a 6-character room code
- **lightweight** browser extension for Chrome and Firefox, single Elixir server behind it
- **open source**, runs as a sync layer over the platforms you already use

## stack

<table>
  <tbody>
    <tr>
      <td><strong>Elixir</strong> (Phoenix Channels)</td>
      <td>realtime sync server, room GenServers, clock projection</td>
    </tr>
    <tr>
      <td><strong>TypeScript</strong> (WebExtensions)</td>
      <td>Chrome and Firefox extension, per-platform adapters</td>
    </tr>
    <tr>
      <td><strong>Caddy</strong></td>
      <td>TLS termination and reverse proxy in front of Phoenix</td>
    </tr>
  </tbody>
</table>

## development

prerequisites: Elixir 1.19, Erlang/OTP 28, asdf or Mix

```bash
cd server
mix deps.get
mix test
mix phx.server
```

extension scaffolding lives in `extension/` (coming soon).

## docs

see [`docs/`](docs/) for architecture, the wire protocol spec, the sync algorithm design, and decision records.

## status

v1 in progress. server is live at https://frostbyte.tv but the extension is not yet shipped. follow along, file issues, send PRs.

## license

[GPL-3.0](LICENSE)
