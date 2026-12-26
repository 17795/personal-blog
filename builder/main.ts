import { existsSync, watch } from 'node:fs'
import { access, cp, mkdir, mkdtempDisposable, readFile, readdir, rename, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { Cron } from 'croner'
import { stringify } from 'yaml'
import { extractRelease, releaseInfo } from './notes.ts'
import { cli, configure, quartz } from './quartz.ts'

const [, , mode, input] = process.argv
const scheduled = mode === 'schedule'
const preview = mode === 'dev'
const localNotes = resolve(input || '.local/notes')
const output = scheduled && process.env.BLOG_CONTAINER === '1' ? '/output' : resolve('.local/public')
let lastReleaseId: number | undefined

async function renderHome(path: string, site: Awaited<ReturnType<typeof configure>>) {
  const template = await readFile('website/index.md', 'utf8')
  const quotes: { text: string, author: string, source: string }[] =
    JSON.parse(await readFile(`${site.siteDir}/quotes.json`, 'utf8'))
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const items = quotes.map(({ text, author, source }, i) => {
    const quote = /\p{Script=Han}/u.test(text) ? `「${text}」` : `“${text}”`
    return `<div${i ? ' hidden' : ''}><span tabindex="0" aria-describedby="source-${i}">${escape(quote)}</span>` +
      `<cite id="source-${i}" role="tooltip">${escape(author)}《${escape(source)}》</cite></div>`
  })
  const link = site.illustrationLink
  const hotspot = link
    ? `<a class="scene-link" href="${escape(link.url)}" aria-label="${escape(link.label)}" rel="nofollow noreferrer" style="left:${link.x}%;top:${link.y}%"></a>`
    : ''
  const body = template
    .replace('<!-- illustration-link -->', () => hotspot)
    .replace('{{hiddenTags}}', () => escape(JSON.stringify(site.hiddenTags)))
    .replace('{{illustrationAlt}}', () => escape(site.illustrationAlt))
    .replace('<!-- quotes -->', () => items.join('\n'))
  await writeFile(path, `---\n${stringify(site.home)}---\n\n${body}`)
}

async function build() {
  const release = scheduled ? await releaseInfo() : undefined
  if (release && release.id === lastReleaseId) {
    console.log('Release unchanged, skipping download and build')
    return
  }
  // Quartz skips source files under Git-ignored directories such as .local/.
  await using temp = await mkdtempDisposable(join(tmpdir(), 'blog-notes-'))
  const source = join(temp.path, 'notes')
  const siteDir = join(release ? temp.path : localNotes, 'site')
  await mkdir(source)
  if (release) {
    await extractRelease(release, source)
    // Keep the reserved directory outside Quartz's content and asset scans.
    await rename(join(source, 'site'), siteDir)
  } else {
    if (localNotes === output || localNotes.startsWith(output + sep) || output.startsWith(localNotes + sep)) {
      throw Error('Use separate notes and output directories')
    }
    await cp(localNotes, source, { recursive: true, filter: path => path !== siteDir })
  }
  const settings = await configure(siteDir)
  const home = `${source}/index.md`
  if (!existsSync(home)) await renderHome(home, settings)
  const dir = source.split(sep).join('/')
  if (preview) {
    const watchers = ['website', siteDir].map(dir => watch(dir, () => {
      configure(siteDir).then(config => !existsSync(join(localNotes, 'index.md')) ? renderHome(home, config) : undefined).catch(console.error)
    }))
    // In a Git checkout Quartz ignores incremental changes under .local/.
    // Trigger its config watcher once after a batch of edits.
    let refresh: NodeJS.Timeout | undefined
    async function syncNote(file: string) {
      const from = join(localNotes, file)
      const to = join(source, file)
      if (existsSync(from)) await cp(from, to, { recursive: true })
      else if (file === 'index.md') await renderHome(home, await configure(siteDir))
      else await rm(to, { recursive: true, force: true })
      clearTimeout(refresh)
      refresh = setTimeout(() => {
        const now = new Date()
        utimes(`${quartz}/quartz.config.yaml`, now, now).catch(console.error)
      }, 200)
    }
    watchers.push(watch(localNotes, { recursive: true }, (_, file) => {
      if (file && file !== 'site' && !file.startsWith('site' + sep)) syncNote(file).catch(console.error)
    }))
    try { await cli('build', '-d', dir, '--serve') } finally { watchers.forEach(w => w.close()) }
    return
  }
  await cli('build', '-d', dir)
  const site = `${quartz}/public`
  await access(`${site}/index.html`)
  await mkdir(output, { recursive: true })
  for (const name of await readdir(output)) await rm(`${output}/${name}`, { recursive: true, force: true })
  await cp(site, output, { recursive: true })
  if (release) lastReleaseId = release.id
  console.log(`Built ${output}`)
}

if (scheduled) {
  async function update() {
    try { await build() } catch (e) { console.error(e) }
  }
  await update()
  new Cron(process.env.CRON ?? '0 4 * * *', { protect: true, timezone: process.env.TZ ?? 'Asia/Shanghai' }, update)
} else {
  await build()
}
