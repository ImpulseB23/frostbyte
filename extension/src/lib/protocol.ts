// Mirror of the wire protocol defined in the server's `Frostbyte.Protocol`
// module. Keep in sync with `server/lib/frostbyte/protocol.ex` and
// `docs/protocol.md`.

export type Platform = 'youtube'

export type Role = 'controller' | 'viewer'

export type Action = 'play' | 'pause' | 'seek'

export interface Content {
  platform: Platform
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
  capabilities: Platform[]
}

export interface StateChange {
  action: Action
  position_ms: number
  client_time_ms: number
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
  platform: Platform
  id: string
}
