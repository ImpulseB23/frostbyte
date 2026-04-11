import { ref, onMounted, onBeforeUnmount } from 'vue'

export type ServerStatus = 'checking' | 'online' | 'offline'

const ENDPOINT = 'https://ws.frostbyte.tv/'
const PROBE_INTERVAL_MS = 30_000
const PROBE_TIMEOUT_MS = 4_000

/**
 * Reactive ref that tracks whether the sync server is reachable.
 *
 * Sends a no-cors fetch to ws.frostbyte.tv every 30 seconds. We can't read
 * the response (cross-origin) but a successful fetch resolution proves the
 * server is reachable from the user's network. A timeout or network error
 * marks it offline.
 */
export function useServerStatus() {
  const status = ref<ServerStatus>('checking')
  let timer: number | null = null
  let aborted = false

  async function probe() {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)

    try {
      await fetch(ENDPOINT, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!aborted) status.value = 'online'
    } catch {
      if (!aborted) status.value = 'offline'
    } finally {
      window.clearTimeout(timeout)
    }
  }

  onMounted(() => {
    probe()
    timer = window.setInterval(probe, PROBE_INTERVAL_MS)
  })

  onBeforeUnmount(() => {
    aborted = true
    if (timer !== null) window.clearInterval(timer)
  })

  return { status }
}
