// Background service worker. Owns the single Phoenix WebSocket connection,
// the active room state, and the bridge between popup / content scripts and
// the sync server.
//
// MV3 service workers sleep when idle. A `chrome.alarms` keepalive ticks
// every 30 seconds to prevent hibernation. The Phoenix socket has built-in
// reconnection as a second safety net.

import { defineBackground } from 'wxt/utils/define-background'
import { browser } from 'wxt/browser'

import { SyncClient } from '@/src/lib/sync-client'
import type {
  PopupRequest,
  PopupResponse,
  ConnectionStatus,
  ContentEvent,
  ContentCommand,
  RoomView,
} from '@/src/lib/messages'
import type { Welcome, Peer, SessionState, Content } from '@/src/lib/protocol'

type RoomState = {
  code: string
  userId: string
  userName: string
  role: 'controller' | 'viewer'
  peers: Peer[]
  session: SessionState | null
}

// The platform+id detected from the active content script. Separate from
// `room.session.content` because we can know the local tab's content before
// any room exists.
type TabContent = {
  platform: string
  id: string
}

export default defineBackground(() => {
  const client = new SyncClient()
  let connection: ConnectionStatus = 'idle'
  let room: RoomState | null = null
  let activeSyncTabId: number | null = null
  let tabContent: TabContent | null = null

  client.setListener({
    onWelcome: (w: Welcome) => {
      room = {
        code: room?.code ?? '',
        userId: w.user_id,
        userName: room?.userName ?? '',
        role: w.role,
        peers: w.peers,
        session: w.session,
      }
    },

    onStateBroadcast: (b) => {
      if (!room) return

      room.session = {
        content: room.session?.content ?? null,
        paused: b.action === 'pause',
        position_ms: b.position_ms,
        rate: b.rate,
        updated_at_server_ms: b.updated_at_server_ms,
      }

      if (activeSyncTabId !== null) {
        const executeAtLocalMs = client.serverTimeToLocal(b.execute_at_server_ms)
        const cmd: ContentCommand = {
          kind: 'apply_state',
          action: b.action,
          positionMs: b.position_ms,
          rate: b.rate,
          executeAtLocalMs,
        }

        void browser.tabs.sendMessage(activeSyncTabId, cmd).catch(() => {
          activeSyncTabId = null
        })
      }
    },

    onPeerJoined: (p) => {
      if (room) room.peers = [...room.peers, p]
    },

    onPeerLeft: (userId) => {
      if (room) room.peers = room.peers.filter((p) => p.user_id !== userId)
    },

    onRoleChange: ({ user_id, role }) => {
      if (!room) return
      room.peers = room.peers.map((p) => (p.user_id === user_id ? { ...p, role } : p))
      if (user_id === room.userId) room.role = role
    },

    onContentChange: ({ platform, id }) => {
      if (room?.session) {
        room.session = { ...room.session, content: { platform, id } }
      } else if (room) {
        room.session = {
          content: { platform, id },
          paused: true,
          position_ms: 0,
          rate: 1.0,
          updated_at_server_ms: Date.now(),
        }
      }
      // Auto-redirect if the broadcast content is different from our tab.
      void maybeOpenRoomContent()
    },

    onClose: () => {
      connection = 'offline'
      room = null
    },
  })

  connection = 'connecting'
  client.connect()

  // Keep the connection state snapshot fresh for the popup.
  setInterval(() => {
    connection = client.isConnected()
      ? 'online'
      : connection === 'idle'
        ? 'idle'
        : 'offline'
  }, 1_000)

  // MV3 keepalive: a periodic alarm stops Chrome from hibernating the
  // service worker while a room is active. Minimum period is 0.5 minutes.
  browser.alarms.create('frostbyte-keepalive', { periodInMinutes: 0.5 })
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== 'frostbyte-keepalive') return
    // Touching `client.isConnected()` counts as worker activity.
    void client.isConnected()
  })

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.tab?.id !== undefined) {
      handleContentEvent(message as ContentEvent, sender.tab.id)
      return false
    }

    const req = message as PopupRequest
    void handle(req).then((res) => sendResponse(res))
    return true
  })

  browser.tabs.onRemoved.addListener((tabId) => {
    if (activeSyncTabId === tabId) {
      activeSyncTabId = null
      tabContent = null
    }
  })

  function handleContentEvent(event: ContentEvent, tabId: number) {
    switch (event.kind) {
      case 'video_ready':
        activeSyncTabId = tabId
        tabContent = event.contentId ? { platform: event.platform, id: event.contentId } : null

        // If we're in a room as the controller and the current tab has
        // content that doesn't match the room's, push set_content. The
        // server fans out to everyone via content_change.
        maybePushTabContent()
        return

      case 'controller_action':
        if (room) {
          client.pushStateChange({
            action: event.action,
            position_ms: event.positionMs,
            client_time_ms: event.clientTimeMs,
          })
        }
        return
    }
  }

  function maybePushTabContent() {
    if (!room || !tabContent) return
    const current = room.session?.content
    if (
      !current ||
      current.platform !== tabContent.platform ||
      current.id !== tabContent.id
    ) {
      console.info('[frostbyte] pushing set_content', tabContent)
      client.pushSetContent(tabContent.platform, tabContent.id)
    }
  }

  async function maybeOpenRoomContent() {
    const content = room?.session?.content
    if (!content) return

    // Already have a tab pointed at this content.
    if (
      tabContent &&
      tabContent.platform === content.platform &&
      tabContent.id === content.id
    ) {
      return
    }

    const url = contentUrl(content)
    if (!url) return

    console.info('[frostbyte] auto-opening room content', content)
    await browser.tabs.create({ url, active: true })
  }

  function generateCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let out = ''
    for (let i = 0; i < 6; i++) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)]
    }
    return out
  }

  async function handle(req: PopupRequest): Promise<PopupResponse> {
    try {
      switch (req.kind) {
        case 'get_status':
          return statusResponse()

        case 'create_room': {
          const code = generateCode()
          await client.join(code, req.userName, capabilitiesForActiveTab())
          if (room) {
            room.code = code
            room.userName = req.userName
          }
          maybePushTabContent()
          return statusResponse()
        }

        case 'join_room': {
          const code = req.code.trim().toUpperCase()
          await client.join(code, req.userName, capabilitiesForActiveTab())
          if (room) {
            room.code = code
            room.userName = req.userName
          }
          // Joiner flow: if the room already has content, open it in a new
          // tab. Don't push our local tab content (the room's wins).
          await maybeOpenRoomContent()
          return statusResponse()
        }

        case 'leave_room': {
          client.leave()
          room = null
          return statusResponse()
        }

        case 'open_content': {
          const content = room?.session?.content
          if (content) {
            const url = contentUrl(content)
            if (url) {
              await browser.tabs.create({ url, active: true })
            }
          }
          return statusResponse()
        }

        case 'use_current_tab': {
          maybePushTabContent()
          return statusResponse()
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { kind: 'error', code: 'request_failed', message }
    }
  }

  function statusResponse(): PopupResponse {
    return {
      kind: 'status',
      connection,
      room: room ? roomView(room) : undefined,
    }
  }

  function roomView(r: RoomState): RoomView {
    return {
      code: r.code,
      userId: r.userId,
      userName: r.userName,
      role: r.role,
      peers: r.peers,
      session: r.session,
    }
  }

  function capabilitiesForActiveTab(): string[] {
    return ['youtube']
  }

  function contentUrl(content: Content): string | null {
    switch (content.platform) {
      case 'youtube':
        return `https://www.youtube.com/watch?v=${encodeURIComponent(content.id)}`
      default:
        return null
    }
  }
})
