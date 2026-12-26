import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extract } from 'tar'
import { cli, quartz, run } from './quartz.ts'

const { commit, version } = JSON.parse(await readFile('quartz.version.json', 'utf8'))
if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid Quartz commit')
console.log(`Quartz ${version} (${commit})`)
const source = await fetch(`https://codeload.github.com/jackyzha0/quartz/tar.gz/${commit}`)
if (!source.ok) throw Error(`Quartz download: HTTP ${source.status}`)
await mkdir('.local', { recursive: true })
const archive = '.local/quartz.tar.gz'
await writeFile(archive, new Uint8Array(await source.arrayBuffer()))
await rm(quartz, { recursive: true, force: true })
await mkdir(quartz)
await extract({ file: archive, cwd: quartz, strip: 1 })
await rm(archive)
const pkg = JSON.parse(await readFile(`${quartz}/package.json`, 'utf8'))
if (`v${pkg.version}` !== version) throw Error('Quartz version mismatch')
const install = [process.env.npm_execpath!, 'ci', '--prefer-offline', '--no-audit', '--no-fund']
try {
  await run([...install, '--maxsockets=4'])
} catch {
  console.warn('Retrying npm ci with a single connection')
  await run([...install, '--maxsockets=1'])
}
// Bundle the theme during setup so Quartz never needs the theme registry at runtime.
const theme = await fetch('https://raw.githubusercontent.com/hungsu/typomagical-obsidian/3.2.5/theme.css')
if (!theme.ok) throw Error(`Typomagical download: HTTP ${theme.status}`)
const css = new Uint8Array(await theme.arrayBuffer())
if (createHash('sha256').update(css).digest('hex') !== 'ff021e6f9f81cf9c8f5486a20a8ebb6f7ab47ffdb21de11b77e8d6bb0a019ef4') {
  throw Error('Typomagical checksum mismatch')
}
await mkdir(`${quartz}/Typomagical`, { recursive: true })
await writeFile(`${quartz}/Typomagical/theme.css`, css)
await copyFile(`${quartz}/quartz/static/icon.png`, `${quartz}/default-icon.png`)

await copyFile('website/quartz.config.yaml', `${quartz}/quartz.config.yaml`)
await cli('plugin', 'install')
