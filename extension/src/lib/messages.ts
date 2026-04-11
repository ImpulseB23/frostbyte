// Typed runtime messages exchanged between popup, content scripts, and the
// background service worker via chrome.runtime.sendMessage / onMessage.
//
// The background worker owns the single WebSocket to the sync server.
// Popups and content scripts talk to it through these messages.

import type { Role, Action, SessionState, Peer } from './protocol'

export type ConnectionStatus = 'idle' | 'connecting' | 'online' | 'offline'

// ----- popup ↔ background -----

export type PopupRequest =
  | { kind: 'get_status' }
  | { kind: 'create_room'; userName: string }
  | { kind: 'join_room'; code: string; userName: string }
  | { kind: 'leave_room' }
  | { kind: 'open_content' }
  | { kind: 'use_current_tab' }

export type RoomView = {
  code: string
  userId: string
  userName: string
  role: Role
  peers: Peer[]
  session: SessionState | null
}

export type PopupResponse =
  | {
      kind: 'status'
      connection: ConnectionStatus
      room?: RoomView
    }
  | { kind: 'error'; code: string; message: string }
  | { kind: 'ok' }

// ----- content script ↔ background -----

export type ContentEvent =
  | { kind: 'controller_action'; action: Action; positionMs: number; clientTimeMs: number }
  | { kind: 'video_ready'; platform: string; contentId: string | null }

export type ContentCommand =
  | {
      kind: 'apply_state'
      action: Action
      positionMs: number
      rate: number
      // Wall-clock ms on the LOCAL machine. The background worker has
      // already translated execute_at_server_ms using its measured clock
      // offset, so the content script just does
      // setTimeout(..., executeAtLocalMs - Date.now()).
      executeAtLocalMs: number
    }
  | { kind: 'set_content'; platform: string; id: string }
  | { kind: 'noop' }
