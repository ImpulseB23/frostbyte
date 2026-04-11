import { defineContentScript } from 'wxt/utils/define-content-script'
import { browser } from 'wxt/browser'

import { YouTubeAdapter } from '@/src/lib/youtube-adapter'
import type { ContentCommand, ContentEvent } from '@/src/lib/messages'

function videoIdFromLocation(): string | null {
  try {
    return new URL(location.href).searchParams.get('v')
  } catch {
    return null
  }
}

export default defineContentScript({
  matches: ['*://*.youtube.com/watch*'],
  runAt: 'document_idle',

  main() {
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

    let lastId: string | null = null
    function announce() {
      const current = videoIdFromLocation()
      if (current === lastId) return
      lastId = current
      const ready: ContentEvent = {
        kind: 'video_ready',
        platform: 'youtube',
        contentId: current,
      }
      void browser.runtime.sendMessage(ready).catch(() => {})
    }

    announce()

    // YouTube fires this custom event on `document` after every SPA
    // navigation (used by SponsorBlock, Return Dislike, etc). More reliable
    // and cheaper than polling location.href.
    document.addEventListener('yt-navigate-finish', announce)

    browser.runtime.onMessage.addListener((message) => {
      const cmd = message as ContentCommand
      if (cmd.kind !== 'apply_state') return
      const delay = Math.max(0, cmd.executeAtLocalMs - Date.now())
      window.setTimeout(() => {
        adapter.applyRemote(cmd.action, cmd.positionMs, cmd.rate)
      }, delay)
    })
  },
})
