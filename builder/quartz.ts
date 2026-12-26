import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, cp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parse, stringify } from 'yaml'

export const quartz = resolve('.local/quartz')

async function installFonts() {
  const source = resolve('node_modules/lxgw-wenkai-webfont')
  const target = `${quartz}/quartz/static/wenkai`
  await cp(source, target, {
    recursive: true,
    filter: path => path === source || path === resolve(source, 'files') ||
      /(?:OFL\.txt|LICENSE|lxgwwenkai-(regular|bold)-subset-\d+\.woff2)$/.test(path),
  })
  // Older WenKai installations ship Medium as their heaviest face.
  const localFaces = {
    regular: ['LXGWWenKai-Regular', 'LXGW WenKai Regular', 'LXGW WenKai', '霞鹜文楷 Regular'],
    bold: ['LXGWWenKai-Bold', 'LXGW WenKai Bold', 'LXGWWenKai-Medium', 'LXGW WenKai Medium'],
  }
  const styles = await Promise.all(Object.entries(localFaces).map(async ([weight, names]) => {
    const css = await readFile(`${source}/lxgwwenkai-${weight}.css`, 'utf8')
    const local = names.map(name => `local("${name}")`).join(', ')
    return css.replaceAll('src: url(', `src: ${local}, url(`)
      .replaceAll('./files/', '/static/wenkai/files/')
  }))
  await writeFile(`${quartz}/quartz/styles/_wenkai.scss`, styles.join('\n'))
}

let fonts: Promise<void> | undefined

export async function configure(siteDir: string) {
  const site = parse(await readFile(`${siteDir}/config.yaml`, 'utf8'))
  const { pageTitle, baseUrl, footer = '', ignorePatterns = [], hiddenTags = [], illustrationAlt = '' } = site
  const { homeTitle = pageTitle, homeDescription = '', illustrationLink } = site
  if (illustrationLink != null) {
    const { url, label, x, y } = illustrationLink
    if (typeof url !== 'string' || !URL.canParse(url) || new URL(url).protocol !== 'https:' ||
        typeof label !== 'string' || !label.trim() ||
        ![x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) {
      throw Error('Invalid illustrationLink in site/config.yaml')
    }
  }
  if (![pageTitle, baseUrl, homeTitle].every(s => typeof s === 'string' && s.trim()) ||
      ![footer, illustrationAlt, homeDescription].every(s => typeof s === 'string') ||
      ![ignorePatterns, hiddenTags].every(a => Array.isArray(a) && a.every(s => typeof s === 'string'))) {
    throw Error('Invalid site/config.yaml, see site.example/config.yaml')
  }
  const config = parse(await readFile('website/quartz.config.yaml', 'utf8'))
  Object.assign(config.configuration, { pageTitle, baseUrl, ignorePatterns })
  config.plugins.find((p: { source: string }) => p.source === '@quartz-community/footer').options.message = footer
  await (fonts ??= installFonts())
  await writeFile(`${quartz}/quartz.config.yaml`, stringify(config))
  await copyFile('website/custom.scss', `${quartz}/quartz/styles/custom.scss`)
  await copyFile('website/quartz.ts', `${quartz}/quartz.ts`)
  await copyFile('website/home.js', `${quartz}/quartz/static/home.js`)
  await copyFile('website/drawers.js', `${quartz}/quartz/static/drawers.js`)
  await copyFile(`${siteDir}/illustration.svg`, `${quartz}/quartz/static/moon.svg`)
  const icon = `${siteDir}/icon.png`
  await copyFile(existsSync(icon) ? icon : `${quartz}/default-icon.png`, `${quartz}/quartz/static/icon.png`)
  const home = { title: homeTitle.trim(), description: homeDescription.trim() || undefined }
  return { siteDir, home, illustrationLink, illustrationAlt: String(illustrationAlt), hiddenTags: hiddenTags as string[] }
}

export function run(args: string[]) {
  const env = { ...process.env }
  delete env.GITHUB_TOKEN
  return new Promise<void>((done, fail) => {
    const child = spawn(process.execPath, args, { cwd: quartz, env, stdio: 'inherit' })
    child.on('error', fail)
    child.on('exit', code => code === 0 ? done() : fail(new Error(`${args[0]} exited ${code}`)))
  })
}

export const cli = (...args: string[]) => run(['quartz/bootstrap-cli.mjs', ...args])
