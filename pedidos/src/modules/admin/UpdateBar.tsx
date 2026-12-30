// Aviso "Hay una versión nueva": se fija cada 5 minutos y al volver a la pestaña.
// Así nadie queda usando una versión vieja del panel por tenerlo abierto todo el día.
import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { hasNewVersion } from '../../lib/freshness'

export function UpdateBar() {
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    let off = false
    const check = () => { if (document.visibilityState === 'visible') void hasNewVersion().then((n) => { if (!off && n) setFresh(true) }) }
    const t = window.setInterval(check, 5 * 60_000)
    document.addEventListener('visibilitychange', check)
    check()
    return () => { off = true; window.clearInterval(t); document.removeEventListener('visibilitychange', check) }
  }, [])
  if (!fresh) return null
  return (
    <button className="update-bar" onClick={() => window.location.reload()}>
      <Icon name="info" size={20} /><span className="grow"><b>Hay una versión nueva del panel</b><small>Tocá acá para actualizar</small></span><Icon name="adelante" />
    </button>
  )
}
