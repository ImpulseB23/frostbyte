// Drift correction math. Pure functions, no DOM, no timers. Consumed by
// YouTubeAdapter (and future platform adapters). Mirrors the server-side
// `Frostbyte.Sync` projection.

export type LocalMirror = {
  paused: boolean
  positionMs: number
  rate: number
  /** Local wall-clock ms at which the above state is anchored. */
  updatedAtLocalMs: number
}

export type Action = 'play' | 'pause' | 'seek'

export type CorrectionAction =
  | { kind: 'none' }
  | { kind: 'rate'; rate: number }
  | { kind: 'seek'; positionMs: number }

// Tuning constants per docs/sync-algorithm.md §Constants.

export const DRIFT_NUDGE_THRESHOLD_MS = 50
export const DRIFT_SEEK_THRESHOLD_MS = 300
export const RATE_NUDGE_MIN = 0.95
export const RATE_NUDGE_MAX = 1.05
export const RATE_NUDGE_CONVERGENCE_MS = 3_000

export function projectLocal(mirror: LocalMirror, nowLocalMs: number): number {
  if (mirror.paused) return mirror.positionMs
  if (nowLocalMs <= mirror.updatedAtLocalMs) return mirror.positionMs
  const elapsed = nowLocalMs - mirror.updatedAtLocalMs
  return mirror.positionMs + Math.round(elapsed * mirror.rate)
}

export function correctionFor(
  actualMs: number,
  expectedMs: number,
  baseRate: number,
): CorrectionAction {
  // Positive drift = client is ahead of the authoritative timeline.
  const drift = actualMs - expectedMs
  const abs = Math.abs(drift)

  if (abs < DRIFT_NUDGE_THRESHOLD_MS) return { kind: 'none' }

  if (abs >= DRIFT_SEEK_THRESHOLD_MS) {
    return { kind: 'seek', positionMs: expectedMs }
  }

  const bias = -drift / RATE_NUDGE_CONVERGENCE_MS
  const target = baseRate + bias
  const clamped = Math.max(RATE_NUDGE_MIN, Math.min(RATE_NUDGE_MAX, target))
  return { kind: 'rate', rate: clamped }
}

export function applyLocalMirror(
  prev: LocalMirror | null,
  action: Action,
  positionMs: number,
  rate: number,
  updatedAtLocalMs: number,
): LocalMirror {
  switch (action) {
    case 'pause':
      return { paused: true, positionMs, rate, updatedAtLocalMs }

    case 'play':
      return { paused: false, positionMs, rate, updatedAtLocalMs }

    case 'seek':
      // A seek alone doesn't toggle paused; preserve prior state.
      return {
        paused: prev?.paused ?? true,
        positionMs,
        rate,
        updatedAtLocalMs,
      }
  }
}
