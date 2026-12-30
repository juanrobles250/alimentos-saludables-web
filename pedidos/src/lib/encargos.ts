// Encargos (pedidos programados) y clientes: tipos y cálculos.
// La entrega y el pago son independientes: un encargo puede estar entregado y con saldo pendiente.
import type { Movement } from './finance'
import { money } from './format'
import { splitDatedSlot } from './schedule'
import type { Order } from './types'

export type PayMode = 'prepaid' | 'pending' | 'deposit' | 'account'
export type EncargoStatus = 'scheduled' | 'delivered' | 'cancelled'

export interface EncargoItem {
  menuId: string; name: string; qty: number; price: number; notes?: string
  /** Guarnición elegida (platos que la llevan). `sidePrice` ya está sumado en `price`. */
  side?: string; sidePrice?: number
}
/** "Bifes de pollo · con puré" */
export const itemLabel = (i: EncargoItem) => i.side ? `${i.name} · con ${i.side}` : i.name

export interface Customer {
  id: string; name: string; phone: string; address: string; notes: string
  /** Etiquetas para organizar: Tribunales, Ingenio, Hospital… (07-etiquetas-clientes.sql) */
  tags?: string[]
  /** Otra dirección (trabajo, otra casa…) · 12-segunda-direccion.sql */
  address2?: string
}

/** "  tribunales " → "Tribunales" */
export const normTag = (t: string) => { const s = t.trim().replace(/\s+/g, ' '); return s ? s[0].toUpperCase() + s.slice(1) : '' }
/** Todas las etiquetas usadas, sin repetir (sin importar mayúsculas), ordenadas */
export function allTags(customers: Customer[]) {
  const map = new Map<string, string>()
  for (const c of customers) for (const t of c.tags ?? []) if (t && !map.has(t.toLowerCase())) map.set(t.toLowerCase(), t)
  return [...map.values()].sort((a, b) => a.localeCompare(b))
}
/** Sin etiquetas no se manda la columna (así funciona aunque falte correr el SQL de etiquetas).
 *  `hadColumn`: la ficha vino de la base con etiquetas (aunque sea vacía) → se manda siempre, para poder quitarlas todas. */
export const customerRow = (c: Customer, hadColumn = false, hadAddress2 = false) => {
  const { tags, address2, ...rest } = c
  const base = (tags && tags.length) || hadColumn ? { ...rest, tags: tags ?? [] } : rest
  // Igual con la segunda dirección: vacía no se manda (por si falta correr 12-segunda-direccion.sql)
  return (address2 && address2.trim()) || hadAddress2 ? { ...base, address2: (address2 ?? '').trim() } : base
}
/** Las direcciones agendadas de un cliente (1 o 2) */
export const addressesOf = (c?: Customer | null) => [c?.address, c?.address2].map((a) => (a ?? '').trim()).filter(Boolean)

export interface Encargo {
  id: string
  customerId: string | null
  customerName: string
  phone: string
  address: string
  deliveryDate: string // AAAA-MM-DD
  timeSlot: string
  fulfillment: 'delivery' | 'pickup'
  items: EncargoItem[]
  total: number
  notes: string
  payMode: PayMode
  status: EncargoStatus
  deliveredAt?: string | null
  createdBy?: string | null
  /** Si vino de un pedido web confirmado (07-clientes-y-pedidos.sql) */
  orderId?: string | null
  createdAt?: string
  /** Lugar en la lista de entregas del día (se arrastra). Vacío = orden de llegada (08-horarios-y-orden.sql) */
  position?: number | null
  /** Hora fija: no se mueve al reordenar */
  fixed?: boolean
  /** Cuándo pasó de cocina a Entregas (en camino / listo para retirar). 09-entregas.sql */
  dispatchedAt?: string | null
  /** Lugar en la fila de cocina (flechas ↑ ↓). Vacío = según la hora en que hay que empezarlo. 14-orden-de-cocina.sql */
  cookPosition?: number | null
}

export const PAY_LABEL: Record<PayMode, string> = {
  prepaid: 'Pagado por adelantado', pending: 'Pendiente de pago', deposit: 'Seña', account: 'Cuenta corriente',
}

/** Lo cobrado de un encargo: suma de las ventas vinculadas */
export const paidOf = (e: Encargo, movs: Movement[]) =>
  movs.filter((m) => m.kind === 'sale' && m.encargoId === e.id).reduce((a, m) => a + m.amount, 0)

export const balanceOf = (e: Encargo, movs: Movement[]) => (e.status === 'cancelled' ? 0 : Math.max(0, e.total - paidOf(e, movs)))

/** Estado del pago en palabras: "Pagado", "Falta $X", "Seña $Y · falta $X" */
export function payState(e: Encargo, movs: Movement[]): { label: string; cls: 'ok' | 'warn' | 'bad' } {
  const paid = paidOf(e, movs)
  const left = balanceOf(e, movs)
  if (e.status === 'cancelled') return { label: 'Cancelado', cls: 'warn' }
  if (left <= 0) return { label: 'Pagado', cls: 'ok' }
  if (paid > 0) return { label: `Pagó ${money(paid)} · falta ${money(left)}`, cls: 'warn' }
  if (e.payMode === 'account') return { label: `Cuenta corriente · ${money(left)}`, cls: 'warn' }
  return { label: `Falta pagar ${money(left)}`, cls: 'bad' }
}

/** Saldo de un cliente: lo que debe sumando todos sus encargos no cancelados */
export function customerDebt(customerId: string, encargos: Encargo[], movs: Movement[]) {
  return encargos.filter((e) => e.customerId === customerId).reduce((a, e) => a + balanceOf(e, movs), 0)
}

/** Lista de cocina: total de cada plato para un día */
export function kitchenList(encargos: Encargo[]) {
  const map = new Map<string, { name: string; qty: number; notes: string[] }>()
  const add = (k: string, name: string, qty: number, note?: string) => {
    const cur = map.get(k) || { name, qty: 0, notes: [] }
    cur.qty += qty
    if (note) cur.notes.push(note)
    map.set(k, cur)
  }
  for (const e of encargos) {
    if (e.status === 'cancelled') continue
    for (const it of e.items) {
      add(it.name, it.name, it.qty, it.notes ? `${e.customerName}: ${it.notes}` : undefined)
      if (it.side) add(`guarnicion:${it.side}`, `Guarnición: ${it.side}`, it.qty)
    }
  }
  return [...map.values()].sort((a, b) => Number(a.name.startsWith('Guarnición')) - Number(b.name.startsWith('Guarnición')) || b.qty - a.qty || a.name.localeCompare(b.name))
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const dayLabel = (iso: string) => {
  const d = new Date(iso + 'T12:00:00Z')
  return `${DAYS[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Mensajes de WhatsApp para el cliente */
export function confirmMessage(e: Encargo, movs: Movement[], business: string) {
  const left = balanceOf(e, movs), paid = paidOf(e, movs)
  const lines = [
    `¡Hola ${e.customerName}! 🌿 Te confirmamos tu pedido de ${business} para el *${dayLabel(e.deliveryDate)}*${e.timeSlot ? ` (${e.timeSlot})` : ''}:`,
    '',
    ...e.items.map((i) => `• ${i.qty} x ${itemLabel(i)}${i.notes ? ` (${i.notes})` : ''}`),
    '',
    `*Total: ${money(e.total)}*`,
    left <= 0 ? '✅ Ya está pagado. ¡Gracias!' : paid > 0 ? `Pagaste ${money(paid)}, queda ${money(left)}.` : e.payMode === 'account' ? 'Se suma a tu cuenta.' : `Queda pendiente ${money(left)}.`,
    e.fulfillment === 'delivery' ? `🛵 Te lo llevamos a: ${e.address || 'la dirección de siempre'}` : '🏠 Lo retirás por el local.',
    '',
    '¡Gracias por elegirnos! 💚',
  ]
  return lines.join('\n')
}

export function reminderMessage(name: string, debt: number, detail: string, business: string) {
  return [`¡Hola ${name}! 🌿 Te escribimos de ${business}.`, `Te recordamos que tenés un saldo pendiente de *${money(debt)}*${detail ? ` (${detail})` : ''}.`, 'Cuando puedas, avisanos cómo lo abonás. ¡Muchas gracias! 💚'].join('\n')
}

export const waLink = (phone: string, text: string) => {
  let p = phone.replace(/\D/g, '')
  if (p && !p.startsWith('54')) p = '549' + p.replace(/^0/, '').replace(/^15/, '')
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

/** Pedido web confirmado → encargo para hoy, pendiente de pago (queda en Encargos hasta que se cobre) */
export function encargoFromOrder(o: Order, customerId: string | null, phone: string, date: string, id: string): Encargo {
  const items: EncargoItem[] = o.items.map((it) => {
    const extra = [it.options.length ? it.options.map((x) => x.name).join(', ') : '', it.notes].filter(Boolean)
    return { menuId: it.menuId, name: it.name + (it.variant ? ` · ${it.variant.name}` : ''), qty: it.qty, price: it.special ? 0 : it.unitPrice, notes: extra.join(' · '),
      side: it.side || undefined, sidePrice: it.sidePrice || undefined }
  })
  // Si el cliente eligió un horario de otro día ("lun 09/11 · 12:00 a 12:30 h"), el encargo queda para ese día
  const ds = splitDatedSlot(o.timeSlot ?? '', date)
  return {
    id, customerId, customerName: o.customerName, phone, address: o.address ?? '', deliveryDate: ds.date ?? date, timeSlot: ds.slot,
    fulfillment: o.fulfillment, items, total: o.total, notes: [`Pedido web ${o.code}`, o.payment && `pagará con ${o.payment}`, o.notes].filter(Boolean).join(' · '),
    payMode: 'pending', status: 'scheduled', orderId: o.id ?? null,
  }
}

/** Orden de la lista de entregas: el que se armó a mano; si no tiene, el de llegada */
export const byDeliveryOrder = (a: Encargo, b: Encargo) =>
  (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')

/** ¿La base ya tiene las columnas de orden (08-horarios-y-orden.sql)? Se nota porque los encargos traen "position". */
export const orderColumnsReady = (list: Encargo[]) => list.some((e) => 'position' in e)

/** Lugar al final de la lista de un día. Si la lista todavía no fue ordenada a mano (alguno sin número),
 *  devuelve null: así sigue el orden de llegada y el nuevo queda último igual. */
export const nextPosition = (list: Encargo[], date: string): number | null => {
  const ofDay = list.filter((e) => e.deliveryDate === date && e.status !== 'cancelled')
  if (ofDay.some((e) => e.position == null)) return null
  return ofDay.reduce((m, e) => Math.max(m, e.position ?? 0), 0) + 1
}

/** Mover un encargo a otro lugar: los que tienen hora fija se quedan donde están */
export function moveKeepingFixed<T extends { id: string; fixed?: boolean }>(list: T[], id: string, to: number): T[] {
  const from = list.findIndex((x) => x.id === id)
  if (from < 0 || list[from].fixed) return list
  const moved = list.slice(); const [it] = moved.splice(from, 1); moved.splice(Math.max(0, Math.min(to, moved.length)), 0, it)
  const free = moved.filter((x) => x.fixed !== true)
  const out: T[] = []; let k = 0
  for (let i = 0; i < list.length; i++) out.push(list[i].fixed ? list[i] : free[k++])
  return out
}

/** Hora HH:MM de un horario escrito ("12:15 h", "12:00 a 12:30 h", "lun 09/11 · 12:15 h") */
export const slotTime = (slot: string) => { const m = (slot || '').match(/(\d{1,2}):(\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null }

// ---------------- Franjas de entrega (12:00, 12:15, 12:30…) con tope de pedidos ----------------
const hm = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
const hhmm = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
/** Franja a la que pertenece una hora: 12:20 con franjas de 15 → "12:15" */
export const bucketOf = (time: string, step: number) => hhmm(Math.floor(hm(time) / step) * step)
export const nextBucket = (bucket: string, step: number) => hhmm(Math.min(hm(bucket) + step, 23 * 60 + 59))
export const prevBucket = (bucket: string, step: number) => hhmm(Math.max(hm(bucket) - step, 0))

export interface Placed { e: Encargo; bucket: string | null }

/**
 * Reparte la lista del día en franjas respetando el orden dado. Si una franja pasa del tope,
 * los últimos (los más próximos a la franja siguiente) pasan al principio de la siguiente, en cadena.
 * Los que tienen hora fija, y el que se acaba de soltar (`keepId`), no se corren.
 */
export function rebalance(ordered: Placed[], step: number, cap: number, keepId?: string): Placed[] {
  const timed = ordered.filter((p) => p.bucket)
  const untimed = ordered.filter((p) => !p.bucket)
  const map = new Map<string, Placed[]>()
  for (const p of timed) map.set(p.bucket!, [...(map.get(p.bucket!) ?? []), p])
  let b = [...map.keys()].sort()[0]
  let guard = 0
  while (b && guard++ < 200) {
    const arr = map.get(b) ?? []
    let excess = arr.length - Math.max(1, cap)
    const moved: Placed[] = []
    for (let i = arr.length - 1; i >= 0 && excess > 0; i--) {
      const p = arr[i]
      if (p.e.fixed || p.e.id === keepId) continue
      moved.unshift({ ...p, bucket: nextBucket(b, step) }); arr.splice(i, 1); excess--
    }
    map.set(b, arr)
    if (moved.length) { const nb = nextBucket(b, step); if (nb === b) { map.set(b, [...arr, ...moved]); break } map.set(nb, [...moved, ...(map.get(nb) ?? [])]) }
    b = [...map.keys()].sort().find((k) => k > b)!
  }
  const out: Placed[] = []
  for (const k of [...map.keys()].sort()) out.push(...map.get(k)!)
  return [...out, ...untimed]
}

/** Arma la lista del día ordenada por franja (y dentro de la franja, por el orden guardado) */
export function placeDay(list: Encargo[], step: number): Placed[] {
  return list.slice().sort(byDeliveryOrder).map((e) => { const t = slotTime(e.timeSlot); return { e, bucket: t ? bucketOf(t, step) : null } })
    .sort((a, b) => (a.bucket ?? '99') .localeCompare(b.bucket ?? '99'))
}

// ---------------- Fila de cocina: en qué orden se prepara (no siempre es el orden de entrega) ----------------
/** Lo que tarda un plato si no se le cargó un tiempo propio */
export const DEFAULT_PREP = 30
/** ¿La base ya guarda el orden de cocina (14-orden-de-cocina.sql)? Se nota porque los encargos traen "cookPosition". */
export const cookOrderReady = (list: Encargo[]) => list.some((e) => 'cookPosition' in e)
/** Minutos que lleva preparar un pedido: lo que tarda su plato más lento */
export const prepOf = (e: Encargo, menus: { id: string; prepMinutes?: number | null }[]) =>
  e.items.reduce((max, i) => Math.max(max, menus.find((m) => m.id === i.menuId)?.prepMinutes || DEFAULT_PREP), 0) || DEFAULT_PREP
/** Hora límite para empezar a prepararlo (hora de entrega menos lo que tarda). "Lo antes posible" = ya; sin horario = null */
export function startBy(e: Encargo, menus: { id: string; prepMinutes?: number | null }[]): string | null {
  const t = slotTime(e.timeSlot)
  if (t) return hhmm(Math.max(0, hm(t) - prepOf(e, menus)))
  return /antes posible/i.test(e.timeSlot) ? '00:00' : null
}
/**
 * La fila de cocina: los que ya se ordenaron a mano van en ese orden; los demás (los recién cargados)
 * se ubican solos antes del primero que haya que empezar más tarde que ellos. Sin horario, al final.
 */
export function cookQueue(list: Encargo[], menus: { id: string; prepMinutes?: number | null }[]): Encargo[] {
  const key = (e: Encargo) => startBy(e, menus) ?? '99:99'
  const byKey = (a: Encargo, b: Encargo) => key(a).localeCompare(key(b)) || (slotTime(a.timeSlot) ?? '99').localeCompare(slotTime(b.timeSlot) ?? '99') || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
  const out = list.filter((e) => e.cookPosition != null).sort((a, b) => a.cookPosition! - b.cookPosition! || byKey(a, b))
  for (const e of list.filter((x) => x.cookPosition == null).sort(byKey)) {
    const at = out.findIndex((x) => key(x) > key(e))
    out.splice(at < 0 ? out.length : at, 0, e)
  }
  return out
}

/** Primera franja desde `time` (hacia adelante) que todavía tiene lugar ese día */
export function freeBucketFrom(encargos: Encargo[], date: string, time: string, step: number, cap: number) {
  const counts = new Map<string, number>()
  for (const e of encargos) {
    if (e.deliveryDate !== date || e.status === 'cancelled') continue
    const t = slotTime(e.timeSlot); if (!t) continue
    const b = bucketOf(t, step); counts.set(b, (counts.get(b) ?? 0) + 1)
  }
  let b = bucketOf(time, step)
  for (let k = 0; k < 96; k++) { if ((counts.get(b) ?? 0) < cap) return b; const n = nextBucket(b, step); if (n === b) break; b = n }
  return bucketOf(time, step)
}

/** Cartel de pago de una tarjeta: Pagado / Seña · falta / A cuenta / Sin pagar · pagará con… / Debe */
export function payChip(e: Encargo, movs: Movement[]): { text: string; cls: 'ok' | 'sena' | 'cuenta' | 'debe' } {
  const left = balanceOf(e, movs)
  const paid = paidOf(e, movs)
  if (left <= 0) return { text: 'Pagado', cls: 'ok' }
  if (e.payMode === 'account') return { text: `A cuenta · ${money(left)}`, cls: 'cuenta' }
  if (paid > 0) return { text: `${e.payMode === 'deposit' ? 'Seña' : 'Pagó'} ${money(paid)} · falta ${money(left)}`, cls: 'sena' }
  const how = e.notes.match(/pagará con ([^·]+)/i)?.[1]?.trim()
  return { text: how ? `Sin pagar · ${money(left)} · ${how}` : `Debe ${money(left)}`, cls: 'debe' }
}

/** Cobros de un pedido */
export const salesOf = (e: Encargo, movs: Movement[]) => movs.filter((m) => m.kind === 'sale' && m.encargoId === e.id)
/** Cobro que quedó de un pedido cancelado o borrado (no cuenta como vendido) */
export const isOrphanSale = (m: Movement, encargos: Encargo[]) =>
  m.kind === 'sale' && !!m.encargoId && !encargos.some((e) => e.id === m.encargoId && e.status !== 'cancelled')
