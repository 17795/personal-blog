import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import AdmZip from 'adm-zip'

type Asset = { name: string, url: string }

export async function releaseInfo() {
  const { NOTES_REPO, GITHUB_TOKEN, NOTES_RELEASE = 'latest' } = process.env
  if (!NOTES_REPO || !GITHUB_TOKEN) throw Error('Set NOTES_REPO and GITHUB_TOKEN for Release builds')
  const tag = NOTES_RELEASE === 'latest' ? 'latest' : `tags/${encodeURIComponent(NOTES_RELEASE)}`
  async function get(url: string, accept: string) {
    if (new URL(url).origin !== 'https://api.github.com') throw Error('Unexpected API URL')
    const r = await fetch(url, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: accept }, signal: AbortSignal.timeout(120000) })
    if (!r.ok) throw Error(`GitHub HTTP ${r.status}`)
    return r
  }
  const response = await get(`https://api.github.com/repos/${NOTES_REPO}/releases/${tag}`, 'application/vnd.github+json')
  const release = await response.json() as { id: number, tag_name: string, assets: Asset[] }
  console.log(`Notes ${release.tag_name}`)
  function asset(name: string) {
    const file = release.assets.find(a => a.name === name)
    if (!file) throw Error(`Missing ${name}`)
    return file
  }
  const zip = asset('content.zip')
  const checksum = asset('content.zip.sha256')
  return {
    id: release.id,
    async download() {
      const data = Buffer.from(await (await get(zip.url, 'application/octet-stream')).arrayBuffer())
      const sum = await (await get(checksum.url, 'application/octet-stream')).text()
      verify(data, sum)
      return data
    },
  }
}

function verify(bytes: Buffer, sum: string) {
  if (createHash('sha256').update(bytes).digest('hex') !== sum.trim().split(/\s/)[0].toLowerCase()) {
    throw Error('content.zip SHA-256 mismatch')
  }
}

export async function extractRelease(release: Awaited<ReturnType<typeof releaseInfo>>, dir: string) {
  const data = await release.download()
  for (const entry of new AdmZip(data).getEntries()) {
    if (entry.isDirectory) continue
    const path = resolve(dir, entry.entryName)
    if (!path.startsWith(dir + sep)) throw Error('Invalid ZIP path')
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, entry.getData(), { flag: 'wx' })
  }
}
