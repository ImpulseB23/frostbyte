import { defineContentScript } from 'wxt/utils/define-content-script'
import { browser } from 'wxt/browser'

import { YouTubeAdapter } from '@/src/lib/youtube-adapter'
import type { ContentCommand, ContentEvent } from '@/src/lib/messages'

// YouTube content script.
//
// Hooks the <video> element via `YouTubeAdapter` and bridges local playback
// events to the background worker. Also receives `apply_state` commands from
// the background (originating from a server broadcast) and schedules them
// via setTimeout so every viewer fires at the same absolute wall clock.

export default defineContentScript({
  matches: ['*://*.youtube.com/watch*'],
  runAt: 'document_idle',

  main() {
    console.info('[frostbyte] youtube content script loaded')

    const adapter = new YouTubeAdapter((action, positionMs, clientTimeMs) => {
      const event: ContentEvent = {
        kind: 'controller_action',
        action,
        positionMs,
        clientTimeMs,
      }
      void browser.runtime.sendMessage(event).catch(() => {
        // Background worker may be suspended. Phoenix will reconnect on wake.
      })
    })

    adapter.start()

    // Announce ourselves so the background worker can route `apply_state`
    // commands back to this tab.
    const ready: ContentEvent = { kind: 'video_ready' }
    void browser.runtime.sendMessage(ready).catch(() => {})

    browser.runtime.onMessage.addListener((message) => {
      const cmd = message as ContentCommand
      if (cmd.kind === 'apply_state') {
        const delay = Math.max(0, cmd.executeAtLocalMs - Date.now())
        window.setTimeout(() => {
          adapter.applyRemote(cmd.action, cmd.positionMs)
        }, delay)
      }
    })
  },
})
