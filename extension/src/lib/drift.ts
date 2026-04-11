// Drift correction math for the client side of the sync loop.
//
// Pure functions, no DOM, no timers. The YouTube adapter consumes these to
// decide whether to do nothing, nudge `playbackRate`, or hard-seek the video
// element. The math matches the server-side `Frostbyte.Sync` projection in
// `server/lib/frostbyte/sync.ex`.
//
// See docs/sync-algorithm.md for the rationale and the constants tuning
// rationale.

/**
 * A local snapshot of the room's authoritative session, anchored in the
 * CLIENT's wall clock (not the server's). The background worker's
 * `apply_state` command already translates `execute_at_server_ms` to local
 * time, so the content script can maintain this mirror without knowing the
 * clock offset.
 */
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

// ---- tuning constants (see docs/sync-algorithm.md §Constants) ----

/** Below this drift magnitude the client does nothing. */
export const DRIFT_NUDGE_THRESHOLD_MS = 50

/** Above this drift magnitude the client hard-seeks instead of nudging. */
export const DRIFT_SEEK_THRESHOLD_MS = 300

/** Minimum allowed temporary playbackRate during a nudge. */
export const RATE_NUDGE_MIN = 0.95

/** Maximum allowed temporary playbackRate during a nudge. */
export const RATE_NUDGE_MAX = 1.05

/** Over what window (ms) a rate nudge is intended to close the gap. */
export const RATE_NUDGE_CONVERGENCE_MS = 3_000

// ---- pure functions ----

/**
 * Project the expected playhead position forward to a given local time.
 *
 * Paused sessions return the stored position unchanged. Playing sessions
 * advance position by elapsed-since-anchor times rate. Clock skew (now
 * earlier than the anchor) falls back to the stored position.
 */
export function projectLocal(mirror: LocalMirror, nowLocalMs: number): number {
  if (mirror.paused) return mirror.positionMs
  if (nowLocalMs <= mirror.updatedAtLocalMs) return mirror.positionMs
  const elapsed = nowLocalMs - mirror.updatedAtLocalMs
  return mirror.positionMs + Math.round(elapsed * mirror.rate)
}

/**
 * Decide what action the adapter should take given a measured drift.
 *
 * `actualMs` is the video element's real `currentTime` in ms.
 * `expectedMs` is the projected authoritative position from `projectLocal`.
 * `baseRate` is the session's intended playback rate (usually 1.0).
 */
export function correctionFor(
  actualMs: number,
  expectedMs: number,
  baseRate: number,
): CorrectionAction {
  // Positive drift = client is AHEAD of authoritative. Negative = behind.
  const drift = actualMs - expectedMs
  const abs = Math.abs(drift)

  if (abs < DRIFT_NUDGE_THRESHOLD_MS) return { kind: 'none' }

  if (abs >= DRIFT_SEEK_THRESHOLD_MS) {
    return { kind: 'seek', positionMs: expectedMs }
  }

  // Between nudge and seek thresholds: bias playbackRate toward convergence.
  // If behind (drift < 0), speed up. If ahead (drift > 0), slow down.
  const bias = -drift / RATE_NUDGE_CONVERGENCE_MS
  const target = baseRate + bias
  const clamped = Math.max(RATE_NUDGE_MIN, Math.min(RATE_NUDGE_MAX, target))
  return { kind: 'rate', rate: clamped }
}

/**
 * Fold an authoritative state change (from a server broadcast that the
 * background worker has already translated to local time) into a mirror.
 *
 * Returns a NEW mirror. Does not mutate the input.
 */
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
      // A seek alone doesn't toggle paused. Preserve the previous state.
      return {
        paused: prev?.paused ?? true,
        positionMs,
        rate,
        updatedAtLocalMs,
      }
  }
}
