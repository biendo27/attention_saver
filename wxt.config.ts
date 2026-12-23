import { defineConfig } from 'wxt'
import { sites } from './src/feeds/catalog'
import { originsFor, weatherOrigins } from './src/core/protocol'

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: {
    name: 'Attention',
    minimum_chrome_version: '120',
    permissions: ['storage', 'alarms', 'scripting', 'search'],
    optional_host_permissions: [...sites.flatMap(originsFor), ...weatherOrigins],
    action: { default_title: 'Attention' },
    content_security_policy: {
      extension_pages:
        "script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com https://biendo27.github.io/attention_saver/photos/",
    },
  },
})
