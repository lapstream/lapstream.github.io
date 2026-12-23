import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://lapstream.org',
  devToolbar: { enabled: false },
  integrations: [sitemap()],
})
