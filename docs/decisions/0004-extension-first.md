# 0004. Extension-first client with tiered platform adapters

**Status**: accepted, 2026-04-11

## Context

The user flow is "I'm watching something on Netflix, I want my friend to be
synced with me". The client has to sit close enough to the video element to
observe and control playback. The delivery options are:

1. **Website that embeds the streaming service in an iframe.** Cannot work
   for Netflix, Disney+, Prime Video, HBO Max, or most paid services because
   they set `X-Frame-Options: DENY` or a strict `frame-ancestors` CSP. Any
   website-only approach is limited to the handful of services that allow
   iframe embedding (YouTube, Twitch, Vimeo, etc.).
2. **Browser extension with content scripts.** Content scripts run in the
   context of the streaming site's own origin and can reach into the
   `<video>` element directly. This is the only way to touch DRM-protected
   platforms. Every surviving competitor (Teleparty, Scener, Metastream,
   Kast) is an extension for this exact reason.
3. **Standalone app / Electron shell.** Adds install friction, still has to
   solve the same DRM and embedding problems internally, and isn't obviously
   better than a browser extension for anyone who already has a browser.

Inside the extension itself, the question is whether to target streaming
sites individually (per-site adapters) or generically via raw `<video>`
element manipulation. Both have real trade-offs:

- **Per-site only** (Teleparty, Scener): reliable on supported platforms,
  but users hit "unsupported site" walls constantly. Every new platform is
  manual work.
- **Generic only** (ambitious Metastream mode): works on anything with a
  plain `<video>` tag. But it's flaky on the big platforms because:
  - DRM players sometimes block programmatic seeks outside buffered regions.
  - YouTube swaps multiple video elements during adaptive bitrate; generic
    hooks get confused.
  - YouTube re-inserts ads if you seek past them via raw `<video>`.
  - Sites with shadow-DOM players aren't reachable via plain querySelector.
  - Requires broad `<all_urls>` host permissions, which makes Chrome Web
    Store review harder and scares users.

## Decision

**Browser extension as the primary client.** Manifest V3, shared codebase
for Chrome and Firefox via the WebExtensions API.

**Tiered platform support** inside the extension:

1. **Per-site adapters** for the major platforms. Written explicitly,
   first-class, handle edge cases (DRM seek quirks, ad insertion, live vs
   VOD, multiple video elements). v1 targets Netflix and YouTube as the two
   extremes (content-script DRM vs iframe API). Each adapter requests only
   its own host permission (`netflix.com`, `youtube.com`), which keeps the
   install-time permission prompt narrow.
2. **Generic `<video>` fallback** for everything else. Off by default. The
   user opts in per-site; the extension then requests host permission for
   that origin via `permissions.request()` and injects a generic content
   script that hooks `document.querySelector('video')`. This covers Vimeo,
   self-hosted streams, random blog videos, indie sites. Explicit "this is
   experimental" warning in the UI so users know what they're getting.

Mobile is out of scope for v1. iOS Safari web extensions are severely
limited and Android Chrome has no extensions at all.

## Consequences

- First-class support is explicit. Every platform we promise gets an
  adapter with its own quirks handled.
- The long tail still works via the generic fallback. Users on smaller
  sites aren't blocked.
- Host permissions are added incrementally as the user opts in, keeping
  the initial install permission surface small. This matches Chrome Web
  Store expectations and reduces the odds of review rejection.
- Adding a new first-class platform is a self-contained task: write the
  adapter, add the manifest entry, ship.
- Adapter code lives in `extension/src/adapters/<platform>/` with a shared
  interface so the sync engine in the background worker doesn't care which
  platform it's talking to.
- Not all sites work out of the box. Users on niche platforms see either
  the generic fallback or an "unsupported" message directing them to enable
  fallback mode or request an adapter.
