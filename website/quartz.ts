import { loadQuartzConfig, loadQuartzLayout } from './quartz/plugins/loader/config-loader'
import { visit } from 'unist-util-visit'
import type { Root } from 'hast'
import { cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const config = await loadQuartzConfig()
// In a Git checkout Quartz's glob skips its own static directory under .local/.
if (existsSync('../../.git')) {
  config.plugins.emitters.push({
    name: 'LocalStatic',
    async emit({ argv }) {
      await cp('quartz/static', `${argv.output}/static`, { recursive: true })
      return []
    },
  })
}
config.plugins.transformers.push({
  name: 'ArticleTypography',
  htmlPlugins: () => [() => (tree: Root) => {
    visit(tree, 'element', node => {
      if (node.tagName === 'p') {
        const text = node.children.filter(child => child.type === 'text').map(child => child.value).join('')
        if (/\p{Script=Han}/u.test(text)) node.properties.dataHan = true
      }
      if (node.tagName === 'a' && typeof node.properties.href === 'string'
        && /^https?:\/\//.test(node.properties.href) && node.children.every(child =>
          child.type === 'element' && child.tagName === 'svg')) {
        node.properties.ariaLabel ??= node.properties.href
      }
    })
  }],
})
// Register once, including when the visitor first lands on an article.
config.plugins.transformers.push({
  name: 'SiteScripts',
  externalResources: () => ({ js: ['home', 'drawers'].map(name => ({
    src: `/static/${name}.js`, contentType: 'external' as const, loadTime: 'afterDOMReady' as const, spaPreserve: true,
  })) }),
})
export default config
export const layout = await loadQuartzLayout()

// The graph gets its own index so directory edges don't become backlinks or search results.
function graphPages(pages: Record<string, { title: string, links: string[] }>) {
  const data = { ...pages }
  // An empty string makes Quartz fall back to the slug as the label.
  data.index = { ...pages.index, title: '\u200b', links: [...pages.index.links] }
  for (const slug of Object.keys(data)) {
    if (slug === 'index' || slug.startsWith('tags/')) continue
    const path = slug.replace(/\/index$/, '')
    const slash = path.lastIndexOf('/')
    const parent = slash < 0 ? 'index' : path.slice(0, slash) + '/index'
    if (!Object.hasOwn(data, parent)) continue
    const folder = data[parent]
    if (folder === pages[parent]) data[parent] = { ...folder, links: [...folder.links] }
    if (!data[parent].links.includes(slug)) data[parent].links.push(slug)
  }
  return data
}

// Scope fetchData to the graph script, including its full-screen view.
const graph = layout.defaults.right?.find(component => component.icons?.['graph-global'])
if (!graph?.afterDOMLoaded) throw Error('Quartz graph component missing')
graph.afterDOMLoaded = `((fetchData) => {\n${graph.afterDOMLoaded}\n})(fetchData.then(${graphPages.toString()}));`
