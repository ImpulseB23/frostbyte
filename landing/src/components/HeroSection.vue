<script setup lang="ts">
import SyncDemo from './SyncDemo.vue'
</script>

<template>
  <section class="hero">
    <div class="shell hero__shell">
      <div class="hero__copy">
        <span class="eyebrow">v0.1 · sync engine live</span>

        <h1 class="hero__title">
          watch parties<br />
          locked to a single<br />
          <span class="hero__title-grad">server clock<span class="dot">.</span></span>
        </h1>

        <p class="hero__sub">
          a browser extension and an elixir realtime server that keep play, pause, and seek in
          frame-accurate lockstep across friends watching the same content. each viewer streams
          from their own account, the server only moves events.
        </p>

        <div class="cta">
          <a class="btn btn--primary" href="#" aria-disabled="true" tabindex="-1">
            <span>install extension</span>
            <span class="btn__chip">soon</span>
          </a>
          <a class="btn btn--ghost" href="https://github.com/ImpulseB23/frostbyte">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
              />
            </svg>
            view source
          </a>
        </div>

        <ul class="meta">
          <li>
            <span class="meta__num">200<small>ms</small></span>
            <span class="meta__label">scheduled lead</span>
          </li>
          <li>
            <span class="meta__num">36<small>^6</small></span>
            <span class="meta__label">room codes</span>
          </li>
          <li>
            <span class="meta__num">0</span>
            <span class="meta__label">accounts required</span>
          </li>
        </ul>
      </div>

      <SyncDemo class="hero__demo fade-in" />
    </div>
  </section>
</template>

<style scoped>
.hero {
  padding: 56px 0 80px;
  position: relative;
}

.hero__shell {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 56px;
  align-items: center;
}

@media (max-width: 980px) {
  .hero__shell {
    grid-template-columns: 1fr;
    gap: 48px;
  }
}

.hero__copy {
  max-width: 580px;
}

.hero__title {
  font-family: var(--font-display);
  font-size: clamp(2.4rem, 5.2vw, 4rem);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -0.035em;
  margin: 22px 0 26px;
  font-variation-settings:
    'opsz' 96,
    'wght' 700;
}

.hero__title-grad {
  position: relative;
  display: inline-block;
  background: linear-gradient(110deg, #2c568b 0%, #55dbff 50%, #2c568b 100%);
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: shimmer 7s linear infinite;
}

.dot {
  color: var(--frost);
  -webkit-text-fill-color: var(--frost);
}

@keyframes shimmer {
  0% {
    background-position: 220% 0;
  }
  100% {
    background-position: -220% 0;
  }
}

.hero__sub {
  font-size: 1.1rem;
  color: var(--text-soft);
  max-width: 540px;
  margin-bottom: 30px;
  line-height: 1.55;
}

.cta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 40px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 13px 22px;
  font-family: var(--font-body);
  font-size: 0.95rem;
  font-weight: 500;
  border: 1px solid var(--border);
  border-radius: var(--r);
  background: transparent;
  color: var(--text);
  cursor: pointer;
  transition:
    border-color 0.2s var(--ease),
    background 0.2s var(--ease),
    transform 0.2s var(--ease),
    box-shadow 0.2s var(--ease);
}

.btn:hover {
  border-color: var(--border-strong);
  border-bottom-color: var(--border-strong);
  transform: translateY(-1px);
}

.btn--primary {
  background: var(--grad);
  border-color: transparent;
  color: #06090f;
  font-weight: 600;
  box-shadow:
    0 4px 24px rgba(85, 219, 255, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.btn--primary:hover {
  border-color: transparent;
  box-shadow:
    0 8px 32px rgba(85, 219, 255, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.25);
  filter: brightness(1.06);
}

.btn--ghost:hover {
  background: var(--bg-card);
}

.btn__chip {
  font-family: var(--font-mono);
  font-size: 0.6rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  padding: 3px 7px;
  border-radius: 4px;
  background: rgba(6, 9, 15, 0.28);
}

.btn[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.92;
}

.btn[aria-disabled='true']:hover {
  transform: none;
  filter: none;
}

.meta {
  list-style: none;
  display: flex;
  gap: 36px;
  padding-top: 30px;
  border-top: 1px solid var(--border);
}

.meta li {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta__num {
  font-family: var(--font-mono);
  font-size: 1.5rem;
  font-weight: 500;
  color: var(--text-strong);
  font-variant-numeric: tabular-nums;
}

.meta__num small {
  font-size: 0.6em;
  color: var(--muted);
  font-weight: 400;
}

.meta__label {
  font-family: var(--font-mono);
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--muted);
}

@media (max-width: 540px) {
  .meta {
    gap: 24px;
  }

  .meta__num {
    font-size: 1.25rem;
  }
}
</style>
