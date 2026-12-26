(() => {
  const useDrawer = matchMedia('(max-width: 1200px)')
  const current = () => document.querySelector('dialog.site-drawer[open]')

  function open(button, content) {
    if (current()) return
    // Move the live sidebar so Quartz keeps its graph and event handlers.
    const drawer = document.createElement('dialog')
    drawer.className = 'site-drawer'
    drawer.setAttribute('aria-label', '关联内容')
    const close = button.cloneNode(true)
    close.removeAttribute('aria-haspopup')
    close.removeAttribute('aria-expanded')
    close.setAttribute('aria-label', '关闭关联内容')
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200
    const slide = [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]
    close.onclick = () => {
      drawer.animate(slide, { duration, easing: 'ease', direction: 'reverse' }).onfinish = () => drawer.close()
    }
    drawer.oncancel = event => {
      event.preventDefault()
      if (!drawer.querySelector('.global-graph-outer.active')) close.click()
    }
    drawer.onkeydown = event => {
      if (event.key === 'Escape' && drawer.querySelector('.global-graph-outer.active')) event.preventDefault()
    }
    drawer.onclose = () => {
      drawer.replaceWith(content)
      button.setAttribute('aria-expanded', 'false')
    }
    content.before(drawer)
    drawer.append(close, content)
    button.setAttribute('aria-expanded', 'true')
    drawer.showModal()
    drawer.animate(slide, { duration, easing: 'ease' })
  }

  function init() {
    const toolbar = document.querySelector('#quartz-body .sidebar.left .flex-component')
    const right = document.querySelector('#quartz-body .sidebar.right')
    if (!toolbar || !right?.children.length || toolbar.querySelector('.open-related')) return
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'open-related'
    button.setAttribute('aria-label', '关联内容')
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-expanded', 'false')
    button.innerHTML = '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>'
    button.onclick = () => open(button, right)
    toolbar.append(button)
  }

  useDrawer.addEventListener('change', () => current()?.close())
  // Quartz sets the initial explorer state on navigation, but not on resize.
  matchMedia('(max-width: 800px)').addEventListener('change', ({ matches }) => {
    const explorer = document.querySelector('#quartz-body .sidebar.left .explorer')
    if (!explorer) return
    explorer.classList.toggle('collapsed', matches)
    for (const toggle of explorer.querySelectorAll('.explorer-toggle')) {
      toggle.setAttribute('aria-expanded', String(!matches))
    }
    document.documentElement.classList.remove('mobile-no-scroll')
  })
  document.addEventListener('prenav', () => current()?.close())
  window.addEventListener('pagehide', () => current()?.close())
  document.addEventListener('nav', init)
  init()
})()
