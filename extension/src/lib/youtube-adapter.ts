// YouTube player hook.
//
// Owns the `<video>` element, observes DOM mutations to re-attach when
// YouTube swaps the element (ad breaks, page navigation, quality switches),
// and dispatches local playback events via a callback.
//
// When the sync engine applies a remote state change via `applyRemote`, the
// adapter sets a short suppression window so the resulting local events
// (play/pause/seeked fire when we call `currentTime` or `pause()`) don't get
// dispatched back out, which would cause an infinite loop.

import type { Action } from './protocol'

export type LocalActionCallback = (
  action: Action,
  positionMs: number,
  clientTimeMs: number,
) => void

const SUPPRESS_WINDOW_MS = 300

export class YouTubeAdapter {
  private video: HTMLVideoElement | null = null
  private observer: MutationObserver | null = null
  private suppressUntil = 0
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
  }

  stop() {
    this.observer?.disconnect()
    this.observer = null
    this.detach()
  }

  /**
   * Apply a server-authoritative state change. Sets a 300ms suppression
   * window so the cascade of play/pause/seeked events that fire as a side
   * effect don't loop back to the server.
   */
  applyRemote(action: Action, positionMs: number) {
    if (!this.video) return
    this.suppressUntil = Date.now() + SUPPRESS_WINDOW_MS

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
          // The popup can surface this later. For now, swallow.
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
}
