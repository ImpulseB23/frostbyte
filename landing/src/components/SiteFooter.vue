<script setup lang="ts"></script>

<template>
  <footer class="footer">
    <div class="shell footer__shell">
      <div class="footer__brand">
        <img src="/logo.svg" alt="" width="20" height="20" />
        <span>frostbyte</span>
        <span class="footer__sep">·</span>
        <span class="footer__copy">© 2026</span>
      </div>
      <nav class="footer__links" aria-label="footer">
        <a href="https://github.com/ImpulseB23/frostbyte">github</a>
        <a href="https://github.com/ImpulseB23/frostbyte/blob/main/LICENSE">gpl-3.0</a>
        <a href="https://github.com/ImpulseB23/frostbyte/blob/main/SECURITY.md">security</a>
        <a href="https://github.com/ImpulseB23/frostbyte/blob/main/CODE_OF_CONDUCT.md">conduct</a>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  margin-top: auto;
  border-top: 1px solid var(--border);
  background: var(--bg-sunken);
}

.footer__shell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 30px;
  padding-bottom: 56px;
}

.footer__brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-display);
  font-size: 0.95rem;
  color: var(--text);
  font-weight: 500;
}

.footer__sep {
  color: var(--border-strong);
}

.footer__copy {
  color: var(--muted);
  font-size: 0.85rem;
  font-family: var(--font-mono);
}

.footer__links {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.footer__links a {
  color: var(--muted);
}

.footer__links a:hover {
  color: var(--text-strong);
  border-bottom-color: var(--text-strong);
}
</style>
