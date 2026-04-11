# 0007. Landing page as a separate static site

**Status**: accepted, 2026-04-11

## Context

Frostbyte is open source. Eventually we want a landing page at
`frostbyte.tv` that explains the product, links to the extension in the
Chrome and Firefox stores, links to the GitHub repo, and gives a contact
point for bugs and contributions. Potentially later, the same web presence
hosts a standalone web app that embeds YouTube and Twitch with the Frostbyte
sync engine directly in the browser.

The question is **where the landing page lives and how it's served**.

Options considered:

1. **Serve HTML directly from Phoenix.** Add back the asset pipeline,
   Tailwind, esbuild, and a set of HEEx templates.
2. **Phoenix LiveView for the landing page.** Same but with LiveView wiring
   for any interactive bits.
3. **Separate static site generator** (Astro, Eleventy, plain HTML) built
   to static files and hosted on Cloudflare Pages / Netlify / the same
   Hetzner VM behind Caddy.
4. **Separate Next.js / SvelteKit SPA** deployed the same way.

## Decision

**Separate static site** in `landing/` at the repo root. Built with a
static site generator (Astro is the current lean since it ships near-zero
JS by default and has first-class content collections). Output is plain
HTML, CSS, and optional islands of JS.

Served either from Cloudflare Pages (free, global CDN, zero ops) or from
the Hetzner VM via Caddy if we want the whole thing under one roof.

## Rationale

1. **The landing page and the sync server share nothing.** They don't
   share a database, a session store, or runtime state. Coupling them in
   one deployment is pure incidental complexity.
2. **Static sites are the best fit for marketing content**: cacheable
   forever, trivial to preview, no runtime to crash, no release cycles to
   coordinate with the sync server.
3. **Keeping Phoenix lean is a load-bearing decision** (see ADR 0002 and
   0003). Adding Tailwind + esbuild + HEEx templates just for a landing
   page would drag the asset pipeline back into a codebase that
   deliberately doesn't have one.
4. **The future "standalone web app with embedded YouTube/Twitch" is a
   separate product**, even though it shares the sync engine. When we
   build it, we'll decide whether it's another static site (SPA hitting
   the Phoenix WebSocket), LiveView inside Phoenix, or a fresh codebase.
   That decision should not be forced by today's landing page choice.
5. **Cloudflare Pages / Netlify gives us infinite scale and global CDN for
   free.** The landing page is the most-visited surface of the project
   (more than the sync server, per-user) and deserves that CDN.

## Consequences

- Sync server stays focused. No HTML, no assets, no LiveView. `server/`
  mix.exs remains ~6 deps.
- Landing page can be iterated by non-Elixir contributors (designers,
  writers) without touching Phoenix.
- Deploy pipelines are independent. A landing page copy edit doesn't
  restart the sync server.
- Domain setup: `frostbyte.tv` root serves the landing page (via
  Cloudflare Pages or Caddy). The sync server uses a subdomain like
  `sync.frostbyte.tv` or `ws.frostbyte.tv`. DNS and Caddy configured
  accordingly when the landing page ships.
- When the v2 "standalone web app" idea matures, we decide its home
  independently. Candidates: a new directory in this repo (`web-app/`),
  a LiveView section in the Phoenix app, or a separate repo.
