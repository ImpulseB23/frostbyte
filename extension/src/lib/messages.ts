import type { Platform, Role, Action, SessionState, Peer } from './protocol'

export type ConnectionStatus = 'idle' | 'connecting' | 'online' | 'offline'

// ----- popup ↔ background -----

export type PopupRequest =
  | { kind: 'get_status' }
  | { kind: 'create_room'; userName: string }
  | { kind: 'join_room'; code: string; userName: string }
  | { kind: 'leave_room' }
  | { kind: 'open_content' }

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
  | { kind: 'video_ready'; platform: Platform; contentId: string | null }

export type ContentCommand = {
  kind: 'apply_state'
  action: Action
  positionMs: number
  rate: number
  // Local wall-clock ms. Background translates execute_at_server_ms via the
  // measured clock offset before sending, so content script can just
  // setTimeout(executeAtLocalMs - Date.now()).
  executeAtLocalMs: number
}
