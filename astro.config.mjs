import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

// TODO: set `site` to the live domain. Canonical links and the sitemap are left out until it is.
const site = undefined

export default defineConfig({
  site,
  devToolbar: { enabled: false },
  integrations: site ? [sitemap()] : [],
})
