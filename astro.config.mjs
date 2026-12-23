import { satteri } from '@astrojs/markdown-satteri'
import sitemap from '@astrojs/sitemap'
import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'
import { menu } from './src/data/guide.ts'

const slug = (page) => `docs/${page}`.replace(/\/index$/, '')

export default defineConfig({
  site: 'https://lapstream.org',
  devToolbar: { enabled: false },
  // The guide gives its headings anchors, and its images widths, in curly brackets.
  markdown: { processor: satteri({ features: { attributes: true } }) },
  integrations: [
    starlight({
      title: 'Lapstream guide',
      disable404Route: true,
      locales: { root: { label: 'English', lang: 'en-GB' } },
      // Starlight's own say "Lapstream guide", and give the language in a form Open Graph doesn't use.
      head: [
        { tag: 'meta', attrs: { property: 'og:site_name', content: 'Lapstream' } },
        { tag: 'meta', attrs: { property: 'og:locale', content: 'en_GB' } },
      ],
      customCss: ['./src/styles/docs.css'],
      markdown: { processedDirs: ['./.guide/pages'] },
      sidebar: menu.map(({ label, pages }) => ({ label, items: Object.keys(pages).map(slug) })),
      components: {
        Head: './src/components/docs/Head.astro',
        Header: './src/components/docs/Header.astro',
        Footer: './src/components/docs/Footer.astro',
        MobileMenuFooter: './src/components/docs/MobileMenuFooter.astro',
        PageFrame: './src/components/docs/PageFrame.astro',
        ThemeProvider: './src/components/docs/ThemeProvider.astro',
      },
    }),
    sitemap(),
  ],
})
