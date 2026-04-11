// Mirror of the wire protocol defined in the server's
// `Frostbyte.Protocol` module and `docs/protocol.md`. Keep in sync with the
// server. These types describe the JSON shapes that flow over the WebSocket.

export type Role = 'controller' | 'viewer'
export type Action = 'play' | 'pause' | 'seek'

export interface Content {
  platform: string
  id: string
}

export interface SessionState {
  content: Content | null
  paused: boolean
  position_ms: number
  rate: number
  updated_at_server_ms: number
}

export interface Peer {
  user_id: string
  user_name: string
  role: Role
}

// ---- inbound (client → server) ----

export interface Hello {
  user_name: string
  client_time_ms: number
  capabilities: string[]
}

export interface TimeSync {
  client_time_ms: number
}

export interface StateChange {
  action: Action
  position_ms: number
  client_time_ms: number
}

export interface SetRole {
  user_id: string
  role: Role
}

export interface SetContent {
  platform: string
  id: string
}

// ---- outbound (server → client) ----

export interface Welcome {
  user_id: string
  role: Role
  server_time_ms: number
  session: SessionState
  peers: Peer[]
}

export interface TimeSyncReply {
  client_time_ms: number
  server_time_ms: number
}

export interface StateBroadcast {
  action: Action
  position_ms: number
  rate: number
  execute_at_server_ms: number
  updated_at_server_ms: number
}

export interface RoleChange {
  user_id: string
  role: Role
}

export interface ContentChange {
  platform: string
  id: string
}

export interface ProtocolError {
  code: string
  message: string
}
