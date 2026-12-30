// Versiones nuevas de la web.
// Cada vez que se publica una actualización, los archivos de la versión anterior dejan de existir.
// Una pestaña que quedó abierta desde antes puede pedir esos archivos y quedarse sin diseño o sin cargar.
// Acá: si pasa eso, la página se recarga sola (una vez); y el panel puede avisar que hay versión nueva.

const KEY = 'as-stale-reload'

/** Recarga la página, pero no más de una vez cada 30 segundos (para no quedar en un bucle) */
export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0)
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch { /* sin sessionStorage: recarga igual */ }
  window.location.reload()
}

/** Se llama una sola vez al arrancar */
export function installStaleGuards() {
  // Vite avisa cuando no pudo cargar una parte de la web (por ejemplo el panel o sus estilos)
  window.addEventListener('vite:preloadError', (ev) => { ev.preventDefault(); reloadOnce() })
  // Un archivo de estilos que no se pudo bajar: se vuelve a pedir salteando la copia guardada del navegador
  // (si quedó guardado un "no existe", recargar no alcanza). Un archivo de código: recargar.
  window.addEventListener('error', (ev) => {
    const el = ev.target as HTMLElement | null
    if (el instanceof HTMLLinkElement && el.href.includes('/assets/')) refetchStyles(el)
    else if (el instanceof HTMLScriptElement && el.src.includes('/assets/')) reloadOnce()
  }, true)
  // Si al terminar de cargar no están los estilos de la marca, se vuelven a pedir todos
  window.addEventListener('load', () => {
    if (getComputedStyle(document.documentElement).getPropertyValue('--verde').trim()) return
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]').forEach(refetchStyles)
  })
}

/** Pide otra vez un archivo de estilos con una marca nueva en la dirección (así el navegador no usa lo guardado) */
function refetchStyles(link: HTMLLinkElement) {
  if (link.dataset.retried) return
  const copy = link.cloneNode() as HTMLLinkElement
  copy.dataset.retried = '1'
  copy.href = `${link.href.split('?')[0]}?r=${Date.now()}`
  copy.onload = () => link.remove()
  link.after(copy)
}

/** Nombre del archivo principal de esta versión ("index-AbC123.js"); null en modo desarrollo */
function buildOf(html: string) { return html.match(/\/assets\/(index-[\w-]+\.js)/)?.[1] ?? null }
export function currentBuild() {
  const s = [...document.querySelectorAll<HTMLScriptElement>('script[src*="/assets/index-"]')][0]
  return s ? buildOf(s.outerHTML) : null
}

/** ¿Hay una versión publicada más nueva que la que está abierta? */
export async function hasNewVersion() {
  const mine = currentBuild()
  if (!mine) return false
  try {
    const res = await fetch(`/?v=${Date.now()}`, { cache: 'no-store' })
    const latest = buildOf(await res.text())
    return !!latest && latest !== mine
  } catch { return false }
}
