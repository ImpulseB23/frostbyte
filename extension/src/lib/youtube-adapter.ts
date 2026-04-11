// YouTube player hook.
//
// Owns the `<video>` element, observes DOM mutations to re-attach when
// YouTube swaps the element (ad breaks, page navigation, quality switches),
// and dispatches local playback events via a callback.
//
// Maintains a `LocalMirror` of the authoritative session (anchored in local
// wall clock time) and runs a 1s drift correction loop: measures the
// real `video.currentTime` against the projected position and nudges
// `playbackRate` or hard-seeks based on the thresholds in `drift.ts`.
//
// When `applyRemote` is called, sets a 300ms suppression window so the
// cascade of play/pause/seeked events that fire as a side effect don't loop
// back to the server AND don't trigger an immediate drift correction pass.

import type { Action } from './protocol'
import {
  projectLocal,
  correctionFor,
  applyLocalMirror,
  type LocalMirror,
} from './drift'

export type LocalActionCallback = (
  action: Action,
  positionMs: number,
  clientTimeMs: number,
) => void

const SUPPRESS_WINDOW_MS = 300
const DRIFT_CHECK_INTERVAL_MS = 1_000
/** How long a rate nudge stays applied before snapping back to baseline. */
const RATE_NUDGE_HOLD_MS = 2_000

export class YouTubeAdapter {
  private video: HTMLVideoElement | null = null
  private observer: MutationObserver | null = null
  private driftTimer: number | null = null
  private rateResetTimer: number | null = null
  private suppressUntil = 0
  private mirror: LocalMirror | null = null
  private readonly onLocalAction: LocalActionCallback

  constructor(onLocalAction: LocalActionCallback) {
    this.onLocalAction = onLocalAction
  }

  start() {
    this.attach()

    // YouTube swaps the <video> element during navigation, ad breaks, and
    // quality switches. Watch for new elements and re-attach.
    this.observer = new MutationObserver(() => {
      const current = this.findVideo()
      if (current && current !== this.video) this.attach()
    })
    this.observer.observe(document.body, { childList: true, subtree: true })

    this.driftTimer = window.setInterval(
      () => this.checkDrift(),
      DRIFT_CHECK_INTERVAL_MS,
    )
  }

  stop() {
    this.observer?.disconnect()
    this.observer = null
    if (this.driftTimer !== null) {
      window.clearInterval(this.driftTimer)
      this.driftTimer = null
    }
    if (this.rateResetTimer !== null) {
      window.clearTimeout(this.rateResetTimer)
      this.rateResetTimer = null
    }
    this.detach()
  }

  /**
   * Apply a server-authoritative state change. Updates the local mirror,
   * sets the suppression window, and executes the action on the video.
   */
  applyRemote(action: Action, positionMs: number, rate: number = 1.0) {
    if (!this.video) {
      // Still fold the mirror forward so that when the element attaches we
      // have an anchor for drift checks.
      this.mirror = applyLocalMirror(this.mirror, action, positionMs, rate, Date.now())
      return
    }

    this.suppressUntil = Date.now() + SUPPRESS_WINDOW_MS
    this.mirror = applyLocalMirror(this.mirror, action, positionMs, rate, Date.now())

    const targetSeconds = positionMs / 1000

    switch (action) {
      case 'pause':
        if (Math.abs(this.video.currentTime - targetSeconds) > 0.05) {
          this.video.currentTime = targetSeconds
        }
        this.video.pause()
        break

      case 'play':
        if (Math.abs(this.video.currentTime - targetSeconds) > 0.05) {
          this.video.currentTime = targetSeconds
        }
        void this.video.play().catch(() => {
          // Autoplay policies may reject play() until there's a user gesture.
          // The popup can surface this later.
        })
        break

      case 'seek':
        this.video.currentTime = targetSeconds
        break
    }
  }

  get attached(): boolean {
    return this.video !== null
  }

  private findVideo(): HTMLVideoElement | null {
    return (
      document.querySelector<HTMLVideoElement>('video.html5-main-video') ??
      document.querySelector<HTMLVideoElement>('video')
    )
  }

  private attach() {
    const fresh = this.findVideo()
    if (!fresh || fresh === this.video) return

    this.detach()
    this.video = fresh

    fresh.addEventListener('play', this.handlePlay)
    fresh.addEventListener('pause', this.handlePause)
    fresh.addEventListener('seeked', this.handleSeeked)
  }

  private detach() {
    if (!this.video) return
    this.video.removeEventListener('play', this.handlePlay)
    this.video.removeEventListener('pause', this.handlePause)
    this.video.removeEventListener('seeked', this.handleSeeked)
    this.video = null
  }

  private readonly handlePlay = () => this.dispatch('play')
  private readonly handlePause = () => this.dispatch('pause')
  private readonly handleSeeked = () => this.dispatch('seek')

  private dispatch(action: Action) {
    if (Date.now() < this.suppressUntil) return
    if (!this.video) return

    this.onLocalAction(action, Math.round(this.video.currentTime * 1000), Date.now())
  }

  private checkDrift() {
    if (!this.video || !this.mirror) return
    if (Date.now() < this.suppressUntil) return
    // Pause correction: if the authoritative state is paused, a single
    // hard-seek nudge during an apply is enough. Skip ongoing drift checks.
    if (this.mirror.paused) return

    const now = Date.now()
    const expectedMs = projectLocal(this.mirror, now)
    const actualMs = Math.round(this.video.currentTime * 1000)
    const action = correctionFor(actualMs, expectedMs, this.mirror.rate)

    switch (action.kind) {
      case 'none':
        return

      case 'rate':
        this.video.playbackRate = action.rate
        // Snap back to baseline after a short hold so we don't wander.
        if (this.rateResetTimer !== null) window.clearTimeout(this.rateResetTimer)
        this.rateResetTimer = window.setTimeout(() => {
          if (this.video && this.mirror) {
            this.video.playbackRate = this.mirror.rate
          }
          this.rateResetTimer = null
        }, RATE_NUDGE_HOLD_MS)
        return

      case 'seek':
        this.suppressUntil = now + SUPPRESS_WINDOW_MS
        this.video.currentTime = action.positionMs / 1000
        return
    }
  }
}
