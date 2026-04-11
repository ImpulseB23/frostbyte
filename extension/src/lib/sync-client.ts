// Thin wrapper around Phoenix Channels for the frostbyte sync server.
// Lives in the background service worker. See the server-side counterpart at
// server/lib/frostbyte_web/channels/room_channel.ex.

import { Socket, type Channel } from 'phoenix'

import type {
  Hello,
  StateChange,
  TimeSyncReply,
  Welcome,
  StateBroadcast,
  RoleChange,
  ContentChange,
  Peer,
  Platform,
} from './protocol'

// The JS client appends `/websocket` for the WebSocket transport, so we pass
// the host root only. Final URL: wss://ws.frostbyte.tv/websocket.
const SOCKET_URL = 'wss://ws.frostbyte.tv'

export type SyncListener = {
  onWelcome?: (msg: Welcome) => void
  onStateBroadcast?: (msg: StateBroadcast) => void
  onPeerJoined?: (peer: Peer) => void
  onPeerLeft?: (userId: string) => void
  onRoleChange?: (msg: RoleChange) => void
  onContentChange?: (msg: ContentChange) => void
  onError?: (code: string, message: string) => void
  onClose?: () => void
}

export class SyncClient {
  private socket: Socket
  private channel: Channel | null = null
  private listener: SyncListener = {}

  // Measured offset between server clock and local wall clock: server ≈ local + offset.
  clockOffsetMs = 0

  constructor() {
    this.socket = new Socket(SOCKET_URL, {
      heartbeatIntervalMs: 30_000,
      reconnectAfterMs: (tries) => [1_000, 2_000, 5_000, 10_000][tries - 1] ?? 10_000,
      logger: (kind, msg, data) => {
        console.debug(`[frostbyte:phx] ${kind}: ${msg}`, data)
      },
    })
  }

  connect() {
    if (!this.socket.isConnected()) this.socket.connect()
  }

  disconnect() {
    this.leave()
    this.socket.disconnect()
  }

  setListener(listener: SyncListener) {
    this.listener = listener
  }

  isConnected(): boolean {
    return this.socket.isConnected()
  }

  join(code: string, userName: string, capabilities: Platform[]): Promise<Welcome> {
    this.leave()

    const channel = this.socket.channel(`room:${code}`, {
      user_name: userName,
      client_time_ms: Date.now(),
      capabilities,
    } satisfies Hello)

    this.wireChannel(channel)
    this.channel = channel

    return new Promise((resolve, reject) => {
      channel
        .join()
        .receive('ok', (welcome: Welcome) => {
          this.clockOffsetMs = welcome.server_time_ms - Date.now()
          this.listener.onWelcome?.(welcome)
          this.startTimeSyncLoop()
          resolve(welcome)
        })
        .receive('error', (err: { code?: string; message?: string }) => {
          this.channel = null
          reject(new Error(err.message ?? err.code ?? 'join failed'))
        })
        .receive('timeout', () => reject(new Error('join timed out')))
    })
  }

  leave() {
    if (this.channel) {
      this.channel.leave()
      this.channel = null
    }
  }

  pushStateChange(change: StateChange) {
    this.channel?.push('state_change', change)
  }

  pushSetContent(platform: Platform, id: string) {
    this.channel?.push('set_content', { platform, id })
  }

  /** Translate a server-side ms timestamp into the client's local wall clock. */
  serverTimeToLocal(serverTimeMs: number): number {
    return serverTimeMs - this.clockOffsetMs
  }

  private wireChannel(channel: Channel) {
    channel.on('state_broadcast', (msg: StateBroadcast) => this.listener.onStateBroadcast?.(msg))
    channel.on('role_change', (msg: RoleChange) => this.listener.onRoleChange?.(msg))
    channel.on('content_change', (msg: ContentChange) => this.listener.onContentChange?.(msg))
    channel.on('peer_joined', (peer: Peer) => this.listener.onPeerJoined?.(peer))
    channel.on('peer_left', (msg: { user_id: string }) => this.listener.onPeerLeft?.(msg.user_id))
    channel.on('error', (err: { code: string; message: string }) =>
      this.listener.onError?.(err.code, err.message),
    )
    channel.onClose(() => this.listener.onClose?.())
  }

  private startTimeSyncLoop() {
    if (!this.channel) return
    let warmupLeft = 5

    const tick = () => {
      if (!this.channel) return
      const t0 = Date.now()
      this.channel
        .push('time_sync', { client_time_ms: t0 })
        .receive('ok', (reply: TimeSyncReply) => {
          const t1 = Date.now()
          const rtt = t1 - t0
          // Symmetric-latency assumption.
          this.clockOffsetMs = reply.server_time_ms - (t0 + rtt / 2)
        })

      const next = warmupLeft > 0 ? 200 : 30_000
      if (warmupLeft > 0) warmupLeft--
      setTimeout(tick, next)
    }

    setTimeout(tick, 100)
  }
}
