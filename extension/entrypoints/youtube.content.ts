import { defineContentScript } from 'wxt/utils/define-content-script'

// YouTube adapter stub.
//
// v1 scaffold: locate the main <video> element, log ready state, and
// expose a minimal hook interface for the background worker to drive via
// chrome.runtime.sendMessage. Actual play/pause/seek wiring comes next.

export default defineContentScript({
  matches: ['*://*.youtube.com/watch*'],
  runAt: 'document_idle',

  main() {
    console.info('[frostbyte] youtube content script loaded')

    let video: HTMLVideoElement | null = null

    function findVideo(): HTMLVideoElement | null {
      const el = document.querySelector<HTMLVideoElement>('video.html5-main-video')
      return el ?? document.querySelector<HTMLVideoElement>('video')
    }

    function attach() {
      video = findVideo()
      if (!video) return

      console.info('[frostbyte] hooked youtube video element', {
        duration: video.duration,
        currentTime: video.currentTime,
      })

      video.addEventListener('play', () => onLocalAction('play'))
      video.addEventListener('pause', () => onLocalAction('pause'))
      video.addEventListener('seeked', () => onLocalAction('seek'))
    }

    function onLocalAction(action: 'play' | 'pause' | 'seek') {
      if (!video) return
      // TODO: dispatch to background worker via chrome.runtime.sendMessage
      // with a ContentEvent of kind 'controller_action' once the role layer
      // knows whether this client is the controller.
      console.debug('[frostbyte] local action', {
        action,
        positionMs: Math.round(video.currentTime * 1000),
      })
    }

    // YouTube swaps the video element during navigation / ad breaks.
    // Watch for DOM mutations and re-attach when a new one appears.
    const observer = new MutationObserver(() => {
      const current = findVideo()
      if (current && current !== video) attach()
    })

    observer.observe(document.body, { childList: true, subtree: true })
    attach()
  },
})
