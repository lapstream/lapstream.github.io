// Fetches the user guide from the Lapstream repository, at the release pinned in src/data/guide.ts,
// and turns its pages from VitePress's Markdown into Starlight's. Fetches the track viewer too, which
// src/pages/track.astro uses as it is. Runs before each dev, check and build.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { RELEASE, menu, type GuidePage } from '../src/data/guide.ts'
import { guide, REPO } from '../src/data/links.ts'

const SOURCE = '.guide/source'
const GUIDE_DIR = `${SOURCE}/guide`
// The viewer, and the parts of the app it is made from.
const VIEWER_DIR = 'frontend/viewer'
const VIEWER_PARTS = ['frontend/components/track', 'frontend/lib', 'frontend/styles', 'server/shared']
const OUT = '.guide/pages/docs'
const IMAGE_WIDTH = 690 // The guide's column, for the images that don't give a width.
const CALLOUTS: Record<string, string> = { info: 'note', tip: 'tip', warning: 'caution', danger: 'danger' }

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const fetched = () => existsSync(`${SOURCE}/${VIEWER_DIR}`) && git('-C', SOURCE, 'rev-parse', 'HEAD') === RELEASE.commit

function fetchGuide() {
  if (fetched()) return
  console.log(`Fetching the guide from Lapstream ${RELEASE.tag}`)
  rmSync(SOURCE, { recursive: true, force: true })
  git('-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth=1', '--filter=blob:none', '--sparse', `--branch=${RELEASE.tag}`, REPO, SOURCE)
  git('-C', SOURCE, 'sparse-checkout', 'set', 'guide', VIEWER_DIR, ...VIEWER_PARTS)
  if (!existsSync(`${SOURCE}/${VIEWER_DIR}`)) throw new Error(`Lapstream ${RELEASE.tag} has no track viewer, which the page at /track/ needs.`)
  // A tag can be moved, and what it points at is published as it is.
  if (!fetched()) throw new Error(`Lapstream's ${RELEASE.tag} isn't commit ${RELEASE.commit}, as src/data/guide.ts says it is.`)
}

const descriptions = new Map(menu.flatMap(({ pages }) => Object.entries(pages) as [GuidePage, string][]))
const isPage = (page: string): page is GuidePage => descriptions.has(page as GuidePage)

function checkMenu() {
  const files = readdirSync(GUIDE_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.md') && file !== 'index.md')
    .map((file) => file.replaceAll('\\', '/').slice(0, -3))
  const missing = [...files.filter((file) => !isPage(file)), ...[...descriptions.keys()].filter((page) => !files.includes(page))]
  if (missing.length) throw new Error(`The guide and the menu in src/data/guide.ts don't match: ${missing.join(', ')}`)
}

// JSON strings are YAML too, whatever quotes the text has in it.
const frontmatter = (values: Record<string, string>) => `---\n${Object.entries(values).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n\n`

function link(from: GuidePage, target: string) {
  if (/^(https?:|#)/.test(target)) return target
  const [file, anchor] = target.split('#')
  const page = path.posix.join(file.startsWith('/') ? '.' : path.posix.dirname(from), file.replace(/^\//, '')) + (file.endsWith('/') ? 'index' : '')
  if (!isPage(page)) throw new Error(`${from}.md links to ${target}, which isn't a page of the guide`)
  return guide(page) + (anchor ? `#${anchor}` : '')
}

function image(from: GuidePage, alt: string, file: string, width: string | undefined) {
  const src = path.posix.relative(path.posix.dirname(`${OUT}/${from}`), `${GUIDE_DIR}/public${file}`)
  return `![${alt}](${src})` + (file.endsWith('.svg') ? '' : `{width=${width ?? IMAGE_WIDTH} layout=constrained}`)
}

function convert(page: GuidePage) {
  const source = readFileSync(`${GUIDE_DIR}/${page}.md`, 'utf8').replaceAll('\r\n', '\n')
  const title = source.match(/^# (.+)\n/)?.[1].replaceAll("'", '’') // As the Markdown engine does in the text.
  if (!title) throw new Error(`${page}.md doesn't start with its title`)
  const body = source
    .replace(/^# .+\n+/, '')
    .replace(/^::: *(\w+) +(.+)$/gm, (_, kind, heading) => `:::${CALLOUTS[kind]}[${heading}]`)
    .replace(/!\[([^\]]*)\]\((\/images\/[^)]+)\)(?:\{width=(\d+)\})?/g, (_, alt, file, width) => image(page, alt, file, width))
    .replace(/(?<!!\[[^\]]*)\]\(([^)\s]+)\)/g, (_, target) => `](${link(page, target)})`)
  const text = frontmatter({
    title,
    description: descriptions.get(page)!,
    editUrl: `${REPO}/edit/master/guide/${page}.md`,
  }) + body
  write(`${page}.md`, text)
  return title
}

function write(file: string, text: string) {
  mkdirSync(path.dirname(`${OUT}/${file}`), { recursive: true })
  writeFileSync(`${OUT}/${file}`, text)
}

fetchGuide()
checkMenu()
rmSync(OUT, { recursive: true, force: true })
const titles = new Map([...descriptions.keys()].map((page) => [page, convert(page)]))

const contents = menu.map(({ label, pages }) => `## ${label}\n\n` + (Object.keys(pages) as GuidePage[])
  .map((page) => `- [${titles.get(page)}](${guide(page)})\\\n  ${descriptions.get(page)}`).join('\n'))
write('index.md', frontmatter({
  title: 'Lapstream user guide',
  description: 'How to run a drone-racing event with Lapstream: set up a format, connect a timer, run the races, and put live graphics on your stream.',
}) + `How to set up a format, time the races, and put the results on screen. This is the guide for Lapstream ${RELEASE.tag.slice(1)}; it is also built into the app, so you can read it at a venue with no internet.

If you are new to Lapstream, start with [${titles.get('tutorial/index')}](${guide('tutorial/index')}).

${contents.join('\n\n')}
`)
console.log(`The guide from Lapstream ${RELEASE.tag}: ${titles.size} pages`)
