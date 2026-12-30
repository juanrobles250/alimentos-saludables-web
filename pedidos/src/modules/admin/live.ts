// Actualización automática del panel.
// Una sola conexión en tiempo real con la base: cuando cambia algo (entra un pedido, se carga un encargo,
// una venta…) se avisa con el evento "as-db-change" y cada pantalla recarga solo lo suyo.
// Si el tiempo real no está disponible, se consulta cada 5 segundos (solo con la pestaña a la vista).
import { useEffect } from 'react'
import { db } from '../../data'

export const DB_CHANGE = 'as-db-change'
/** Tabla que cambió, o "*" cuando es la consulta periódica (sin tiempo real) */
export type DbChange = CustomEvent<{ table: string }>

const TABLES = ['orders', 'encargos', 'customers', 'fin_movements', 'fin_cash_days', 'settings', 'menus', 'categories', 'tags', 'sides']
const POLL_MS = 5_000

const emit = (table: string) => window.dispatchEvent(new CustomEvent(DB_CHANGE, { detail: { table } }))

/** Escuchar cambios: devuelve la función para dejar de escuchar */
export function onDbChange(fn: (table: string) => void) {
  const h = (e: Event) => fn((e as DbChange).detail.table)
  window.addEventListener(DB_CHANGE, h)
  return () => window.removeEventListener(DB_CHANGE, h)
}

/** Se usa una vez, en el panel */
export function useLiveUpdates() {
  useEffect(() => {
    const sub = db.subscribe?.(TABLES, emit)
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !sub?.isLive()) emit('*')
    }, POLL_MS)
    // Al volver a la pestaña, ponerse al día enseguida
    const onVis = () => { if (document.visibilityState === 'visible') emit('*') }
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', onVis); sub?.stop() }
  }, [])
}
