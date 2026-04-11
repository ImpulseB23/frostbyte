// Thin wrapper around Phoenix Channels for the frostbyte sync server.
//
// Lives in the background service worker. Owns the single Socket and the
// active Channel for the current room. The popup and content scripts talk
// to this through chrome.runtime messages, NOT directly.
//
// See server-side counterpart: server/lib/frostbyte/protocol.ex and
// server/lib/frostbyte_web/channels/room_channel.ex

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
  SessionState,
  Action,
} from './protocol'

// Base URL for the Phoenix Socket. The JS client appends `/websocket` for
// the WebSocket transport, so we pass the host root only. Final URL becomes
// wss://ws.frostbyte.tv/websocket.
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

  // Measured offset between server clock and our local wall clock,
  // populated as time_sync replies come in. server_time ≈ local + offset.
  clockOffsetMs = 0

  constructor() {
    this.socket = new Socket(SOCKET_URL, {
      heartbeatIntervalMs: 30_000,
      reconnectAfterMs: (tries) => [1_000, 2_000, 5_000, 10_000][tries - 1] ?? 10_000,
      logger: (kind, msg, data) => {
        console.debug(`[frostbyte:phx] ${kind}: ${msg}`, data)
      },
    })

    this.socket.onOpen(() => console.info('[frostbyte] socket open'))
    this.socket.onClose(() => console.info('[frostbyte] socket close'))
    this.socket.onError((err) => console.warn('[frostbyte] socket error', err))
  }

  connect() {
    if (!this.socket.isConnected()) {
      console.info('[frostbyte] connecting to', SOCKET_URL)
      this.socket.connect()
    }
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

  /**
   * Join a room. Resolves with the welcome envelope on success or rejects
   * with a protocol error.
   */
  join(code: string, userName: string, capabilities: string[]): Promise<Welcome> {
    this.leave()

    const channel = this.socket.channel(`room:${code}`, {
      user_name: userName,
      client_time_ms: Date.now(),
      capabilities,
    } satisfies Hello)

    this.wireChannel(channel)
    this.channel = channel

    console.info('[frostbyte] joining room:' + code)

    return new Promise((resolve, reject) => {
      channel
        .join()
        .receive('ok', (welcome: Welcome) => {
          this.clockOffsetMs = welcome.server_time_ms - Date.now()
          console.info('[frostbyte] joined', {
            code,
            userId: welcome.user_id,
            role: welcome.role,
            peers: welcome.peers.length,
            clockOffsetMs: this.clockOffsetMs,
          })
          this.listener.onWelcome?.(welcome)
          this.startTimeSyncLoop()
          resolve(welcome)
        })
        .receive('error', (err: { code?: string; message?: string }) => {
          console.warn('[frostbyte] join error', err)
          this.channel = null
          reject(new Error(err.message ?? err.code ?? 'join failed'))
        })
        .receive('timeout', () => {
          console.warn('[frostbyte] join timeout')
          reject(new Error('join timed out'))
        })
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

  pushSetRole(userId: string, role: 'controller' | 'viewer') {
    this.channel?.push('set_role', { user_id: userId, role })
  }

  pushSetContent(platform: string, id: string) {
    this.channel?.push('set_content', { platform, id })
  }

  /**
   * Translate a server-side execute_at_server_ms into local wall-clock ms,
   * suitable for `setTimeout(fn, executeAtLocal - Date.now())`.
   */
  serverTimeToLocal(serverTimeMs: number): number {
    return serverTimeMs - this.clockOffsetMs
  }

  // ----- internals -----

  private wireChannel(channel: Channel) {
    channel.on('state_broadcast', (msg: StateBroadcast) => {
      console.debug('[frostbyte] ← state_broadcast', msg)
      this.listener.onStateBroadcast?.(msg)
    })
    channel.on('role_change', (msg: RoleChange) => {
      console.debug('[frostbyte] ← role_change', msg)
      this.listener.onRoleChange?.(msg)
    })
    channel.on('content_change', (msg: ContentChange) => {
      console.debug('[frostbyte] ← content_change', msg)
      this.listener.onContentChange?.(msg)
    })
    channel.on('peer_joined', (peer: Peer) => {
      console.debug('[frostbyte] ← peer_joined', peer)
      this.listener.onPeerJoined?.(peer)
    })
    channel.on('peer_left', (msg: { user_id: string }) => {
      console.debug('[frostbyte] ← peer_left', msg)
      this.listener.onPeerLeft?.(msg.user_id)
    })
    channel.on('error', (err: { code: string; message: string }) => {
      console.warn('[frostbyte] ← error', err)
      this.listener.onError?.(err.code, err.message)
    })
    channel.onClose(() => {
      console.info('[frostbyte] channel close')
      this.listener.onClose?.()
    })
  }

  private startTimeSyncLoop() {
    if (!this.channel) return
    // 5 rapid pings to converge offset, then maintenance every 30s.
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

// keep `Action` re-exported so callers don't need to import from protocol directly
export type { Action }
