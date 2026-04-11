<script setup lang="ts">
import type { ServerStatus } from '../composables/useServerStatus'

defineProps<{
  status: ServerStatus
}>()

const labels: Record<ServerStatus, string> = {
  checking: 'probing',
  online: 'sync server live',
  offline: 'sync server unreachable',
}
</script>

<template>
  <a
    class="pill"
    :data-status="status"
    :title="labels[status]"
    href="https://ws.frostbyte.tv/"
    target="_blank"
    rel="noopener"
  >
    <span class="pill__halo" aria-hidden="true"></span>
    <span class="pill__core" aria-hidden="true"></span>
    <span class="pill__label">{{ labels[status] }}</span>
  </a>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 24px;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-chip);
  color: var(--muted);
  position: relative;
  transition:
    border-color 0.2s var(--ease),
    color 0.2s var(--ease),
    background 0.2s var(--ease);
}

.pill:hover {
  border-color: var(--border-strong);
  color: var(--text-soft);
  border-bottom-color: var(--border-strong);
}

.pill__core,
.pill__halo {
  position: absolute;
  left: 12px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  transform: translateY(-50%);
}

.pill__core {
  background: currentColor;
  z-index: 1;
}

.pill__halo {
  background: currentColor;
  opacity: 0.55;
  animation: ping 2s var(--ease-out) infinite;
}

[data-status='online'] {
  color: #57e389;
}

[data-status='checking'] {
  color: #ffc857;
}

[data-status='offline'] {
  color: #ff6b6b;
}

[data-status='offline'] .pill__halo {
  animation: none;
}

@keyframes ping {
  0% {
    transform: translateY(-50%) scale(1);
    opacity: 0.55;
  }
  70% {
    transform: translateY(-50%) scale(2.6);
    opacity: 0;
  }
  100% {
    transform: translateY(-50%) scale(2.6);
    opacity: 0;
  }
}
</style>
