import { docsSchema } from '@astrojs/starlight/schema'
import { glob } from 'astro/loaders'
import { defineCollection } from 'astro:content'

export const collections = {
  // Written by scripts/guide.ts.
  docs: defineCollection({ loader: glob({ base: './.guide/pages', pattern: '**/*.md' }), schema: docsSchema() }),
}
