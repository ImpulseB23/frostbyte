<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import StatusPill from './StatusPill.vue'
import { useServerStatus } from '../composables/useServerStatus'

const { status } = useServerStatus()
const scrolled = ref(false)

function onScroll() {
  scrolled.value = window.scrollY > 20
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <header class="nav" :class="{ 'nav--scrolled': scrolled }">
    <div class="nav__shell shell">
      <a class="brand" href="/">
        <img src="/logo.svg" alt="" width="22" height="22" />
        <span class="brand__name">frostbyte</span>
        <span class="brand__version">v0.1</span>
      </a>

      <div class="nav__right">
        <StatusPill :status="status" class="nav__pill" />
        <nav class="nav__links" aria-label="primary">
          <a href="https://github.com/ImpulseB23/frostbyte#readme">readme</a>
          <a href="https://github.com/ImpulseB23/frostbyte/blob/main/CONTRIBUTING.md">contribute</a>
          <a class="nav__github" href="https://github.com/ImpulseB23/frostbyte" aria-label="github">
            <svg viewBox="0 0 16 16" width="16" height="16">
              <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
              />
            </svg>
          </a>
        </nav>
      </div>
    </div>
  </header>
</template>

<style scoped>
.nav {
  position: sticky;
  top: 0;
  z-index: 50;
  width: 100%;
  border-bottom: 1px solid transparent;
  transition:
    background 0.25s var(--ease),
    border-color 0.25s var(--ease),
    backdrop-filter 0.25s var(--ease);
}

.nav--scrolled {
  background: rgba(10, 15, 23, 0.78);
  backdrop-filter: saturate(1.4) blur(14px);
  -webkit-backdrop-filter: saturate(1.4) blur(14px);
  border-bottom-color: var(--border);
}

.nav__shell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 22px;
  padding-bottom: 22px;
  gap: 20px;
}

.brand {
  display: inline-flex;
  align-items: baseline;
  gap: 10px;
  color: var(--text);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 1.08rem;
  letter-spacing: -0.02em;
  border: none;
}

.brand:hover {
  border: none;
}

.brand img {
  display: block;
  align-self: center;
}

.brand__name {
  position: relative;
}

.brand__version {
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 500;
  color: var(--muted);
  padding: 2px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  letter-spacing: 0.05em;
}

.nav__right {
  display: flex;
  align-items: center;
  gap: 18px;
}

.nav__links {
  display: flex;
  align-items: center;
  gap: 22px;
  font-size: 0.9rem;
}

.nav__links a {
  color: var(--muted);
  font-weight: 400;
}

.nav__links a:hover {
  color: var(--text-strong);
  border-bottom-color: var(--text-strong);
}

.nav__github {
  display: inline-flex;
  padding: 4px;
  border-radius: 6px;
}

.nav__github:hover {
  border-bottom-color: transparent !important;
  color: var(--text-strong);
}

@media (max-width: 720px) {
  .nav__pill {
    display: none;
  }

  .brand__version {
    display: none;
  }

  .nav__links {
    gap: 16px;
  }
}
</style>
