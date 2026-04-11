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
      // TODO(v1): forward to the active content script for this tab so it can
      // schedule the action via setTimeout(execute_at_local - Date.now()).
      // For the scaffold we just keep the latest state in memory.
      room.session = {
        content: room.session?.content ?? null,
        paused: b.action === 'pause',
        position_ms: b.position_ms,
        rate: b.rate,
        updated_at_server_ms: b.updated_at_server_ms,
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

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const req = message as PopupRequest
    void handle(req).then((res) => sendResponse(res))
    return true // keep the channel open for async sendResponse
  })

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
