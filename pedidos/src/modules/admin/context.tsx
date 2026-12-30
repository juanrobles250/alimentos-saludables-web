// Estado compartido del panel: catálogo completo, avisos y confirmaciones.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { Toast } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { onDbChange } from './live'
import type { Role } from '../../lib/finance'
import type { Catalog } from '../../lib/types'

interface Confirm { title: string; body?: string; yes: string; danger?: boolean; resolve: (ok: boolean) => void }

interface AdminApi {
  catalog: Catalog | null
  /** owner: ve todo · staff: en finanzas solo carga y ve el día */
  role: Role
  /** Correo de quien está conectado */
  me: string | null
  /** Nombre para mostrar de un correo (Isabel, Juan…); si no tiene nombre cargado, la parte antes de la @ */
  nameOf(email?: string | null): string
  reload(): Promise<void>
  /** Ejecuta una acción de guardado mostrando "Guardado" o el error en palabras simples */
  run(action: () => Promise<unknown>, okMsg?: string): Promise<boolean>
  notify(msg: string, kind?: 'ok' | 'error'): void
  confirm(opts: Omit<Confirm, 'resolve'>): Promise<boolean>
}

const Ctx = createContext<AdminApi | null>(null)

export function AdminProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [role, setRole] = useState<Role>('owner')
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    db.myRole().then(setRole).catch(() => setRole('owner'))
    db.myEmail().then(setMe).catch(() => setMe(null))
  }, [])
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'error'; n: number } | null>(null)
  const [ask, setAsk] = useState<Confirm | null>(null)

  const notify = useCallback((msg: string, kind: 'ok' | 'error' = 'ok') => setToast({ msg, kind, n: Date.now() }), [])
  const reload = useCallback(async () => {
    try { setCatalog(await db.loadAdmin()) } catch (e) { notify(friendly(e), 'error') }
  }, [notify])
  useEffect(() => { void reload() }, [reload])
  // Si alguien cambia el menú o la configuración desde otro celular, se actualiza solo
  useEffect(() => {
    const MENU_TABLES = new Set(['menus', 'settings', 'categories', 'tags', 'sides'])
    let t = 0
    const off = onDbChange((table) => {
      if (!MENU_TABLES.has(table)) return
      window.clearTimeout(t)
      t = window.setTimeout(() => { void db.loadAdmin().then(setCatalog).catch(() => { /* reintenta en el próximo cambio */ }) }, 400)
    })
    return () => { off(); window.clearTimeout(t) }
  }, [])

  const run = useCallback(async (action: () => Promise<unknown>, okMsg = 'Guardado') => {
    try {
      await action(); await reload(); notify(okMsg); return true
    } catch (e) { notify(friendly(e), 'error'); return false }
  }, [reload, notify])

  const nameOf = useCallback((email?: string | null) => {
    if (!email) return ''
    const hit = catalog?.settings.panelUsers?.find((u) => u.email.toLowerCase() === email.toLowerCase())
    return hit?.name || email.split('@')[0]
  }, [catalog])

  const confirm = useCallback((opts: Omit<Confirm, 'resolve'>) => new Promise<boolean>((resolve) => setAsk({ ...opts, resolve })), [])
  const close = (ok: boolean) => { ask?.resolve(ok); setAsk(null) }

  return (
    <Ctx.Provider value={{ catalog, role, me, nameOf, reload, run, notify, confirm }}>
      {children}
      {toast && <Toast key={toast.n} msg={toast.msg} kind={toast.kind} onDone={() => setToast(null)} />}
      {ask && (
        <div className="sheet-backdrop" onClick={() => close(false)}>
          <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-t" onClick={(e) => e.stopPropagation()}>
            <Icon name={ask.danger ? 'info' : 'ayuda'} size={40} className={ask.danger ? 'danger-ic' : 'ok-ic'} />
            <h2 id="cf-t">{ask.title}</h2>
            {ask.body && <p>{ask.body}</p>}
            <div className="confirm-actions">
              <button className="btn ghost lg" onClick={() => close(false)} autoFocus>No, volver</button>
              <button className={`btn lg ${ask.danger ? 'danger' : ''}`} onClick={() => close(true)}>{ask.yes}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdmin() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAdmin fuera de AdminProvider')
  return c
}

// eslint-disable-next-line react-refresh/only-export-components
export function friendly(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  if (/fetch|network|Failed to/i.test(m)) return 'No hay conexión a internet. Probá de nuevo en un momento.'
  if (/JWT|session|auth/i.test(m)) return 'Se cerró la sesión. Volvé a entrar.'
  if (/row-level|permission|policy/i.test(m)) return 'No tenés permiso para hacer esto. Volvé a entrar.'
  if (/quota|storage|exceeded/i.test(m)) return 'No hay más espacio para fotos. Borrá fotos viejas o avisale a quien armó la web.'
  return m || 'Algo salió mal. Probá de nuevo.'
}
