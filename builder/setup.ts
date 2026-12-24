import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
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
// Image builds only need the shared plugin list. Site files are mounted at runtime.
await copyFile('website/quartz.config.yaml', `${quartz}/quartz.config.yaml`)
await cli('plugin', 'install')
