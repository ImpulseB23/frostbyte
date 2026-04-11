import { ref, onMounted, onBeforeUnmount } from 'vue'

export type Viewer = {
  id: string
  label: string
  accent: string
  /** simulated client clock offset relative to the server, in ms */
  offsetMs: number
  /** simulated current measured drift from the projected position, in ms */
  drift: number
}

const TICK_PAUSE_EVERY_MS = 9_000
const TICK_PAUSE_DURATION_MS = 1_400
const DRIFT_SAMPLE_INTERVAL_MS = 700
const TIMELINE_LENGTH_MS = 60_000 // virtual 60s timeline that loops

/**
 * Drives the live sync demo in the hero.
 *
 * Maintains a single authoritative session clock that ticks via
 * requestAnimationFrame, simulates per-viewer clock offsets and drift, and
 * pauses every 9 seconds to demonstrate that all viewers stop simultaneously.
 *
 * Pure simulation — no real network IO. Replaceable later with a real
 * connection to the sync server.
 */
export function useSyncSimulation() {
  const sessionMs = ref(0)
  const paused = ref(false)
  const rate = ref(1.0)
  const leadMs = 200
  const viewers = ref<Viewer[]>([
    { id: 'a', label: 'Netflix', accent: '#e50914', offsetMs: 4, drift: 0 },
    { id: 'b', label: 'YouTube', accent: '#ff0033', offsetMs: -7, drift: 0 },
    { id: 'c', label: 'Twitch', accent: '#a970ff', offsetMs: 2, drift: 0 },
  ])

  let raf = 0
  let last = 0
  let lastDriftSample = 0
  let nextPauseAt = TICK_PAUSE_EVERY_MS
  let pauseEndsAt = 0
  let mounted = false

  function frame(now: number) {
    if (!mounted) return
    if (last === 0) last = now
    const dt = now - last
    last = now

    if (paused.value) {
      if (now >= pauseEndsAt) {
        paused.value = false
        nextPauseAt = sessionMs.value + TICK_PAUSE_EVERY_MS
      }
    } else {
      sessionMs.value = (sessionMs.value + dt * rate.value) % TIMELINE_LENGTH_MS

      if (sessionMs.value >= nextPauseAt && nextPauseAt < TIMELINE_LENGTH_MS) {
        paused.value = true
        pauseEndsAt = now + TICK_PAUSE_DURATION_MS
      }
    }

    if (now - lastDriftSample > DRIFT_SAMPLE_INTERVAL_MS) {
      lastDriftSample = now
      viewers.value = viewers.value.map((v) => ({
        ...v,
        drift: Math.round((Math.random() - 0.5) * 24),
      }))
    }

    raf = requestAnimationFrame(frame)
  }

  onMounted(() => {
    mounted = true
    raf = requestAnimationFrame(frame)
  })

  onBeforeUnmount(() => {
    mounted = false
    cancelAnimationFrame(raf)
  })

  return {
    sessionMs,
    paused,
    rate,
    leadMs,
    viewers,
    timelineLengthMs: TIMELINE_LENGTH_MS,
  }
}
