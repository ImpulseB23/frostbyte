<script setup lang="ts">
type Status = 'first-class' | 'planned' | 'fallback'

type Platform = {
  name: string
  host: string
  status: Status
  note: string
}

const platforms: Platform[] = [
  { name: 'Netflix', host: 'netflix.com', status: 'first-class', note: 'content script + DRM-aware seek' },
  { name: 'YouTube', host: 'youtube.com', status: 'first-class', note: 'iframe player api' },
  { name: 'Disney+', host: 'disneyplus.com', status: 'planned', note: 'follow-up adapter' },
  { name: 'Prime Video', host: 'primevideo.com', status: 'planned', note: 'follow-up adapter' },
  { name: 'Twitch', host: 'twitch.tv', status: 'planned', note: 'live + vod support' },
  { name: 'HBO Max', host: 'max.com', status: 'planned', note: 'follow-up adapter' },
  { name: 'Hulu', host: 'hulu.com', status: 'planned', note: 'follow-up adapter' },
  { name: 'any &lt;video&gt; tag', host: 'opt-in fallback', status: 'fallback', note: 'generic hook for niche sites' },
]

const statusLabels: Record<Status, string> = {
  'first-class': 'shipped',
  planned: 'planned',
  fallback: 'fallback',
}
</script>

<template>
  <section class="platforms fade-in" id="platforms">
    <div class="shell">
      <header class="head">
        <span class="eyebrow">platforms</span>
        <h2 class="title">first-class adapters, plus a fallback for everything else.</h2>
        <p class="lede">
          the big platforms get hand-written adapters that handle their player quirks. niche sites
          fall back to a generic <code>&lt;video&gt;</code> hook the user opts in to per origin.
        </p>
      </header>

      <ul class="grid">
        <li v-for="p in platforms" :key="p.name" class="card" :data-status="p.status">
          <div class="card__row">
            <span class="card__name" v-html="p.name"></span>
            <span class="card__status">{{ statusLabels[p.status] }}</span>
          </div>
          <div class="card__host">{{ p.host }}</div>
          <div class="card__note">{{ p.note }}</div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.platforms {
  padding: 80px 0;
  border-top: 1px solid var(--border);
}

.head {
  max-width: var(--max-w-prose);
  margin-bottom: 48px;
}

.title {
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 3.5vw, 2.6rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.025em;
  margin: 16px 0 18px;
}

.lede {
  font-size: 1.05rem;
  color: var(--text-soft);
  max-width: 560px;
}

.grid {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

@media (max-width: 980px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 540px) {
  .grid {
    grid-template-columns: 1fr;
  }
}

.card {
  position: relative;
  padding: 18px 18px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--r);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition:
    border-color 0.2s var(--ease),
    background 0.2s var(--ease),
    transform 0.2s var(--ease);
}

.card:hover {
  border-color: var(--border-strong);
  background: var(--bg-card-hover);
  transform: translateY(-1px);
}

.card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card__name {
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-strong);
  letter-spacing: -0.01em;
}

.card__status {
  font-family: var(--font-mono);
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  padding: 3px 7px;
  border-radius: 999px;
  border: 1px solid currentColor;
  color: var(--muted);
}

[data-status='first-class'] .card__status {
  color: var(--frost);
  background: var(--frost-soft);
}

[data-status='planned'] .card__status {
  color: #ffc857;
  background: rgba(255, 200, 87, 0.06);
}

[data-status='fallback'] .card__status {
  color: var(--muted);
}

.card__host {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--muted);
}

.card__note {
  font-size: 0.84rem;
  color: var(--text-soft);
  line-height: 1.4;
  margin-top: 4px;
}
</style>
