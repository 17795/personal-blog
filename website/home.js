(() => {
  let last = -1
  async function setupSidebar(hiddenTags) {
    const sidebar = document.querySelector('.sidebar.right')
    if (!sidebar || sidebar.querySelector('.tag-cloud')) return
    // Quartz reads these options lazily when the graph enters the viewport.
    for (const graph of sidebar.querySelectorAll('.graph-container, .global-graph-container')) {
      const options = JSON.parse(graph.dataset.cfg)
      graph.dataset.cfg = JSON.stringify({ ...options, depth: -1, removeTags: [...new Set([...options.removeTags, ...hiddenTags])], enableRadial: true, scale: .9 })
    }
    const cloud = document.createElement('section')
    cloud.className = 'tag-cloud'
    sidebar.append(cloud)
    const pages = await fetchData
    const counts = new Map()
    for (const page of Object.values(pages)) {
      for (const tag of new Set(page.tags)) {
        if (!hiddenTags.includes(tag) && Object.hasOwn(pages, `tags/${tag}`)) {
          counts.set(tag, (counts.get(tag) ?? 0) + 1)
        }
      }
    }
    if (!counts.size) return
    const heading = document.createElement('h3')
    heading.textContent = '标签云'
    const links = document.createElement('div')
    const max = Math.max(2, ...counts.values())
    for (const [tag, count] of [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))) {
      const link = document.createElement('a')
      link.href = '/tags/' + tag.split('/').map(encodeURIComponent).join('/')
      link.textContent = tag
      link.title = `${count} 篇文章`
      link.style.setProperty('--weight', Math.log(count) / Math.log(max))
      links.append(link)
    }
    cloud.append(heading, links)
  }
  function init() {
    const home = document.querySelector('.moonlit-home')
    if (!home) return
    setupSidebar(JSON.parse(home.dataset.hiddenTags || '[]'))
    const button = home.querySelector('.next-verse')
    if (button.onclick) return
    const quotes = [...home.querySelectorAll('.verse > div')]
    // Move only the control, leaving the three-line quote frame in place.
    const placement = new ResizeObserver(([entry]) => {
      const frame = entry.target.parentElement.clientHeight
      const gap = Math.max(0, (frame - entry.contentRect.height) / 2)
      button.style.setProperty('--unused-space', `${gap}px`)
    })
    function next() {
      const options = quotes.filter((_, i) => i !== last)
      const quote = options[Math.floor(Math.random() * options.length)]
      if (!quote) return
      last = quotes.indexOf(quote)
      for (const item of quotes) item.hidden = item !== quote
      placement.disconnect()
      placement.observe(quote.querySelector('span'))
    }
    next()
    button.disabled = quotes.length < 2
    for (const item of quotes) {
      const label = item.querySelector('span')
      label.onkeydown = e => {
        if (e.key === 'Escape') item.classList.add('dismissed')
      }
      label.onfocus = label.onpointerenter = () => item.classList.remove('dismissed')
      label.onclick = () => label.focus({ preventScroll: true })
    }
    button.onclick = next
  }
  document.addEventListener('nav', init)
  init()
})()
