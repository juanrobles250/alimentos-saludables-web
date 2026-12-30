// Finanzas: tipos, reglas de cada movimiento y cálculos de resúmenes.
// Toda la lógica de "cuánto suma o resta" vive acá, así las pantallas solo muestran.
import { money } from './format'
import type { CartItem } from './types'

export type Role = 'owner' | 'staff'

export type MovementKind =
  | 'sale' | 'expense' | 'staff_payment' | 'purchase' | 'supplier_payment' | 'commission'
  | 'withdrawal' | 'contribution' | 'transfer' | 'adjust_in' | 'adjust_out'

export interface SaleItem { menuId: string; name: string; qty: number; price: number }

export interface Movement {
  id: string
  date: string // AAAA-MM-DD
  kind: MovementKind
  amount: number
  accountId: string | null
  toAccountId?: string | null
  categoryId?: string | null
  personId?: string | null
  supplierId?: string | null
  orderId?: string | null
  /** Cobro de un encargo (pedido programado) */
  encargoId?: string | null
  fixedId?: string | null
  period?: string | null
  onCredit?: boolean
  parentId?: string | null
  items?: SaleItem[] | null
  note: string
  createdBy?: string | null
  createdAt?: string
}

export interface Account { id: string; name: string; commissionPct: number; sort: number; active: boolean }
export interface FinCategory { id: string; name: string; sort: number; active: boolean }
export interface Person { id: string; name: string; role: string; active: boolean }
export interface Supplier { id: string; name: string; phone: string; sells: string; active: boolean }
export interface Fixed { id: string; name: string; categoryId: string | null; amount: number; dueDay: number; accountId: string | null; active: boolean }
export interface CashDay {
  date: string; opening: number | null; openedBy?: string | null
  counted: number | null; expected: number | null; difference: number | null
  closedBy?: string | null; closedAt?: string | null; note: string
}

/** Tablas del módulo (nombres en la base de datos) */
export const FIN = {
  accounts: 'fin_accounts', categories: 'fin_categories', people: 'fin_people', suppliers: 'fin_suppliers',
  fixed: 'fin_fixed', movements: 'fin_movements', cashDays: 'fin_cash_days',
  customers: 'customers', encargos: 'encargos',
} as const
export type FinTable = (typeof FIN)[keyof typeof FIN]

/** Cómo se ve y qué hace cada tipo de movimiento */
export const KIND: Record<MovementKind, { label: string; sign: 1 | -1 | 0; profit: 'income' | 'expense' | 'none'; icon: string; color: string }> = {
  sale:             { label: 'Venta',               sign: 1,  profit: 'income',  icon: 'billete', color: '#2F6B1E' },
  expense:          { label: 'Gasto',               sign: -1, profit: 'expense', icon: 'bolsa',   color: '#B3261E' },
  staff_payment:    { label: 'Pago a persona',      sign: -1, profit: 'expense', icon: 'corazon', color: '#B3261E' },
  purchase:         { label: 'Compra a proveedor',  sign: -1, profit: 'expense', icon: 'caja',    color: '#B3261E' },
  supplier_payment: { label: 'Pago a proveedor',    sign: -1, profit: 'none',    icon: 'caja',    color: '#855539' },
  commission:       { label: 'Comisión',            sign: -1, profit: 'expense', icon: 'info',    color: '#B3261E' },
  withdrawal:       { label: 'Retiro del dueño',    sign: -1, profit: 'none',    icon: 'salir',   color: '#4A1B33' },
  contribution:     { label: 'Aporte',              sign: 1,  profit: 'none',    icon: 'mas',     color: '#4A1B33' },
  transfer:         { label: 'Pase entre cajas',    sign: 0,  profit: 'none',    icon: 'adelante', color: '#5B6355' },
  adjust_in:        { label: 'Ajuste de caja (+)',  sign: 1,  profit: 'none',    icon: 'ajustes', color: '#5B6355' },
  adjust_out:       { label: 'Ajuste de caja (−)',  sign: -1, profit: 'none',    icon: 'ajustes', color: '#5B6355' },
}

/** Efecto de un movimiento sobre cada caja: { efectivo: -5000, banco: +5000 } */
export function accountEffects(m: Movement): Record<string, number> {
  const out: Record<string, number> = {}
  const add = (acc: string | null | undefined, v: number) => { if (acc) out[acc] = (out[acc] || 0) + v }
  if (m.kind === 'transfer') { add(m.accountId, -m.amount); add(m.toAccountId, m.amount); return out }
  if (m.kind === 'purchase' && m.onCredit) return out // compra fiada: no sale plata todavía
  add(m.accountId, KIND[m.kind].sign * m.amount)
  return out
}

export function balances(movs: Movement[], accounts: Account[], untilDate?: string) {
  const b: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, 0]))
  for (const m of movs) {
    if (untilDate && m.date > untilDate) continue
    for (const [k, v] of Object.entries(accountEffects(m))) b[k] = (b[k] || 0) + v
  }
  return b
}

export function totals(movs: Movement[]) {
  let income = 0, expense = 0
  for (const m of movs) {
    const p = KIND[m.kind].profit
    if (p === 'income') income += m.amount
    else if (p === 'expense') expense += m.amount
  }
  return { income, expense, profit: income - expense }
}

/** Gastos agrupados por categoría (los pagos a personas van a "Sueldos y ayudantes", comisiones a "Comisiones") */
export function expensesByCategory(movs: Movement[], cats: FinCategory[]) {
  const byName = (n: string) => cats.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id
  const staffCat = byName('Sueldos y ayudantes'), comCat = byName('Comisiones')
  const map = new Map<string, number>()
  for (const m of movs) {
    if (KIND[m.kind].profit !== 'expense') continue
    const cat = m.categoryId || (m.kind === 'staff_payment' ? staffCat : m.kind === 'commission' ? comCat : undefined) || 'sin'
    map.set(cat, (map.get(cat) || 0) + m.amount)
  }
  return [...map.entries()]
    .map(([id, amount]) => ({ id, name: cats.find((c) => c.id === id)?.name || 'Sin categoría', amount }))
    .sort((a, b) => b.amount - a.amount)
}

/** Lo que se le debe a cada proveedor: compras fiadas − pagos de deuda */
export function supplierDebts(movs: Movement[]) {
  const map = new Map<string, number>()
  for (const m of movs) {
    if (!m.supplierId) continue
    if (m.kind === 'purchase' && m.onCredit) map.set(m.supplierId, (map.get(m.supplierId) || 0) + m.amount)
    if (m.kind === 'supplier_payment') map.set(m.supplierId, (map.get(m.supplierId) || 0) - m.amount)
  }
  return map
}

/** Platos más vendidos: ventas detalladas + pedidos web confirmados */
export function topDishes(movs: Movement[]) {
  const map = new Map<string, { name: string; qty: number; amount: number }>()
  for (const m of movs) {
    if (m.kind !== 'sale' || !m.items?.length) continue
    for (const it of m.items) {
      const k = it.menuId || it.name
      const cur = map.get(k) || { name: it.name, qty: 0, amount: 0 }
      cur.qty += it.qty; cur.amount += it.qty * it.price
      map.set(k, cur)
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty)
}

/** Platos de un pedido web, para guardarlos en la venta */
export const itemsFromCart = (items: CartItem[]): SaleItem[] =>
  items.filter((i) => !i.special).map((i) => ({ menuId: i.menuId, name: i.name + (i.variant ? ` · ${i.variant.name}` : ''), qty: i.qty, price: i.unitPrice }))

// ---------------- Fechas ----------------
export function todayISO(tz: string, d = new Date()) {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
    return p // en-CA da AAAA-MM-DD
  } catch { return d.toISOString().slice(0, 10) }
}
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}
export const monthOf = (iso: string) => iso.slice(0, 7)
export function monthRange(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` }
}
export const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }
export function weekRange(iso: string) {
  const d = new Date(iso + 'T12:00:00Z'); const dow = (d.getUTCDay() + 6) % 7 // lunes = 0
  const from = addDays(iso, -dow)
  return { from, to: addDays(from, 6) }
}
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const monthName = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}` }
export const prettyDate = (iso: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'))

// ---------------- Excel (CSV que Excel abre directo) ----------------
export function movementsCSV(movs: Movement[], ctx: { accounts: Account[]; cats: FinCategory[]; people: Person[]; suppliers: Supplier[]; nameOf?: (email?: string | null) => string }) {
  const name = <T extends { id: string; name: string }>(list: T[], id?: string | null) => (id ? list.find((x) => x.id === id)?.name ?? '' : '')
  const head = ['Fecha', 'Tipo', 'Monto', 'Suma o resta', 'Caja', 'Hacia caja', 'Categoría', 'Persona', 'Proveedor', 'A pagar después', 'Detalle', 'Nota', 'Cargado por']
  const rowsOut = movs.slice().sort((a, b) => a.date.localeCompare(b.date)).map((m) => [
    m.date, KIND[m.kind].label, String(m.amount).replace('.', ','),
    KIND[m.kind].profit === 'income' ? 'Ingreso' : KIND[m.kind].profit === 'expense' ? 'Egreso' : 'No afecta ganancia',
    name(ctx.accounts, m.accountId), name(ctx.accounts, m.toAccountId), name(ctx.cats, m.categoryId), name(ctx.people, m.personId),
    name(ctx.suppliers, m.supplierId), m.onCredit ? 'Sí' : '', (m.items || []).map((i) => `${i.qty} x ${i.name}`).join(' / '), m.note, ctx.nameOf ? ctx.nameOf(m.createdBy) : (m.createdBy ?? ''),
  ])
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  // ; como separador y BOM para que Excel en español lo abra bien con acentos
  return '﻿' + [head, ...rowsOut].map((r) => r.map((v) => esc(String(v ?? ''))).join(';')).join('\r\n')
}

export const signed = (m: Movement) => {
  const s = KIND[m.kind].sign
  return (s > 0 ? '+ ' : s < 0 ? '− ' : '') + money(m.amount)
}

// ======================================================================
// Análisis para Resúmenes: costo de mercadería, punto de equilibrio,
// proyección del mes, ventas día por día y alertas.
// ======================================================================

/** Categorías que son mercadería (lo que se cocina) */
export const FOOD_CATS = ['Verdulería y frutas', 'Carnes y pollo', 'Almacén', 'Lácteos y huevos', 'Soja y legumbres']
/** Gastos que suben o bajan con las ventas (además de la mercadería y las comisiones) */
export const VARIABLE_CATS = ['Envases y descartables', 'Delivery']

export type CostKind = 'food' | 'variable' | 'fixed'
/** Clasifica un egreso: mercadería, variable (sube con las ventas) o fijo (se paga igual) */
export function costKind(m: Movement, cats: FinCategory[]): CostKind {
  if (m.kind === 'commission') return 'variable'
  if (m.kind === 'staff_payment') return 'fixed'
  const name = cats.find((c) => c.id === m.categoryId)?.name ?? ''
  if (FOOD_CATS.includes(name)) return 'food'
  if (VARIABLE_CATS.includes(name)) return 'variable'
  return 'fixed'
}

export function costSplit(movs: Movement[], cats: FinCategory[]) {
  const out = { food: 0, variable: 0, fixed: 0 }
  for (const m of movs) if (KIND[m.kind].profit === 'expense') out[costKind(m, cats)] += m.amount
  return out
}

/** Días en que se trabaja dentro de un rango (según los días habilitados en Configuración) */
export function workDays(from: string, to: string, days: number[]) {
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1)) if (days.includes(new Date(d + 'T12:00:00Z').getUTCDay())) n++
  return n
}

/** Ventas de cada día del rango (incluye los días sin ventas, con 0) */
export function dailySales(movs: Movement[], from: string, to: string) {
  const map = new Map<string, number>()
  for (const m of movs) if (m.kind === 'sale' && m.date >= from && m.date <= to) map.set(m.date, (map.get(m.date) || 0) + m.amount)
  const out: { date: string; amount: number }[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, amount: map.get(d) || 0 })
  return out
}

export interface Analysis {
  income: number
  food: number; variable: number; fixed: number
  /** Costo de mercadería sobre ventas (0-1), null si no hubo ventas */
  foodPct: number | null
  /** Ventas diarias necesarias para cubrir todo, y las que se vienen haciendo */
  breakEvenDaily: number | null
  avgDaily: number
  workedDays: number
  /** Solo para el mes en curso */
  projection: { income: number; profit: number; daysLeft: number } | null
}

/**
 * Analiza un período. Para el punto de equilibrio y la proyección usa los gastos fijos del
 * último mes completo (o los gastos fijos cargados si todavía no hay un mes completo),
 * porque a mitad de mes todavía no se pagaron todos.
 */
export function analyze(opts: {
  movs: Movement[]; all: Movement[]; cats: FinCategory[]; fixed: Fixed[]; from: string; to: string; today: string; days: number[]; isCurrentMonth: boolean
}): Analysis {
  const { movs, all, cats, fixed, from, to, today, days } = opts
  const income = movs.filter((m) => m.kind === 'sale').reduce((a, m) => a + m.amount, 0)
  const split = costSplit(movs, cats)
  const end = to < today ? to : today
  const workedDays = Math.max(1, workDays(from, end, days))
  const avgDaily = income / workedDays

  // Gastos fijos de referencia por mes
  const prev = monthRange(prevMonth(monthOf(today)))
  const prevMovs = all.filter((m) => m.date >= prev.from && m.date <= prev.to)
  const prevSplit = costSplit(prevMovs, cats)
  const prevIncome = prevMovs.filter((m) => m.kind === 'sale').reduce((a, m) => a + m.amount, 0)
  const fixedLoaded = fixed.filter((f) => f.active).reduce((a, f) => a + f.amount, 0)
  const monthlyFixed = Math.max(prevSplit.fixed, fixedLoaded, opts.isCurrentMonth ? split.fixed : 0)
  // Qué parte de cada venta se va en costos variables (mercadería + envases + comisiones…)
  const varRatioBase = income > 0 ? (split.food + split.variable) / income : prevIncome > 0 ? (prevSplit.food + prevSplit.variable) / prevIncome : null
  const monthDays = workDays(monthRange(monthOf(today)).from, monthRange(monthOf(today)).to, days)
  const breakEvenDaily = varRatioBase != null && varRatioBase < 0.95 && monthDays > 0 ? monthlyFixed / (1 - varRatioBase) / monthDays : null

  let projection: Analysis['projection'] = null
  if (opts.isCurrentMonth) {
    const r = monthRange(monthOf(today))
    const total = workDays(r.from, r.to, days)
    const done = Math.max(1, workDays(r.from, today, days))
    const factor = total / done
    const projIncome = income * factor
    const projVar = (split.food + split.variable) * factor
    const pendingFixed = fixed.filter((f) => f.active && !all.some((m) => m.fixedId === f.id && m.period === monthOf(today))).reduce((a, f) => a + f.amount, 0)
    const projFixed = Math.max(split.fixed + pendingFixed, prevSplit.fixed)
    projection = { income: projIncome, profit: projIncome - projVar - projFixed, daysLeft: total - done }
  }

  return { income, ...split, foodPct: income > 0 ? split.food / income : null, breakEvenDaily, avgDaily, workedDays, projection }
}

export interface Alert { level: 'bad' | 'warn' | 'info'; text: string }

/** Avisos automáticos para el dueño */
export function alerts(opts: {
  movs: Movement[]; all: Movement[]; cats: FinCategory[]; fixed: Fixed[]; suppliers: Supplier[]; cashDays: CashDay[]
  from: string; to: string; today: string; analysis: Analysis
}): Alert[] {
  const { movs, all, cats, fixed, suppliers, cashDays, from, to, today, analysis: an } = opts
  const out: Alert[] = []
  // 1) Costo de mercadería alto
  if (an.foodPct != null && an.income > 0) {
    if (an.foodPct > 0.4) out.push({ level: 'bad', text: `La mercadería se lleva el ${Math.round(an.foodPct * 100)}% de lo vendido. Lo sano es hasta 35%: revisá precios o compras.` })
    else if (an.foodPct > 0.35) out.push({ level: 'warn', text: `La mercadería está en ${Math.round(an.foodPct * 100)}% de lo vendido, un poco arriba del 35% recomendado.` })
  }
  // 2) Vendiendo por debajo del punto de equilibrio
  if (an.breakEvenDaily && an.avgDaily > 0 && an.avgDaily < an.breakEvenDaily) {
    out.push({ level: 'bad', text: `Se vende ${money(an.avgDaily)} por día y hacen falta ${money(an.breakEvenDaily)} para cubrir todos los gastos.` })
  }
  // 3) Categorías que subieron mucho contra el período anterior de igual largo
  const len = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1
  const pFrom = addDays(from, -len), pTo = addDays(from, -1)
  const end = to < today ? to : today
  const cur = expensesByCategory(movs.filter((m) => m.date <= end), cats)
  const prev = expensesByCategory(all.filter((m) => m.date >= pFrom && m.date <= addDays(pTo, -(Date.parse(to) - Date.parse(end)) / 86400000)), cats)
  for (const c of cur) {
    const p = prev.find((x) => x.id === c.id)?.amount ?? 0
    if (p >= 10000 && c.amount > p * 1.3 && c.amount - p >= 10000) {
      out.push({ level: 'warn', text: `${c.name} subió ${Math.round(((c.amount - p) / p) * 100)}% contra el período anterior (${money(p)} → ${money(c.amount)}).` })
    }
  }
  // 4) Deudas altas con proveedores
  for (const [sid, debt] of supplierDebts(all)) {
    const supName = suppliers.find((s) => s.id === sid)?.name || 'un proveedor'
    if (debt >= 100000) out.push({ level: 'warn', text: `Le debés ${money(debt)} a ${supName}.` })
  }
  // 5) Faltantes de caja en los últimos 7 días
  const week = cashDays.filter((d) => d.closedAt && d.date > addDays(today, -7) && (d.difference ?? 0) < 0)
  if (week.length >= 2) {
    const lost = Math.abs(week.reduce((a, d) => a + (d.difference ?? 0), 0))
    out.push({ level: 'bad', text: `Faltó plata en la caja ${week.length} días esta semana (en total ${money(lost)}).` })
  }
  // 6) Gastos fijos vencidos
  const ym = monthOf(today), dayNum = Number(today.slice(8, 10))
  const late = fixed.filter((f) => f.active && f.dueDay < dayNum && !all.some((m) => m.fixedId === f.id && m.period === ym))
  if (late.length) out.push({ level: 'warn', text: `Gastos fijos vencidos: ${late.map((f) => f.name).join(', ')}.` })
  return out
}

