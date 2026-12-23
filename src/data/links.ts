import type { GuidePage } from './guide.ts'

export const REPO = 'https://github.com/lapstream/lapstream'
export const DOWNLOAD = `${REPO}/releases`

export const GUIDE = '/docs/'
export const guide = (page: GuidePage) => `${GUIDE}${page.replace(/index$/, '')}`.replace(/\/?$/, '/')

export const nav = [
  { text: 'Guide', href: GUIDE },
  { text: 'GitHub', href: REPO },
  { text: 'Download', href: DOWNLOAD },
]
