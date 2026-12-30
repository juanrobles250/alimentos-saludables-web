// Modo demo: guarda todo en el navegador (localStorage).
// Sirve para probar la web sin cuenta de Supabase. Los cambios
// solo los ve quien los hizo, en ese navegador.
import { todayISO, type FinTable, type Role } from '../lib/finance'
import type { Catalog, Order } from '../lib/types'
import { formatOrderCode, orderDate } from '../lib/whatsapp'
import { seedCatalog } from './seed'
import type { DataSource } from './source'

const KEY = 'as-demo-catalog-v1'
const ORDERS = 'as-demo-orders-v1'
const SESSION = 'as-demo-session'
const FIN_KEY = (t: string) => 'as-demo-' + t
/** En modo demo se puede probar la vista de la segunda persona con localStorage 'as-demo-role' = 'staff' */
const demoRole = (): Role => { try { return localStorage.getItem('as-demo-role') === 'staff' ? 'staff' : 'owner' } catch { return 'owner' } }
const TZ = 'America/Argentina/Tucuman'
const FIN_SEED: Partial<Record<FinTable, object[]>> = {
  fin_accounts: [
    { id: 'efectivo', name: 'Efectivo', commissionPct: 0, sort: 1, active: true },
    { id: 'banco', name: 'Banco', commissionPct: 0, sort: 2, active: true },
    { id: 'mp', name: 'Mercado Pago', commissionPct: 0, sort: 3, active: true },
  ],
  fin_categories: ['Verdulería y frutas', 'Carnes y pollo', 'Almacén', 'Lácteos y huevos', 'Soja y legumbres', 'Envases y descartables',
    'Gas', 'Luz', 'Agua', 'Internet y teléfono', 'Alquiler', 'Sueldos y ayudantes', 'Delivery', 'Comisiones', 'Mantenimiento y equipos',
    'Limpieza', 'Publicidad', 'Impuestos', 'Otros'].map((name, i) => ({ id: 'cat-' + (i + 1), name, sort: i + 1, active: true })),
}
function finRead<T>(t: FinTable): T[] {
  try {
    const raw = localStorage.getItem(FIN_KEY(t))
    if (raw) return JSON.parse(raw) as T[]
  } catch { /* nada */ }
  const seed = (FIN_SEED[t] ?? []) as T[]
  finWrite(t, seed)
  return seed
}
function finWrite(t: FinTable, rows: unknown[]) { try { localStorage.setItem(FIN_KEY(t), JSON.stringify(rows)) } catch { /* nada */ } }
const keyOf = (t: FinTable, r: Record<string, unknown>) => String(t === 'fin_cash_days' ? r.date : r.id)

function read(): Catalog {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Catalog
      // completar configuraciones nuevas que no existían en datos viejos
      const def = seedCatalog().settings
      parsed.settings = { ...def, ...parsed.settings, special: { ...def.special, ...(parsed.settings?.special ?? {}) } }
      parsed.sides = parsed.sides.map((x) => ({ ...x, price: x.price ?? 0 }))
      return parsed
    }
  } catch { /* datos dañados: se vuelve al ejemplo */ }
  const fresh = seedCatalog()
  write(fresh)
  return fresh
}
function write(c: Catalog) {
  try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* sin espacio o bloqueado */ }
}
function upsert<T extends { id: string }>(arr: T[], item: T): T[] {
  const i = arr.findIndex((x) => x.id === item.id)
  if (i === -1) return [...arr, item]
  const copy = arr.slice(); copy[i] = item; return copy
}
const fileToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b) })

export const demoSource: DataSource = {
  kind: 'demo',
  async loadPublic() {
    const c = read()
    return { ...c, menus: c.menus.filter((m) => m.status === 'active'), sides: c.sides.filter((s) => s.active) }
  },
  async loadAdmin() { return read() },
  async saveMenu(menu) { const c = read(); c.menus = upsert(c.menus, menu); write(c); return menu },
  async deleteMenu(id) {
    const c = read(); c.menus = c.menus.filter((m) => m.id !== id)
    c.settings.featured = c.settings.featured.filter((x) => x !== id); write(c)
  },
  async saveCategory(cat) { const c = read(); c.categories = upsert(c.categories, cat); write(c); return cat },
  async deleteCategory(id) {
    const c = read(); c.categories = c.categories.filter((x) => x.id !== id)
    c.menus = c.menus.map((m) => (m.categoryId === id ? { ...m, categoryId: null } : m)); write(c)
  },
  async saveTag(tag) { const c = read(); c.tags = upsert(c.tags, tag); write(c); return tag },
  async deleteTag(id) {
    const c = read(); c.tags = c.tags.filter((x) => x.id !== id)
    c.menus = c.menus.map((m) => ({ ...m, tagIds: m.tagIds.filter((t) => t !== id) })); write(c)
  },
  async saveSide(side) { const c = read(); c.sides = upsert(c.sides, side); write(c); return side },
  async deleteSide(id) { const c = read(); c.sides = c.sides.filter((x) => x.id !== id); write(c) },
  async saveSettings(settings) { const c = read(); c.settings = settings; write(c); return settings },
  async uploadPhoto(file) { return fileToDataUrl(file) },
  async nextOrderCode(tz) {
    const key = 'as-demo-counter-' + orderDate(tz)
    let n = 1
    try { n = Number(localStorage.getItem(key) || '0') + 1; localStorage.setItem(key, String(n)) } catch { /* nada */ }
    return formatOrderCode(tz, n)
  },
  async createOrder(order: Order) {
    try {
      const list = JSON.parse(localStorage.getItem(ORDERS) || '[]') as Order[]
      list.unshift({ ...order, id: order.code, createdAt: new Date().toISOString() })
      localStorage.setItem(ORDERS, JSON.stringify(list.slice(0, 200)))
    } catch { /* no es crítico */ }
  },
  async slotLoad(date, time, step) {
    const tm = (s?: string) => { const m = (s || '').match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null }
    const want = tm(time)!
    const enc = finRead<{ deliveryDate: string; timeSlot: string; status: string }>('encargos')
      .filter((e) => e.deliveryDate === date && e.status !== 'cancelled').map((e) => tm(e.timeSlot))
    const ords = (JSON.parse(localStorage.getItem(ORDERS) || '[]') as Order[])
      .filter((o) => (o.status ?? 'pending') === 'pending').map((o) => {
        const m = (o.timeSlot || '').match(/(\d{2})\/(\d{2}) ·/)
        const d = m ? `${date.slice(0, 4)}-${m[2]}-${m[1]}` : (o.createdAt || '').slice(0, 10)
        return d === date ? tm(o.timeSlot) : null
      })
    const st = Math.max(1, step)
    return [...enc, ...ords].filter((t): t is number => t != null && Math.floor(t / st) === Math.floor(want / st)).length
  },
  async listOrders(limit = 100) {
    try { return (JSON.parse(localStorage.getItem(ORDERS) || '[]') as Order[]).slice(0, limit) } catch { return [] }
  },
  async updateOrder(id, patch) {
    try {
      const list = JSON.parse(localStorage.getItem(ORDERS) || '[]') as Order[]
      localStorage.setItem(ORDERS, JSON.stringify(list.map((o) => (o.id === id ? { ...o, ...patch } : o))))
    } catch { /* nada */ }
  },
  async myRole() { return demoRole() },
  async myEmail() { return demoRole() === 'staff' ? 'secretario@demo.local' : 'duenio@demo.local' },
  async finList<T>(table: FinTable, range?: { from?: string; to?: string }) {
    let rows = finRead<Record<string, unknown>>(table)
    // En el demo los encargos siempre tienen las columnas de orden (como después de 08-horarios-y-orden.sql)
    if (table === 'encargos') rows = rows.map((r) => ({ position: null, fixed: false, dispatchedAt: null, cookPosition: null, ...r }))
    if (table === 'fin_movements' || table === 'fin_cash_days') {
      if (demoRole() === 'staff') rows = rows.filter((r) => r.date === todayISO(TZ))
      if (range?.from) rows = rows.filter((r) => String(r.date) >= range.from!)
      if (range?.to) rows = rows.filter((r) => String(r.date) <= range.to!)
      rows = rows.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
    }
    return rows as T[]
  },
  async finSave<T extends object>(table: FinTable, row: T) {
    const r = { ...(row as Record<string, unknown>) }
    if (table === 'fin_movements' && !r.createdAt) r.createdAt = new Date().toISOString()
    if (table === 'fin_movements' && !r.createdBy) r.createdBy = demoRole() === 'staff' ? 'secretario@demo.local' : 'duenio@demo.local'
    const rows = finRead<Record<string, unknown>>(table)
    const k = keyOf(table, r)
    const i = rows.findIndex((x) => keyOf(table, x) === k)
    if (i === -1) rows.push(r); else rows[i] = { ...rows[i], ...r }
    finWrite(table, rows)
    return r as T
  },
  async finDelete(table, key) {
    finWrite(table, finRead<Record<string, unknown>>(table).filter((x) => keyOf(table, x) !== key && !(table === 'fin_movements' && x.parentId === key)))
  },
  async deleteOrder(id) {
    try {
      const list = JSON.parse(localStorage.getItem(ORDERS) || '[]') as Order[]
      localStorage.setItem(ORDERS, JSON.stringify(list.filter((o) => o.id !== id)))
    } catch { /* nada */ }
  },
  async importSeed() { write(seedCatalog()) },
  async signIn() { try { sessionStorage.setItem(SESSION, '1') } catch { /* nada */ } },
  async signOut() { try { sessionStorage.removeItem(SESSION) } catch { /* nada */ } },
  async isSignedIn() { try { return sessionStorage.getItem(SESSION) === '1' } catch { return false } },
}
