<script setup lang="ts"></script>

<template>
  <section class="community fade-in" id="community">
    <div class="shell">
      <div class="card">
        <div class="card__inner">
          <div class="card__copy">
            <span class="eyebrow">built in the open</span>
            <h2 class="title">help ship v1.</h2>
            <p class="body">
              the sync server is already live. the extension is the next milestone. read the
              architecture, file an issue, or send a PR. all conversation happens in the open on
              github.
            </p>
            <div class="card__actions">
              <a class="btn" href="https://github.com/ImpulseB23/frostbyte">
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
                  />
                </svg>
                ImpulseB23/frostbyte
              </a>
              <a class="btn btn--ghost" href="https://github.com/ImpulseB23/frostbyte/issues/new">
                file an issue
              </a>
            </div>
          </div>
          <pre class="card__snippet"><code>git clone https://github.com/ImpulseB23/frostbyte
cd frostbyte/server
mix deps.get
mix test
mix phx.server</code></pre>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.community {
  padding: 80px 0 96px;
  border-top: 1px solid var(--border);
}

.card {
  position: relative;
  border-radius: var(--r-xl);
  background: var(--bg-card);
  border: 1px solid var(--border);
  overflow: hidden;
}

.card::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 100% 80% at 0% 0%, rgba(85, 219, 255, 0.1), transparent 60%);
  pointer-events: none;
}

.card::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--grad);
}

.card__inner {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 48px;
  padding: 48px 56px;
}

@media (max-width: 880px) {
  .card__inner {
    grid-template-columns: 1fr;
    padding: 36px 32px;
    gap: 28px;
  }
}

.card__copy {
  display: flex;
  flex-direction: column;
}

.title {
  font-family: var(--font-display);
  font-size: clamp(1.6rem, 3vw, 2.2rem);
  font-weight: 600;
  letter-spacing: -0.025em;
  margin: 14px 0 14px;
  color: var(--text-strong);
}

.body {
  font-size: 0.98rem;
  color: var(--text-soft);
  line-height: 1.6;
  margin-bottom: 24px;
  max-width: 460px;
}

.card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px;
  font-family: var(--font-body);
  font-size: 0.9rem;
  font-weight: 500;
  border: 1px solid var(--border-strong);
  border-radius: var(--r);
  background: var(--bg-elevated);
  color: var(--text);
  transition:
    border-color 0.2s var(--ease),
    background 0.2s var(--ease),
    color 0.2s var(--ease);
}

.btn:hover {
  border-color: var(--frost);
  color: var(--frost);
  border-bottom-color: var(--frost);
}

.btn--ghost {
  background: transparent;
  color: var(--muted);
}

.btn--ghost:hover {
  color: var(--text);
  border-color: var(--border-strong);
  border-bottom-color: var(--border-strong);
}

.card__snippet {
  font-family: var(--font-mono);
  font-size: 0.84rem;
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  border-radius: var(--r);
  padding: 22px 24px;
  color: var(--text-soft);
  line-height: 1.7;
  overflow-x: auto;
  align-self: center;
  position: relative;
}

.card__snippet::before {
  content: '~/dev';
  position: absolute;
  top: 8px;
  right: 14px;
  font-size: 0.62rem;
  color: var(--muted-deep);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.card__snippet code {
  background: transparent;
  border: 0;
  padding: 0;
  display: block;
}
</style>
