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

// Short window after an applyRemote call during which the cascade of
// self-fired play/pause/seeked events must be dropped to prevent a sync loop.
const SUPPRESS_WINDOW_MS = 300

const DRIFT_CHECK_INTERVAL_MS = 1_000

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

    // Scope the observer to the player container when present. YouTube
    // mutates document.body constantly (comments, chat, recommendations) —
    // watching body would fire the callback dozens of times per second.
    const target =
      document.querySelector('#movie_player') ??
      document.querySelector('ytd-watch-flexy') ??
      document.body

    this.observer = new MutationObserver(() => {
      if (this.video?.isConnected) return
      this.attach()
    })
    this.observer.observe(target, { childList: true, subtree: true })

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

  applyRemote(action: Action, positionMs: number, rate: number) {
    const now = Date.now()
    this.mirror = applyLocalMirror(this.mirror, action, positionMs, rate, now)

    if (!this.video) return

    this.suppressUntil = now + SUPPRESS_WINDOW_MS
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
        // Autoplay policies may reject play() without a user gesture; swallow.
        void this.video.play().catch(() => {})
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
    if (!this.video) return
    const now = Date.now()
    if (now < this.suppressUntil) return

    this.onLocalAction(action, Math.round(this.video.currentTime * 1000), now)
  }

  private checkDrift() {
    if (!this.video || !this.mirror) return
    if (this.mirror.paused) return

    const now = Date.now()
    if (now < this.suppressUntil) return

    const expectedMs = projectLocal(this.mirror, now)
    const actualMs = Math.round(this.video.currentTime * 1000)
    const action = correctionFor(actualMs, expectedMs, this.mirror.rate)

    switch (action.kind) {
      case 'none':
        return

      case 'rate':
        this.video.playbackRate = action.rate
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
