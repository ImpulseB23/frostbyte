<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from 'vue'
import { browser } from 'wxt/browser'

import type {
  PopupRequest,
  PopupResponse,
  ConnectionStatus,
  RoomView,
} from '@/src/lib/messages'

const connection = ref<ConnectionStatus>('idle')
const room = ref<RoomView | null>(null)
const userName = ref('')
const joinCode = ref('')
const error = ref<string | null>(null)
const busy = ref(false)
const copied = ref(false)

let pollTimer: number | null = null

// ---- persistence (name only) ----

onMounted(async () => {
  const stored = await browser.storage.local.get('userName')
  if (typeof stored.userName === 'string' && stored.userName.length > 0) {
    userName.value = stored.userName
  }
  refresh()
  pollTimer = window.setInterval(refresh, 1_000)
})

onBeforeUnmount(() => {
  if (pollTimer !== null) window.clearInterval(pollTimer)
})

async function persistName(value: string) {
  await browser.storage.local.set({ userName: value })
}

// ---- bg bridge ----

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
  if (busy.value) return
  error.value = null
  busy.value = true
  const name = userName.value.trim() || 'friend'
  await persistName(name)
  try {
    const res = await send({ kind: 'create_room', userName: name })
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
  if (busy.value) return
  const code = joinCode.value.trim().toUpperCase()
  if (code.length < 4) return
  error.value = null
  busy.value = true
  const name = userName.value.trim() || 'friend'
  await persistName(name)
  try {
    const res = await send({ kind: 'join_room', code, userName: name })
    if (res.kind === 'error') error.value = res.message
    if (res.kind === 'status') {
      connection.value = res.connection
      room.value = res.room ?? null
      joinCode.value = ''
    }
  } finally {
    busy.value = false
  }
}

async function leaveRoom() {
  if (busy.value) return
  busy.value = true
  try {
    await send({ kind: 'leave_room' })
    room.value = null
  } finally {
    busy.value = false
  }
}

async function openContent() {
  await send({ kind: 'open_content' })
}

async function copyCode() {
  if (!room.value) return
  await navigator.clipboard.writeText(room.value.code)
  copied.value = true
  window.setTimeout(() => (copied.value = false), 1_500)
}

// ---- derived ----

const hasContent = computed(() => !!room.value?.session?.content)

const positionLabel = computed(() => {
  const s = room.value?.session
  if (!s) return ''
  const totalMs = s.position_ms
  const total = Math.floor(totalMs / 1_000)
  const min = Math.floor(total / 60)
  const sec = total % 60
  return `${min}:${String(sec).padStart(2, '0')}`
})

const playLabel = computed(() => {
  const s = room.value?.session
  if (!s) return ''
  return s.paused ? 'paused' : 'playing'
})

const peerNames = computed(() => {
  const me = room.value?.userId
  return (room.value?.peers ?? []).map((p) => ({
    name: p.user_name,
    isYou: p.user_id === me,
    role: p.role,
  }))
})
</script>

<template>
  <div class="shell">
    <header class="top">
      <span class="brand">frostbyte<span class="brand__dot">.</span></span>
      <span class="conn" :data-status="connection">
        {{
          connection === 'online'
            ? 'live'
            : connection === 'connecting'
              ? 'connecting'
              : connection === 'offline'
                ? 'offline'
                : 'idle'
        }}
      </span>
    </header>

    <!-- Connecting/offline: minimal hint -->
    <section v-if="connection !== 'online' && !room" class="pending">
      <p v-if="connection === 'offline'">
        Can't reach <code>ws.frostbyte.tv</code>. Retrying.
      </p>
      <p v-else>Connecting to sync server.</p>
    </section>

    <!-- Lobby: not in a room -->
    <section v-else-if="!room" class="lobby">
      <label class="field">
        <span>your name</span>
        <input
          v-model="userName"
          type="text"
          maxlength="24"
          placeholder="friend"
          @keyup.enter="createRoom"
        />
      </label>

      <button
        class="btn btn--primary"
        :disabled="busy || connection !== 'online'"
        @click="createRoom"
      >
        create room
      </button>

      <div class="split">
        <span>or join with a code</span>
      </div>

      <div class="join">
        <input
          v-model="joinCode"
          type="text"
          maxlength="6"
          placeholder="ABC123"
          class="join__input"
          @keyup.enter="joinRoom"
        />
        <button class="btn btn--ghost" :disabled="busy || joinCode.length < 4" @click="joinRoom">
          join
        </button>
      </div>

      <p v-if="error" class="err">{{ error }}</p>
    </section>

    <!-- In a room -->
    <section v-else class="room">
      <div class="code">
        <span class="code__label">room</span>
        <button class="code__value" @click="copyCode" :title="copied ? 'copied' : 'click to copy'">
          <span>{{ room.code }}</span>
          <svg v-if="!copied" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <rect x="4" y="4" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.4" />
            <path d="M3 11V3h8" fill="none" stroke="currentColor" stroke-width="1.4" />
          </svg>
          <svg v-else viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path d="M3 8l3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <div class="peers">
        <span class="peers__label">peers · {{ peerNames.length }}</span>
        <ul>
          <li v-for="p in peerNames" :key="p.name">
            <span>{{ p.name }}</span>
            <span v-if="p.isYou" class="peers__you">you</span>
            <span v-if="p.role === 'controller'" class="peers__ctrl">controller</span>
          </li>
        </ul>
      </div>

      <div class="now">
        <span class="now__label">now playing</span>
        <div v-if="hasContent && room.session?.content" class="now__body">
          <div class="now__content">
            <span class="now__platform">{{ room.session.content.platform }}</span>
            <code class="now__id">{{ room.session.content.id }}</code>
          </div>
          <div class="now__state" :data-playing="!room.session.paused">
            <span class="now__dot"></span>
            {{ playLabel }} · {{ positionLabel }}
          </div>
          <button class="btn btn--ghost" @click="openContent">open in new tab</button>
        </div>
        <div v-else class="now__empty">
          open a YouTube video in a tab and it'll sync here automatically.
        </div>
      </div>

      <button class="btn btn--tertiary" @click="leaveRoom">leave room</button>
    </section>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.brand__dot {
  color: var(--frost);
}

.conn {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--muted);
  background: var(--bg-card);
}

.conn[data-status='online'] {
  color: #57e389;
  border-color: rgba(87, 227, 137, 0.25);
}
.conn[data-status='offline'] {
  color: #ff6b6b;
  border-color: rgba(255, 107, 107, 0.25);
}
.conn[data-status='connecting'] {
  color: #ffc857;
  border-color: rgba(255, 200, 87, 0.25);
}

.pending {
  padding: 20px 0;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}

.pending code {
  background: var(--bg-card);
  padding: 1px 6px;
  border-radius: 4px;
}

/* Lobby */

.lobby {
  display: flex;
  flex-direction: column;
  gap: 14px;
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

.field input,
.join__input {
  padding: 9px 11px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 14px;
}

.field input:focus,
.join__input:focus {
  outline: none;
  border-color: var(--frost);
}

.split {
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.join {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

.join__input {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-family: var(--font-mono);
  font-size: 14px;
}

.btn {
  padding: 10px 14px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg-elevated);
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.btn:hover:not(:disabled) {
  border-color: var(--frost);
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn--primary {
  background: var(--grad);
  color: #06090f;
  font-weight: 600;
  border-color: transparent;
  padding: 11px 14px;
}

.btn--primary:hover:not(:disabled) {
  filter: brightness(1.08);
  border-color: transparent;
}

.btn--ghost {
  background: transparent;
}

.btn--tertiary {
  background: transparent;
  border-color: var(--border);
  color: var(--muted);
  font-size: 12px;
}

.btn--tertiary:hover:not(:disabled) {
  color: var(--text);
  border-color: var(--border-strong);
}

.err {
  color: #ff6b6b;
  font-size: 12px;
  font-family: var(--font-mono);
  margin-top: -4px;
}

/* Room */

.room {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.code {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.code__label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.code__value {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 0;
  background: none;
  border: 0;
  font-family: var(--font-mono);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--frost);
  text-align: left;
}

.code__value svg {
  color: var(--muted);
  transition: color 0.15s ease;
}

.code__value:hover svg {
  color: var(--frost);
}

.peers {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.peers__label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.peers ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.peers li {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text);
}

.peers__you,
.peers__ctrl {
  font-family: var(--font-mono);
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 2px 5px;
  border-radius: 3px;
}

.peers__you {
  color: var(--muted);
  background: var(--bg-elevated);
}

.peers__ctrl {
  color: var(--frost);
  background: rgba(85, 219, 255, 0.1);
}

.now {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.now__label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.now__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.now__content {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.now__platform {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-strong);
  text-transform: capitalize;
}

.now__id {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
  background: transparent;
  border: 0;
  padding: 0;
}

.now__state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}

.now__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--muted);
}

.now__state[data-playing='true'] {
  color: #57e389;
}

.now__state[data-playing='true'] .now__dot {
  background: #57e389;
  box-shadow: 0 0 6px #57e389;
}

.now__empty {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
}
</style>
