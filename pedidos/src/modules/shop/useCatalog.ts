import { useCallback, useEffect, useState } from 'react'
import { publicDb as db } from '../../data/public'
import type { Catalog } from '../../lib/types'

const CACHE = 'as-catalog-cache-v1'

/** Carga el catálogo público. Muestra al instante la última copia guardada y la actualiza. */
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(() => {
    try { const c = localStorage.getItem(CACHE); return c ? (JSON.parse(c) as Catalog) : null } catch { return null }
  })
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const c = await db.loadPublic()
      setCatalog(c); setError(null)
      try { localStorage.setItem(CACHE, JSON.stringify(c)) } catch { /* nada */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el menú.')
    }
  }, [])

  useEffect(() => { void reload() }, [reload])
  // Se actualiza solo (menú, precios, abierto/cerrado): cada 30 segundos con la página a la vista y al volver a ella
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') void reload() }
    const t = window.setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [reload])
  return { catalog, error, reload }
}
