<script setup lang="ts">
type StackItem = {
  layer: string
  name: string
  detail: string
  body: string
}

const stack: StackItem[] = [
  {
    layer: 'realtime',
    name: 'Elixir',
    detail: 'Phoenix Channels · Bandit',
    body: 'rooms as supervised genservers, clock projection in pure functions, zero downtime per-room crash isolation.',
  },
  {
    layer: 'client',
    name: 'TypeScript',
    detail: 'WebExtensions · Manifest V3',
    body: 'one codebase for chrome and firefox. content scripts per platform, background service worker holds the websocket.',
  },
  {
    layer: 'edge',
    name: 'Caddy',
    detail: 'TLS · HTTP/3 · reverse proxy',
    body: 'automatic let\'s encrypt, modern ciphers, transparent reverse proxy in front of phoenix on a single hetzner box.',
  },
]
</script>

<template>
  <section class="stack fade-in" id="stack">
    <div class="shell">
      <header class="head">
        <span class="eyebrow">stack</span>
        <h2 class="title">three layers. that's it.</h2>
      </header>

      <div class="table">
        <div v-for="item in stack" :key="item.layer" class="entry">
          <div class="entry__layer">
            <span class="entry__index">{{ item.layer }}</span>
          </div>
          <div class="entry__main">
            <div class="entry__head">
              <span class="entry__name">{{ item.name }}</span>
              <span class="entry__detail">{{ item.detail }}</span>
            </div>
            <p class="entry__body">{{ item.body }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stack {
  padding: 80px 0;
  border-top: 1px solid var(--border);
}

.head {
  max-width: var(--max-w-prose);
  margin-bottom: 40px;
}

.title {
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 3.5vw, 2.6rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.025em;
  margin-top: 16px;
}

.table {
  display: flex;
  flex-direction: column;
  gap: 1px;
  background: var(--border);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  overflow: hidden;
}

.entry {
  display: grid;
  grid-template-columns: 160px 1fr;
  gap: 24px;
  padding: 24px 28px;
  background: var(--bg-card);
  align-items: center;
  transition: background 0.25s var(--ease);
}

.entry:hover {
  background: var(--bg-card-hover);
}

.entry__layer {
  display: flex;
  align-items: center;
}

.entry__index {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: var(--frost);
  padding: 5px 10px;
  border: 1px solid rgba(85, 219, 255, 0.25);
  border-radius: 4px;
  background: var(--frost-soft);
}

.entry__head {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.entry__name {
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--text-strong);
}

.entry__detail {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--muted);
}

.entry__body {
  font-size: 0.94rem;
  color: var(--text-soft);
  line-height: 1.55;
}

@media (max-width: 720px) {
  .entry {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 22px 22px;
  }

  .entry__layer {
    align-self: flex-start;
  }
}
</style>
