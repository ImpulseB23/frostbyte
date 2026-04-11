import { describe, test, expect } from 'bun:test'

import {
  projectLocal,
  correctionFor,
  applyLocalMirror,
  DRIFT_NUDGE_THRESHOLD_MS,
  DRIFT_SEEK_THRESHOLD_MS,
  RATE_NUDGE_MIN,
  RATE_NUDGE_MAX,
  type LocalMirror,
} from './drift'

const mirror = (overrides: Partial<LocalMirror> = {}): LocalMirror => ({
  paused: false,
  positionMs: 0,
  rate: 1.0,
  updatedAtLocalMs: 0,
  ...overrides,
})

describe('projectLocal', () => {
  test('paused session returns stored position regardless of now', () => {
    const m = mirror({ paused: true, positionMs: 5_000, updatedAtLocalMs: 1_000 })
    expect(projectLocal(m, 1_000)).toBe(5_000)
    expect(projectLocal(m, 999_999)).toBe(5_000)
  })

  test('playing at rate 1 advances by elapsed ms', () => {
    const m = mirror({ positionMs: 0, updatedAtLocalMs: 1_000 })
    expect(projectLocal(m, 1_000)).toBe(0)
    expect(projectLocal(m, 1_500)).toBe(500)
    expect(projectLocal(m, 11_000)).toBe(10_000)
  })

  test('playing at rate 1.5 advances faster', () => {
    const m = mirror({ rate: 1.5, updatedAtLocalMs: 0 })
    expect(projectLocal(m, 1_000)).toBe(1_500)
    expect(projectLocal(m, 2_000)).toBe(3_000)
  })

  test('playing at rate 0.5 advances slower', () => {
    const m = mirror({ positionMs: 1_000, rate: 0.5, updatedAtLocalMs: 0 })
    expect(projectLocal(m, 2_000)).toBe(2_000)
  })

  test('clock skew (now < updated) returns stored position', () => {
    const m = mirror({ positionMs: 5_000, updatedAtLocalMs: 10_000 })
    expect(projectLocal(m, 9_000)).toBe(5_000)
  })
})

describe('correctionFor', () => {
  test('drift below nudge threshold returns none', () => {
    expect(correctionFor(1_000, 1_000, 1.0)).toEqual({ kind: 'none' })
    expect(correctionFor(1_049, 1_000, 1.0)).toEqual({ kind: 'none' })
    expect(correctionFor(951, 1_000, 1.0)).toEqual({ kind: 'none' })
  })

  test('drift at seek threshold returns seek with expected position', () => {
    const result = correctionFor(1_000, 1_300, 1.0)
    expect(result).toEqual({ kind: 'seek', positionMs: 1_300 })

    const result2 = correctionFor(2_000, 1_500, 1.0)
    expect(result2).toEqual({ kind: 'seek', positionMs: 1_500 })
  })

  test('drift between thresholds returns a rate nudge clamped to [0.95, 1.05]', () => {
    // Client is 150ms AHEAD → slow down
    const slow = correctionFor(1_150, 1_000, 1.0)
    expect(slow.kind).toBe('rate')
    if (slow.kind === 'rate') {
      expect(slow.rate).toBeLessThan(1.0)
      expect(slow.rate).toBeGreaterThanOrEqual(RATE_NUDGE_MIN)
    }

    // Client is 150ms BEHIND → speed up
    const fast = correctionFor(850, 1_000, 1.0)
    expect(fast.kind).toBe('rate')
    if (fast.kind === 'rate') {
      expect(fast.rate).toBeGreaterThan(1.0)
      expect(fast.rate).toBeLessThanOrEqual(RATE_NUDGE_MAX)
    }
  })

  test('rate nudge is clamped at the max/min boundaries', () => {
    // A large drift that WOULD push past 1.05 is clamped.
    const huge = correctionFor(700, 1_000, 1.0) // 300ms drift → hits seek threshold
    expect(huge.kind).toBe('seek')

    // Just under the seek threshold with high rate should still clamp.
    const nearMax = correctionFor(701, 1_000, 1.0) // 299ms behind
    if (nearMax.kind === 'rate') {
      expect(nearMax.rate).toBeLessThanOrEqual(RATE_NUDGE_MAX)
      expect(nearMax.rate).toBeGreaterThanOrEqual(RATE_NUDGE_MIN)
    }
  })

  test('drift threshold constants', () => {
    expect(DRIFT_NUDGE_THRESHOLD_MS).toBe(50)
    expect(DRIFT_SEEK_THRESHOLD_MS).toBe(300)
  })
})

describe('applyLocalMirror', () => {
  test('pause creates a paused mirror at the given position', () => {
    const out = applyLocalMirror(null, 'pause', 5_000, 1.0, 10_000)
    expect(out).toEqual({
      paused: true,
      positionMs: 5_000,
      rate: 1.0,
      updatedAtLocalMs: 10_000,
    })
  })

  test('play creates an unpaused mirror', () => {
    const out = applyLocalMirror(null, 'play', 3_000, 1.0, 10_000)
    expect(out.paused).toBe(false)
    expect(out.positionMs).toBe(3_000)
  })

  test('seek preserves previous paused state', () => {
    const paused = applyLocalMirror(null, 'pause', 0, 1.0, 0)
    const afterSeek = applyLocalMirror(paused, 'seek', 8_000, 1.0, 20_000)
    expect(afterSeek.paused).toBe(true)
    expect(afterSeek.positionMs).toBe(8_000)
    expect(afterSeek.updatedAtLocalMs).toBe(20_000)

    const playing = applyLocalMirror(null, 'play', 0, 1.0, 0)
    const afterSeek2 = applyLocalMirror(playing, 'seek', 8_000, 1.0, 20_000)
    expect(afterSeek2.paused).toBe(false)
  })

  test('seek with null prev defaults to paused', () => {
    const out = applyLocalMirror(null, 'seek', 5_000, 1.0, 10_000)
    expect(out.paused).toBe(true)
  })
})
