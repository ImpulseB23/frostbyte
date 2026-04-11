<script setup lang="ts">
type Step = {
  num: string
  title: string
  body: string
  detail: string
}

const steps: Step[] = [
  {
    num: '01',
    title: 'controller acts',
    body: 'someone with the controller role pauses, plays, or seeks. the extension captures the moment with the local wall clock.',
    detail: 'video.pause() · t = 1744329650.000',
  },
  {
    num: '02',
    title: 'server reschedules',
    body: 'phoenix reconstructs the intended server time from the controller\'s measured offset, then broadcasts a new state with execute_at = now + 200ms.',
    detail: 'broadcast { action, position_ms, execute_at_server_ms }',
  },
  {
    num: '03',
    title: 'every viewer fires',
    body: 'each client converts execute_at to its own local clock and schedules a setTimeout. all viewers fire the action within one video frame.',
    detail: 'setTimeout(apply, execute_at - Date.now())',
  },
]
</script>

<template>
  <section class="mechanics fade-in" id="mechanics">
    <div class="shell">
      <header class="head">
        <span class="eyebrow">how it works</span>
        <h2 class="title">three steps. one server clock.</h2>
        <p class="lede">
          the algorithm is small enough to read in a single sitting. an authoritative session clock
          on the server, NTP-style offset estimation per client, and a fixed 200ms scheduling
          buffer that exceeds typical websocket latency. drift correction nudges via playbackRate
          between events. that's it.
        </p>
      </header>

      <ol class="steps">
        <li v-for="s in steps" :key="s.num" class="step">
          <div class="step__num">{{ s.num }}</div>
          <div class="step__body">
            <h3>{{ s.title }}</h3>
            <p>{{ s.body }}</p>
            <code class="step__detail">{{ s.detail }}</code>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.mechanics {
  padding: 96px 0 64px;
  position: relative;
  border-top: 1px solid var(--border);
}

.head {
  max-width: var(--max-w-prose);
  margin-bottom: 56px;
}

.title {
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 3.5vw, 2.6rem);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.025em;
  margin: 16px 0 18px;
  font-variation-settings:
    'opsz' 96,
    'wght' 600;
}

.lede {
  font-size: 1.05rem;
  color: var(--text-soft);
  line-height: 1.6;
  max-width: 620px;
}

.steps {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
  counter-reset: step;
}

@media (max-width: 880px) {
  .steps {
    grid-template-columns: 1fr;
  }
}

.step {
  position: relative;
  padding: 28px 26px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  display: flex;
  flex-direction: column;
  gap: 16px;
  transition:
    border-color 0.25s var(--ease),
    background 0.25s var(--ease),
    transform 0.25s var(--ease);
  overflow: hidden;
}

.step::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--frost) 50%, transparent);
  opacity: 0;
  transition: opacity 0.3s var(--ease);
}

.step:hover {
  border-color: var(--border-strong);
  background: var(--bg-card-hover);
  transform: translateY(-2px);
}

.step:hover::before {
  opacity: 1;
}

.step__num {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--frost);
  letter-spacing: 0.1em;
  padding: 5px 9px;
  border: 1px solid rgba(85, 219, 255, 0.25);
  border-radius: 4px;
  align-self: flex-start;
  background: var(--frost-soft);
}

.step__body h3 {
  font-family: var(--font-display);
  font-size: 1.1rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  margin-bottom: 8px;
  color: var(--text-strong);
}

.step__body p {
  font-size: 0.95rem;
  color: var(--text-soft);
  line-height: 1.55;
  margin-bottom: 14px;
}

.step__detail {
  display: block;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--frost);
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  padding: 8px 11px;
  border-radius: var(--r-sm);
  word-break: break-all;
}
</style>
