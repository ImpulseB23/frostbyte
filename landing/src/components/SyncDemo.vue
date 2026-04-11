<script setup lang="ts">
import { computed } from 'vue'
import { useSyncSimulation } from '../composables/useSyncSimulation'

const { sessionMs, paused, viewers, leadMs, timelineLengthMs } = useSyncSimulation()

const formatted = computed(() => {
  const total = Math.floor(sessionMs.value)
  const min = Math.floor(total / 60_000)
  const sec = Math.floor((total % 60_000) / 1_000)
  const ms = total % 1_000
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
})

const progress = computed(() => (sessionMs.value / timelineLengthMs) * 100)
</script>

<template>
  <figure class="demo" :data-paused="paused">
    <header class="demo__head">
      <div class="head__left">
        <span class="head__label">session clock</span>
        <span class="head__time">{{ formatted }}</span>
      </div>
      <div class="head__center" :class="{ 'head__center--paused': paused }">
        <span class="head__indicator"></span>
        {{ paused ? 'paused' : 'playing' }}
      </div>
      <div class="head__right">
        <span class="head__label">lead</span>
        <span class="head__num">{{ leadMs }}ms</span>
      </div>
    </header>

    <div class="demo__body">
      <div v-for="v in viewers" :key="v.id" class="viewer">
        <div class="viewer__chrome">
          <span class="viewer__dot" :style="{ background: v.accent }"></span>
          <span class="viewer__name">{{ v.label.toLowerCase() }}.com</span>
          <span class="viewer__lock" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="11" height="11">
              <path
                d="M4.5 6.5V5a3.5 3.5 0 1 1 7 0v1.5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
              />
              <rect
                x="3"
                y="6.5"
                width="10"
                height="7.5"
                rx="1.4"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
              />
            </svg>
          </span>
        </div>
        <div class="viewer__screen">
          <div class="viewer__playhead" :style="{ left: progress + '%' }"></div>
          <div class="viewer__bar" :style="{ width: progress + '%' }"></div>
          <div class="viewer__icon" :class="{ 'viewer__icon--paused': paused }">
            <svg v-if="paused" viewBox="0 0 24 24" width="22" height="22">
              <rect x="6" y="5" width="4" height="14" fill="currentColor" />
              <rect x="14" y="5" width="4" height="14" fill="currentColor" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="22" height="22">
              <path d="M8 5v14l11-7z" fill="currentColor" />
            </svg>
          </div>
        </div>
        <div class="viewer__telemetry">
          <span>offset</span>
          <code>{{ v.offsetMs >= 0 ? '+' : '' }}{{ v.offsetMs }}ms</code>
          <span class="sep">·</span>
          <span>drift</span>
          <code :class="{ 'is-warn': Math.abs(v.drift) > 8 }">
            {{ v.drift >= 0 ? '+' : '' }}{{ v.drift }}ms
          </code>
        </div>
      </div>
    </div>

    <footer class="demo__foot">
      <span>simulation · drives every viewer from one server clock</span>
      <span class="foot__pill">live</span>
    </footer>
  </figure>
</template>

<style scoped>
.demo {
  position: relative;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  overflow: hidden;
  box-shadow: var(--shadow-card);
  margin: 0;
}

.demo::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 60% 80% at 50% 0%, rgba(85, 219, 255, 0.07), transparent 70%);
  pointer-events: none;
}

.demo__head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 16px 22px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.015), transparent);
  position: relative;
}

.head__left,
.head__right {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.head__right {
  justify-content: flex-end;
}

.head__label {
  font-family: var(--font-mono);
  font-size: 0.62rem;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: var(--muted);
}

.head__time,
.head__num {
  font-family: var(--font-mono);
  font-size: 0.95rem;
  font-weight: 500;
  color: var(--text-strong);
  font-variant-numeric: tabular-nums;
}

.head__center {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  padding: 6px 14px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: var(--bg-chip);
  color: var(--frost);
  transition:
    color 0.2s var(--ease),
    border-color 0.2s var(--ease);
}

.head__center--paused {
  color: #ffc857;
  border-color: rgba(255, 200, 87, 0.35);
}

.head__indicator {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 8px currentColor;
  animation: blink 1.5s var(--ease-out) infinite;
}

.head__center--paused .head__indicator {
  animation: none;
}

.demo__body {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 1px;
  background: var(--border);
  position: relative;
}

@media (max-width: 720px) {
  .demo__body {
    grid-template-columns: 1fr;
  }
}

.viewer {
  background: var(--bg-card);
  display: flex;
  flex-direction: column;
}

.viewer__chrome {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elevated);
}

.viewer__dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  box-shadow: 0 0 8px currentColor;
}

.viewer__name {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--text-soft);
  flex: 1;
  letter-spacing: -0.01em;
}

.viewer__lock {
  color: var(--muted-deep);
  display: inline-flex;
}

.viewer__screen {
  position: relative;
  aspect-ratio: 16 / 9;
  background: radial-gradient(ellipse at center, #0d1420 0%, #06090f 80%);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.viewer__bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  background: var(--grad);
  transition: width 0.06s linear;
  box-shadow: 0 0 8px var(--frost);
}

.viewer__playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(85, 219, 255, 0.35);
  pointer-events: none;
  transition: left 0.06s linear;
}

.viewer__icon {
  color: var(--text-soft);
  opacity: 0.7;
  transition:
    opacity 0.2s var(--ease),
    transform 0.2s var(--ease);
}

.viewer__icon--paused {
  color: #ffc857;
  opacity: 1;
}

.viewer__telemetry {
  padding: 11px 16px 13px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--muted);
  border-top: 1px solid var(--border);
}

.viewer__telemetry code {
  background: transparent;
  border: 0;
  padding: 0;
  color: var(--text-soft);
  font-variant-numeric: tabular-nums;
}

.viewer__telemetry code.is-warn {
  color: #ffc857;
}

.viewer__telemetry .sep {
  color: var(--muted-deep);
}

.demo__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 22px;
  border-top: 1px solid var(--border);
  background: var(--bg-sunken);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.foot__pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border: 1px solid rgba(85, 219, 255, 0.3);
  border-radius: 999px;
  color: var(--frost);
  font-size: 0.62rem;
}

.foot__pill::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 6px currentColor;
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>
