// Estado del módulo de finanzas: listas, movimientos y guardado con sus reglas.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { db, newId } from '../../data'
import { byDeliveryOrder, type Customer, type Encargo } from '../../lib/encargos'
import {
  FIN, todayISO, type Account, type CashDay, type FinCategory, type Fixed, type Movement, type Person, type Supplier,
} from '../../lib/finance'
import { friendly, useAdmin } from '../admin/context'
import { onDbChange } from '../admin/live'

interface FinApi {
  ready: boolean
  today: string
  accounts: Account[]
  cats: FinCategory[]
  people: Person[]
  suppliers: Supplier[]
  fixed: Fixed[]
  movs: Movement[]
  cashDays: CashDay[]
  customers: Customer[]
  encargos: Encargo[]
  /** false si todavía no se corrió 06-encargos.sql */
  encargosReady: boolean
  /** Recarga todo, o solo algunas partes ('base', 'movs', 'enc') */
  reload(parts?: Part[]): Promise<void>
  /** Muestra un cambio al instante, sin esperar a la base (después se confirma solo) */
  patchLocal(key: 'encargos' | 'customers' | 'movs', rows: { id: string }[], removeIds?: string[]): void
  /** Guarda un movimiento. En ventas crea/actualiza sola la comisión de la caja. */
  saveMovement(m: Movement, okMsg?: string): Promise<boolean>
  deleteMovement(m: Movement): Promise<boolean>
  saveRow<T extends object>(table: (typeof FIN)[keyof typeof FIN], row: T, okMsg?: string): Promise<boolean>
  deleteRow(table: (typeof FIN)[keyof typeof FIN], key: string, okMsg?: string): Promise<boolean>
  catByName(name: string): FinCategory | undefined
}

const Ctx = createContext<FinApi | null>(null)

/** Partes que se recargan por separado */
export type Part = 'base' | 'movs' | 'enc'
const PART_OF: Record<string, Part> = {
  fin_movements: 'movs', fin_cash_days: 'movs', encargos: 'enc', customers: 'enc', orders: 'enc',
  fin_accounts: 'base', fin_categories: 'base', fin_people: 'base', fin_suppliers: 'base', fin_fixed: 'base',
}

/** Los datos se cargan una sola vez para todo el panel: si ya hay uno más arriba, se usa ese */
export function FinanceProvider({ children }: { children: ReactNode }) {
  const parent = useContext(Ctx)
  return parent ? <>{children}</> : <FinanceRoot>{children}</FinanceRoot>
}

function FinanceRoot({ children }: { children: ReactNode }) {
  const { catalog, notify } = useAdmin()
  const tz = catalog?.settings.timezone || 'America/Argentina/Tucuman'
  const today = todayISO(tz)
  const [ready, setReady] = useState(false)
  const [data, setData] = useState({
    accounts: [] as Account[], cats: [] as FinCategory[], people: [] as Person[], suppliers: [] as Supplier[],
    fixed: [] as Fixed[], movs: [] as Movement[], cashDays: [] as CashDay[],
    customers: [] as Customer[], encargos: [] as Encargo[], encargosReady: true,
  })

  /** Recarga todo, o solo algunas partes (así una actualización automática no vuelve a bajar todo) */
  const reloadParts = useCallback(async (parts: Part[] = ['base', 'movs', 'enc'], quiet = false) => {
    try {
      const want = new Set(parts)
      const patch: Partial<typeof data> = {}
      const jobs: Promise<unknown>[] = []
      if (want.has('base')) jobs.push(Promise.all([
        db.finList<Account>(FIN.accounts), db.finList<FinCategory>(FIN.categories), db.finList<Person>(FIN.people),
        db.finList<Supplier>(FIN.suppliers), db.finList<Fixed>(FIN.fixed),
      ]).then(([accounts, cats, people, suppliers, fixed]) => Object.assign(patch, {
        accounts: accounts.sort((a, b) => a.sort - b.sort), cats: cats.sort((a, b) => a.sort - b.sort),
        people: people.sort((a, b) => a.name.localeCompare(b.name)), suppliers: suppliers.sort((a, b) => a.name.localeCompare(b.name)),
        fixed: fixed.sort((a, b) => a.dueDay - b.dueDay),
      })))
      if (want.has('movs')) jobs.push(Promise.all([db.finList<Movement>(FIN.movements), db.finList<CashDay>(FIN.cashDays)])
        .then(([movs, cashDays]) => Object.assign(patch, { movs, cashDays })))
      // Encargos y clientes: tablas aparte (06-encargos.sql). Si no existen, la sección avisa.
      if (want.has('enc')) jobs.push(Promise.all([db.finList<Customer>(FIN.customers), db.finList<Encargo>(FIN.encargos)])
        .then(([customers, encargos]) => Object.assign(patch, {
          customers: customers.sort((a, b) => a.name.localeCompare(b.name)),
          encargos: encargos.sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate) || byDeliveryOrder(a, b)),
          encargosReady: true,
        }))
        .catch(() => Object.assign(patch, { customers: [], encargos: [], encargosReady: false })))
      await Promise.all(jobs)
      setData((d) => ({ ...d, ...patch }))
      setReady(true)
    } catch (e) {
      if (!quiet) {
        const msg = friendly(e)
        notify(/relation|does not exist|schema cache/i.test(msg) ? 'Falta activar Finanzas en la base de datos (correr 03-finanzas.sql en Supabase).' : msg, 'error')
      }
      setReady(true)
    }
  }, [notify]) // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback((parts?: Part[]) => reloadParts(parts), [reloadParts])
  const patchLocal = useCallback((key: 'encargos' | 'customers' | 'movs', rows: { id: string }[], removeIds: string[] = []) => {
    setData((d) => {
      const cur = d[key] as { id: string }[]
      const byId = new Map(rows.map((r) => [r.id, r]))
      const kept = cur.filter((x) => !removeIds.includes(x.id)).map((x) => byId.get(x.id) ?? x)
      const added = rows.filter((r) => !cur.some((x) => x.id === r.id))
      let list = [...kept, ...added]
      if (key === 'encargos') list = (list as Encargo[]).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate) || byDeliveryOrder(a, b))
      if (key === 'customers') list = (list as Customer[]).sort((a, b) => a.name.localeCompare(b.name))
      return { ...d, [key]: list }
    })
  }, [])
  useEffect(() => { void reload() }, [reload])
  // Actualización automática: cuando cambia algo en la base, se recarga solo esa parte (juntando avisos seguidos)
  useEffect(() => {
    let pending = new Set<Part>(); let t = 0
    const flush = () => { const parts = [...pending]; pending = new Set(); void reloadParts(parts, true) }
    const off = onDbChange((table) => {
      if (table === '*') { pending.add('enc'); pending.add('movs') }
      else if (PART_OF[table]) pending.add(PART_OF[table])
      else return
      window.clearTimeout(t); t = window.setTimeout(flush, 350)
    })
    const onOrders = () => { pending.add('enc'); window.clearTimeout(t); t = window.setTimeout(flush, 50) }
    window.addEventListener('as-orders-changed', onOrders)
    return () => { off(); window.removeEventListener('as-orders-changed', onOrders); window.clearTimeout(t) }
  }, [reloadParts])

  const catByName = useCallback((n: string) => data.cats.find((c) => c.name.toLowerCase() === n.toLowerCase()), [data.cats])

  const run = useCallback(async (fn: () => Promise<unknown>, okMsg?: string, parts: Part[] = ['base', 'movs', 'enc']) => {
    try { await fn(); if (okMsg) notify(okMsg); void reloadParts(parts, true); return true }
    catch (e) { notify(friendly(e), 'error'); void reloadParts(parts, true); return false }
  }, [reloadParts, notify])

  const saveMovement = useCallback((m: Movement, okMsg = 'Guardado') => run(async () => {
    patchLocal('movs', [m]) // se ve al instante
    const saved = await db.finSave(FIN.movements, m)
    if (m.kind !== 'sale') return saved
    // Comisión automática según la caja donde entró la venta
    const acc = data.accounts.find((a) => a.id === m.accountId)
    const existing = data.movs.find((x) => x.parentId === m.id && x.kind === 'commission')
    const pct = acc?.commissionPct || 0
    if (pct > 0 && m.amount > 0) {
      await db.finSave(FIN.movements, {
        id: existing?.id || newId(), date: m.date, kind: 'commission', amount: Math.round((m.amount * pct) / 100 * 100) / 100,
        accountId: m.accountId, categoryId: catByName('Comisiones')?.id ?? null, parentId: m.id,
        note: `Comisión ${acc!.name} ${pct}%`,
      } satisfies Movement)
    } else if (existing) {
      await db.finDelete(FIN.movements, existing.id)
    }
    return saved
  }, okMsg, ['movs']), [run, data.accounts, data.movs, catByName, patchLocal])

  const deleteMovement = useCallback((m: Movement) => run(async () => {
    const children = data.movs.filter((x) => x.parentId === m.id)
    patchLocal('movs', [], [m.id, ...children.map((c) => c.id)]) // se ve al instante
    await Promise.all(children.map((c) => db.finDelete(FIN.movements, c.id)))
    await db.finDelete(FIN.movements, m.id)
  }, 'Movimiento borrado', ['movs']), [run, data.movs, patchLocal])

  const saveRow = useCallback(<T extends object>(table: (typeof FIN)[keyof typeof FIN], row: T, okMsg = 'Guardado') =>
    run(() => db.finSave(table, row), okMsg, [PART_OF[table] ?? 'base']), [run])
  const deleteRow = useCallback((table: (typeof FIN)[keyof typeof FIN], key: string, okMsg = 'Borrado') =>
    run(() => db.finDelete(table, key), okMsg, [PART_OF[table] ?? 'base']), [run])

  const api = useMemo<FinApi>(() => ({ ready, today, ...data, reload, patchLocal, saveMovement, deleteMovement, saveRow, deleteRow, catByName }),
    [ready, today, data, reload, patchLocal, saveMovement, deleteMovement, saveRow, deleteRow, catByName])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFin() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useFin fuera de FinanceProvider')
  return c
}
