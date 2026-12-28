// Checks that every link within the built site goes to a page, and to an anchor that is on it.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const SITE = 'https://lapstream.org'
const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html')).map((file) => file.replaceAll('\\', '/'))
const html = new Map(pages.map((page) => [`/${page.replace(/(^|\/)index\.html$/, '$1')}`, readFileSync(path.join('dist', page), 'utf8')]))
const ids = new Map([...html].map(([page, text]) => [page, new Set([...text.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id))]))

const broken: string[] = []
let count = 0
for (const [page, text] of html) {
  for (const [, href] of text.matchAll(/<a\s[^>]*?href="([^"]*)"/g)) {
    // What is after the # there is a whole track, not an anchor.
    if (href.startsWith('/track/#')) continue
    const { origin, pathname, hash } = new URL(href.replaceAll('&amp;', '&'), SITE + page)
    if (origin !== SITE) continue
    count++
    const anchor = decodeURIComponent(hash.slice(1))
    const found = html.has(pathname) ? !anchor || ids.get(pathname)!.has(anchor) : !pathname.endsWith('/') && existsSync(path.join('dist', pathname))
    if (!found) broken.push(`${page} links to ${href}`)
  }
}
console.log(`${count} links in ${html.size} pages, ${broken.length} broken`)
if (broken.length) {
  console.error(broken.join('\n'))
  process.exitCode = 1
}
