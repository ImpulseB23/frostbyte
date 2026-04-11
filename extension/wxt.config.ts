import { defineConfig } from 'wxt'

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: 'frostbyte',
    description:
      'Watch parties in lockstep across Netflix, YouTube, Disney+, Twitch and more.',
    permissions: ['storage', 'tabs', 'scripting', 'alarms'],
    host_permissions: ['*://*.youtube.com/*'],
    action: {
      default_title: 'frostbyte',
    },
  },
})
