<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from 'vue'
import { browser } from 'wxt/browser'

import type {
  PopupRequest,
  PopupResponse,
  ConnectionStatus,
} from '@/src/lib/messages'
import type { Peer, Role, SessionState } from '@/src/lib/protocol'

type RoomView = {
  code: string
  userId: string
  role: Role
  peers: Peer[]
  session: SessionState | null
}

const connection = ref<ConnectionStatus>('idle')
const room = ref<RoomView | null>(null)
const userName = ref('you')
const joinCode = ref('')
const error = ref<string | null>(null)
const busy = ref(false)

let pollTimer: number | null = null

async function send(req: PopupRequest): Promise<PopupResponse> {
  const res = await browser.runtime.sendMessage(req)
  return res as PopupResponse
}

async function refresh() {
  const res = await send({ kind: 'get_status' })
  if (res.kind === 'status') {
    connection.value = res.connection
    room.value = res.room ?? null
  }
}

async function createRoom() {
  error.value = null
  busy.value = true
  try {
    const res = await send({ kind: 'create_room', userName: userName.value || 'you' })
    if (res.kind === 'error') error.value = res.message
    if (res.kind === 'status') {
      connection.value = res.connection
      room.value = res.room ?? null
    }
  } finally {
    busy.value = false
  }
}

async function joinRoom() {
  if (!joinCode.value.trim()) return
  error.value = null
  busy.value = true
  try {
    const res = await send({
      kind: 'join_room',
      code: joinCode.value.trim(),
      userName: userName.value || 'you',
    })
    if (res.kind === 'error') error.value = res.message
    if (res.kind === 'status') {
      connection.value = res.connection
      room.value = res.room ?? null
    }
  } finally {
    busy.value = false
  }
}

async function leaveRoom() {
  await send({ kind: 'leave_room' })
  room.value = null
}

const statusLabel = computed(() => {
  switch (connection.value) {
    case 'online':
      return 'sync server live'
    case 'offline':
      return 'offline'
    case 'connecting':
      return 'connecting'
    default:
      return 'idle'
  }
})

onMounted(() => {
  refresh()
  pollTimer = window.setInterval(refresh, 2_000)
})

onBeforeUnmount(() => {
  if (pollTimer !== null) window.clearInterval(pollTimer)
})
</script>

<template>
  <header class="head">
    <div class="brand">
      <span class="brand__mark"></span>
      <span class="brand__name">frostbyte</span>
    </div>
    <div class="status" :data-status="connection">
      <span class="status__dot"></span>
      {{ statusLabel }}
    </div>
  </header>

  <!-- not in a room -->
  <section v-if="!room" class="card">
    <label class="field">
      <span>your name</span>
      <input v-model="userName" type="text" maxlength="24" placeholder="you" />
    </label>

    <button class="btn btn--primary" :disabled="busy" @click="createRoom">
      create room
    </button>

    <div class="divider"><span>or</span></div>

    <label class="field">
      <span>join code</span>
      <input
        v-model="joinCode"
        type="text"
        maxlength="6"
        placeholder="ABC123"
        @keyup.enter="joinRoom"
      />
    </label>

    <button class="btn" :disabled="busy || !joinCode" @click="joinRoom">
      join
    </button>

    <p v-if="error" class="err">{{ error }}</p>
  </section>

  <!-- in a room -->
  <section v-else class="card">
    <div class="row">
      <span class="label">room</span>
      <code class="code">{{ room.code }}</code>
    </div>
    <div class="row">
      <span class="label">you</span>
      <span>
        <code class="code-small">{{ room.userId }}</code>
        <span class="role" :data-role="room.role">{{ room.role }}</span>
      </span>
    </div>
    <div class="row">
      <span class="label">peers</span>
      <span>{{ room.peers.length }}</span>
    </div>

    <ul v-if="room.peers.length" class="peers">
      <li v-for="p in room.peers" :key="p.user_id">
        <span>{{ p.user_name }}</span>
        <span class="role role--mini" :data-role="p.role">{{ p.role }}</span>
      </li>
    </ul>

    <button class="btn btn--ghost" @click="leaveRoom">leave room</button>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.brand__mark {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  background: var(--grad);
  box-shadow: 0 0 8px rgba(85, 219, 255, 0.4);
}

.brand__name {
  font-weight: 600;
  letter-spacing: -0.01em;
  font-size: 15px;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 999px;
}

.status__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.status[data-status='online'] {
  color: #57e389;
}
.status[data-status='connecting'] {
  color: #ffc857;
}
.status[data-status='offline'] {
  color: #ff6b6b;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field span {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.field input {
  padding: 8px 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
}

.field input:focus {
  outline: none;
  border-color: var(--frost);
}

.btn {
  padding: 9px 14px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg-elevated);
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.btn:hover:not(:disabled) {
  border-color: var(--frost);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn--primary {
  background: var(--grad);
  color: #06090f;
  font-weight: 600;
  border-color: transparent;
}

.btn--primary:hover:not(:disabled) {
  filter: brightness(1.08);
  border-color: transparent;
}

.btn--ghost {
  background: transparent;
}

.divider {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border);
}

.err {
  color: #ff6b6b;
  font-size: 12px;
  font-family: var(--font-mono);
}

.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.code {
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--frost);
}

.code-small {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}

.role {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 6px;
  font-family: var(--font-mono);
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  border-radius: 3px;
}

.role[data-role='controller'] {
  color: var(--frost);
  background: rgba(85, 219, 255, 0.12);
  border: 1px solid rgba(85, 219, 255, 0.3);
}

.role[data-role='viewer'] {
  color: var(--muted);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}

.role--mini {
  margin-left: 4px;
}

.peers {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--border);
}

.peers li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text);
}
</style>
