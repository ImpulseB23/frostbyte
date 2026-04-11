import { defineContentScript } from 'wxt/utils/define-content-script'
import { browser } from 'wxt/browser'

import { YouTubeAdapter } from '@/src/lib/youtube-adapter'
import type { ContentCommand, ContentEvent } from '@/src/lib/messages'

// YouTube content script.
//
// Hooks the <video> element via `YouTubeAdapter` and bridges local playback
// events to the background worker. Detects the YouTube video id from the URL
// and announces itself via `video_ready`. Receives `apply_state` commands
// from the background and schedules them via setTimeout so every viewer
// fires at the same absolute wall clock.

function videoIdFromLocation(): string | null {
  try {
    const url = new URL(location.href)
    return url.searchParams.get('v')
  } catch {
    return null
  }
}

export default defineContentScript({
  matches: ['*://*.youtube.com/watch*'],
  runAt: 'document_idle',

  main() {
    console.info('[frostbyte] youtube content script loaded', {
      videoId: videoIdFromLocation(),
    })

    const adapter = new YouTubeAdapter((action, positionMs, clientTimeMs) => {
      const event: ContentEvent = {
        kind: 'controller_action',
        action,
        positionMs,
        clientTimeMs,
      }
      void browser.runtime.sendMessage(event).catch(() => {})
    })

    adapter.start()

    function announce() {
      const ready: ContentEvent = {
        kind: 'video_ready',
        platform: 'youtube',
        contentId: videoIdFromLocation(),
      }
      void browser.runtime.sendMessage(ready).catch(() => {})
    }

    announce()

    // YouTube navigates between videos without full page reloads (SPA).
    // Re-announce whenever the video id changes so the background worker
    // can push a new set_content to the server.
    let lastId = videoIdFromLocation()
    window.setInterval(() => {
      const current = videoIdFromLocation()
      if (current !== lastId) {
        lastId = current
        announce()
      }
    }, 1_000)

    browser.runtime.onMessage.addListener((message) => {
      const cmd = message as ContentCommand
      if (cmd.kind === 'apply_state') {
        const delay = Math.max(0, cmd.executeAtLocalMs - Date.now())
        window.setTimeout(() => {
          adapter.applyRemote(cmd.action, cmd.positionMs, cmd.rate)
        }, delay)
      }
    })
  },
})
