// "Instalar en el celular": el panel queda con su ícono en la pantalla del teléfono y abre a pantalla completa.
// En Android/Chrome usa el aviso del navegador; en iPhone explica los 2 pasos (Safari no deja hacerlo con un botón).
import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const w = window as unknown as { __installPrompt?: PromptEvent | null }

/** Ya está abierto como app instalada */
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true

export function InstallApp({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  const [, setCanPrompt] = useState(!!w.__installPrompt) // re-dibuja cuando el navegador ofrece instalar
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const on = () => setCanPrompt(true)
    window.addEventListener('as-installable', on)
    return () => window.removeEventListener('as-installable', on)
  }, [])
  if (isInstalled()) return null
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  async function install() {
    const p = w.__installPrompt
    if (p) {
      await p.prompt()
      await p.userChoice.catch(() => null)
      w.__installPrompt = null; setCanPrompt(false); onDone?.()
    } else setHelp(true)
  }
  return (
    <>
      <button className={className} onClick={() => void install()}><Icon name="estrella" />Instalar en el celular</button>
      {help && (
        <div className="sheet-backdrop" onClick={() => setHelp(false)}>
          <div className="sheet bpaysheet" role="dialog" aria-modal="true" aria-labelledby="ia-t" onClick={(ev) => ev.stopPropagation()}>
            <h2 id="ia-t">Instalar el panel</h2>
            {ios ? (
              <ol className="install-steps">
                <li>Abrí esta página en <b>Safari</b>.</li>
                <li>Tocá el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li>
                <li>Elegí <b>Agregar a pantalla de inicio</b> y tocá <b>Agregar</b>.</li>
              </ol>
            ) : (
              <ol className="install-steps">
                <li>Abrí esta página en <b>Chrome</b>.</li>
                <li>Tocá los <b>tres puntitos ⋮</b> de arriba a la derecha.</li>
                <li>Elegí <b>Instalar app</b> (o <b>Agregar a la pantalla principal</b>).</li>
              </ol>
            )}
            <p className="muted small">Queda un ícono "Panel" en el teléfono que abre directo acá, sin la barra del navegador.</p>
            <button className="bbig" onClick={() => setHelp(false)}>Entendido</button>
          </div>
        </div>
      )}
    </>
  )
}
