// Datos de la TIENDA (lo que usa el cliente): leer el menú, pedir número de pedido, guardar el pedido
// y contar pedidos por franja. Son pedidos directos a la base (sin la librería completa de Supabase,
// que pesa mucho y solo hace falta en el panel). En modo demo usa el navegador.
import type { Catalog, Order, Settings } from '../lib/types'
import { toMenu, toSettings, toTag, type Row } from './mappers'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export interface PublicDb {
  loadPublic(): Promise<Catalog>
  nextOrderCode(timezone: string): Promise<string>
  createOrder(order: Order): Promise<void>
  slotLoad(date: string, time: string, step: number): Promise<number | null>
}

/** Pedido a la base con la clave pública (la misma que usa cualquier visitante) */
async function rest<T>(path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<T> {
  const ctrl = new AbortController()
  const t = window.setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { apikey: key!, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    })
    if (!res.ok) {
      let msg = `Error ${res.status}`
      try { const j = await res.json() as { message?: string }; if (j.message) msg = j.message } catch { /* nada */ }
      throw new Error(msg)
    }
    const text = await res.text()
    return (text ? JSON.parse(text) : null) as T
  } finally { window.clearTimeout(t) }
}
const rpc = <T>(name: string, args: object = {}, timeoutMs?: number) => rest<T>(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }, timeoutMs)

const restDb: PublicDb = {
  async loadPublic() {
    const [menus, categories, tags, sides, settings] = await Promise.all([
      rest<Row[]>('menus?select=*&status=eq.active&order=sort'),
      rest<Row[]>('categories?select=*&order=sort'),
      rest<Row[]>('tags?select=*&order=sort'),
      rest<Row[]>('sides?select=*&active=eq.true&order=sort'),
      rest<{ data: Partial<Settings> }[]>('settings?select=data&id=eq.1'),
    ])
    return {
      menus: menus.map(toMenu),
      categories: categories.map((r) => ({ id: r.id as string, name: r.name as string, sort: Number(r.sort) })),
      tags: tags.map(toTag),
      sides: sides.map((r) => ({ id: r.id as string, name: r.name as string, price: Number(r.price ?? 0), active: Boolean(r.active), sort: Number(r.sort) })),
      settings: toSettings(settings[0]?.data),
    }
  },
  nextOrderCode: () => rpc<string>('next_order_code', {}, 4000),
  async createOrder(o) {
    await rest('orders', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        code: o.code, customer_name: o.customerName, fulfillment: o.fulfillment, address: o.address ?? null,
        time_slot: o.timeSlot ?? null, payment: o.payment ?? null, notes: o.notes ?? null, items: o.items, total: o.total,
      }),
    })
  },
  async slotLoad(date, time, step) {
    try { return Number(await rpc<number>('slot_count', { p_date: date, p_time: time, p_step: step })) } catch { return null }
  },
}

/** Modo demo: la fuente del navegador se carga recién cuando hace falta */
const demoDb: PublicDb = {
  loadPublic: async () => (await import('./demo')).demoSource.loadPublic(),
  nextOrderCode: async (tz) => (await import('./demo')).demoSource.nextOrderCode(tz),
  createOrder: async (o) => (await import('./demo')).demoSource.createOrder(o),
  slotLoad: async (d, t, s) => (await import('./demo')).demoSource.slotLoad(d, t, s),
}

export const publicDb: PublicDb = url && key ? restDb : demoDb
