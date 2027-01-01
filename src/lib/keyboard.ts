let stop: (() => void) | undefined
export function startKeyboard(): () => void {
  if (stop) return stop
  const viewport = window.visualViewport, html = document.documentElement
  const update = () => {
    const see = viewport?.height ?? window.innerHeight
    const kb = viewport && Math.abs(viewport.scale - 1) < .01 ? Math.max(0, window.innerHeight - see - viewport.offsetTop) : 0
    html.toggleAttribute('data-kb', kb > 100)
    html.style.setProperty('--kb', `${kb > 100 ? kb : 0}px`)
    html.style.setProperty('--see', `${see}px`)
  }
  viewport?.addEventListener('resize', update); viewport?.addEventListener('scroll', update)
  window.addEventListener('resize', update); update()
  stop = () => {
    viewport?.removeEventListener('resize', update); viewport?.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
    html.removeAttribute('data-kb'); html.style.removeProperty('--kb'); html.style.removeProperty('--see'); stop = undefined
  }
  return stop
}
