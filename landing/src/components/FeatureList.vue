<script setup lang="ts">
type Feature = {
  tag: string
  title: string
  body: string
}

const features: Feature[] = [
  {
    tag: 'sync',
    title: 'frame-accurate playback',
    body: 'an authoritative server clock and a 200ms scheduling buffer keep every viewer firing pause and seek within one frame of each other.',
  },
  {
    tag: 'rooms',
    title: 'role-based control',
    body: 'the room creator decides who can pause and seek. promote a friend, demote a troll. roles change live without rejoining.',
  },
  {
    tag: 'auth',
    title: 'no accounts',
    body: 'rooms are 6 random characters and live in memory. no signups, no profiles, no tracking. the server forgets you the moment you leave.',
  },
  {
    tag: 'compat',
    title: 'per-platform adapters',
    body: 'each major streaming site gets a hand-written adapter. niche sites fall back to a generic video element hook you enable per origin.',
  },
  {
    tag: 'oss',
    title: 'gpl-3.0 from day one',
    body: 'read the code, run the server yourself, fork the protocol. architecture and decision records live in docs/ in the repo.',
  },
  {
    tag: 'ops',
    title: 'cheap to host',
    body: 'one elixir node on a €5 hetzner box can hold tens of thousands of concurrent viewers. no redis, no postgres, no kafka, no kubernetes.',
  },
]
</script>

<template>
  <section class="features fade-in" id="features">
    <div class="shell">
      <header class="head">
        <span class="eyebrow">features</span>
        <h2 class="title">what's in v1.</h2>
      </header>

      <ul class="list">
        <li v-for="f in features" :key="f.tag" class="row">
          <div class="row__tag">{{ f.tag }}</div>
          <div class="row__body">
            <h3>{{ f.title }}</h3>
            <p>{{ f.body }}</p>
          </div>
          <div class="row__arrow" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path
                d="M3 8h10M9 4l4 4-4 4"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.features {
  padding: 80px 0;
  border-top: 1px solid var(--border);
}

.head {
  max-width: var(--max-w-prose);
  margin-bottom: 32px;
}

.title {
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 3.5vw, 2.6rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.025em;
  margin-top: 16px;
}

.list {
  list-style: none;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--border);
}

.row {
  display: grid;
  grid-template-columns: 110px 1fr 32px;
  gap: 24px;
  align-items: baseline;
  padding: 26px 0;
  border-bottom: 1px solid var(--border);
  transition:
    background 0.2s var(--ease),
    padding-left 0.25s var(--ease);
  position: relative;
}

.row::before {
  content: '';
  position: absolute;
  left: -100vw;
  right: -100vw;
  top: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, var(--frost-soft) 50%, transparent);
  opacity: 0;
  transition: opacity 0.3s var(--ease);
  pointer-events: none;
  z-index: -1;
}

.row:hover {
  padding-left: 12px;
}

.row:hover::before {
  opacity: 1;
}

.row:hover .row__arrow {
  color: var(--frost);
  transform: translateX(4px);
}

.row__tag {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--frost);
  padding-top: 4px;
}

.row__body h3 {
  font-family: var(--font-display);
  font-size: 1.18rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--text-strong);
  margin-bottom: 6px;
}

.row__body p {
  font-size: 0.96rem;
  color: var(--text-soft);
  max-width: 640px;
  line-height: 1.55;
}

.row__arrow {
  color: var(--muted-deep);
  display: flex;
  align-items: center;
  align-self: center;
  transition:
    color 0.2s var(--ease),
    transform 0.2s var(--ease);
}

@media (max-width: 640px) {
  .row {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .row__arrow {
    display: none;
  }

  .row:hover {
    padding-left: 8px;
  }
}
</style>
