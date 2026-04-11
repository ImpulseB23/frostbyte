// Background service worker. Owns the single Phoenix WebSocket connection,
// the active room state, and the bridge between popup/content scripts and
// the sync server.
//
// MV3 service workers sleep when idle. The WebSocket reconnects automatically
// when the worker wakes up (Phoenix Socket has built-in reconnection).

import { defineBackground } from 'wxt/utils/define-background'
import { browser } from 'wxt/browser'

import { SyncClient } from '@/src/lib/sync-client'
import type {
  PopupRequest,
  PopupResponse,
  ConnectionStatus,
  ContentEvent,
  ContentCommand,
} from '@/src/lib/messages'
import type { Welcome, Peer, SessionState } from '@/src/lib/protocol'

type RoomState = {
  code: string
  userId: string
  role: 'controller' | 'viewer'
  peers: Peer[]
  session: SessionState | null
}

export default defineBackground(() => {
  const client = new SyncClient()
  let connection: ConnectionStatus = 'idle'
  let room: RoomState | null = null

  // Content-script-bearing tab where we apply remote state changes. Only one
  // sync-active tab at a time in v1. The most recent `video_ready` wins.
  let activeSyncTabId: number | null = null

  client.setListener({
    onWelcome: (w: Welcome) => {
      room = {
        code: room?.code ?? '',
        userId: w.user_id,
        role: w.role,
        peers: w.peers,
        session: w.session,
      }
    },
    onStateBroadcast: (b) => {
      if (!room) return

      // Update cached room state so the popup reflects it.
      room.session = {
        content: room.session?.content ?? null,
        paused: b.action === 'pause',
        position_ms: b.position_ms,
        rate: b.rate,
        updated_at_server_ms: b.updated_at_server_ms,
      }

      // Forward to the active content script. Translate server time to
      // local wall clock once, here, so the content script can just
      // setTimeout against Date.now().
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
          // Tab was closed or content script isn't loaded yet. Clear the
          // reference so we don't keep spamming a dead target.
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
      if (room && room.session) {
        room.session = { ...room.session, content: { platform, id } }
      }
    },
    onClose: () => {
      connection = 'offline'
      room = null
    },
  })

  connection = 'connecting'
  client.connect()
  // poll connection state cheaply for the popup
  setInterval(() => {
    connection = client.isConnected() ? 'online' : connection === 'idle' ? 'idle' : 'offline'
  }, 1_000)

  // Split runtime messages by sender: content scripts always carry
  // `sender.tab`, popups and service-worker-internal messages don't.
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.tab?.id !== undefined) {
      handleContentEvent(message as ContentEvent, sender.tab.id)
      return false
    }

    const req = message as PopupRequest
    void handle(req).then((res) => sendResponse(res))
    return true // keep the channel open for async sendResponse
  })

  // Drop our reference when the sync-active tab closes.
  browser.tabs.onRemoved.addListener((tabId) => {
    if (activeSyncTabId === tabId) activeSyncTabId = null
  })

  function handleContentEvent(event: ContentEvent, tabId: number) {
    switch (event.kind) {
      case 'video_ready':
        activeSyncTabId = tabId
        return

      case 'controller_action':
        // Push unconditionally. If this client is a viewer, the server
        // rejects with not_controller and we silently drop. v1.1 will
        // gate this locally based on the cached role.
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
          if (room) room.code = code
          return statusResponse()
        }

        case 'join_room': {
          await client.join(req.code.toUpperCase(), req.userName, capabilitiesForActiveTab())
          if (room) room.code = req.code.toUpperCase()
          return statusResponse()
        }

        case 'leave_room': {
          client.leave()
          room = null
          return statusResponse()
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { kind: 'error', code: 'join_failed', message }
    }
  }

  function statusResponse(): PopupResponse {
    return {
      kind: 'status',
      connection,
      room: room ?? undefined,
    }
  }

  function capabilitiesForActiveTab(): string[] {
    // v1 stub: declare youtube only since that's the only adapter we ship.
    // Eventually this should detect the active tab's host and declare based
    // on which adapters we have for it.
    return ['youtube']
  }
})
