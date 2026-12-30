// Horarios: si la tienda toma pedidos ahora y qué horarios de entrega ofrecer.
import type { Settings, TimeWindow } from './types'

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
const toHHMM = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** Día de la semana (0-6) y minutos del día en la zona horaria del negocio */
export function nowIn(tz: string, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
    return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
  } catch {
    return { day: date.getDay(), minutes: date.getHours() * 60 + date.getMinutes() }
  }
}

export type StoreStatus =
  | { open: true; closesAt: string }
  | { open: false; reason: 'manual' | 'day' | 'early' | 'late'; next?: string }

/**
 * ¿La web toma pedidos? Siempre, salvo que se apague a mano (Inicio → Cerrar).
 * Los días y horarios de la configuración son de ENTREGA: si alguien pide de noche o un día sin reparto,
 * elige un horario del próximo día de entregas.
 */
export function storeStatus(s: Settings): StoreStatus {
  return s.ordersEnabled ? { open: true, closesAt: '' } : { open: false, reason: 'manual' }
}

/** ¿Hoy hay entregas? (es día de reparto y todavía queda algún horario de envío o retiro) */
export function deliversToday(s: Settings, date = new Date()) {
  const { day } = nowIn(s.timezone, date)
  if (!s.days.includes(day)) return false
  return timeSlots(s.delivery, s.timezone, 30, date).length > 0 || timeSlots(s.pickup, s.timezone, 30, date).length > 0
}

/** Horarios que ve el cliente (horas sueltas cada `step` minutos: 12:00 h, 12:15 h…). Omite los que ya no se llegan a cumplir. */
export function timeSlots(w: TimeWindow, tz: string, leadMinutes = 30, date = new Date()): string[] {
  if (!w.enabled) return []
  const step = Math.max(5, w.step || 15)
  const { minutes } = nowIn(tz, date)
  const out: string[] = []
  for (let t = toMin(w.start); t <= toMin(w.end); t += step) {
    if (t < minutes + leadMinutes) continue
    out.push(`${toHHMM(t)} h`)
  }
  return out
}

/** Valores de los avisos de horario (con sus valores por defecto) */
export const slotRules = (s: Settings) => ({ limit: s.slotLimit ?? 3, window: s.slotWindow ?? 15, asap: s.asapMinutes ?? 40 })

/** HH:MM + minutos (puede pasar de las 24 h: se corta en 23:59) */
export const addMinutes = (hhmm: string, min: number) => toHHMM(Math.min(toMin(hhmm) + min, 23 * 60 + 59))

/** Fecha (AAAA-MM-DD) y hora (HH:MM) de un momento, en la zona del negocio */
export function dateTimeIn(tz: string, d: Date) {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)
    const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00'
    return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` }
  } catch { return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) } }
}
export const minutesBetween = (a: string, b: string) => Math.abs(toMin(a) - toMin(b))

/** Fecha AAAA-MM-DD de hoy en la zona del negocio */
function isoIn(tz: string, date = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date) }
  catch { return date.toISOString().slice(0, 10) }
}

/** Próximo día habilitado para pedidos (desde mañana): { iso, short: "lun 09/11", long: "lunes 09/11" } */
export function nextOrderDay(days: number[], tz: string, date = new Date()) {
  const [y, m, d] = isoIn(tz, date).split('-').map(Number)
  for (let i = 1; i <= 7; i++) {
    const t = new Date(Date.UTC(y, m - 1, d + i))
    if (days.length && !days.includes(t.getUTCDay())) continue
    const dd = String(t.getUTCDate()).padStart(2, '0'), mm = String(t.getUTCMonth() + 1).padStart(2, '0')
    return { iso: t.toISOString().slice(0, 10), short: `${DAY_SHORT[t.getUTCDay()].toLowerCase()} ${dd}/${mm}`, long: `${DAY_NAMES[t.getUTCDay()].toLowerCase()} ${dd}/${mm}`, tomorrow: i === 1 }
  }
  return null
}

/** Horarios con día adelante ("lun 09/11 · 12:00 a 12:30 h"): se separan para el encargo */
export function splitDatedSlot(slot: string, todayIso: string): { date: string | null; slot: string } {
  const m = slot.match(/^\S+ (\d{2})\/(\d{2}) · (.*)$/)
  if (!m) return { date: null, slot }
  let year = Number(todayIso.slice(0, 4))
  let iso = `${year}-${m[2]}-${m[1]}`
  if (iso < todayIso) { year += 1; iso = `${year}-${m[2]}-${m[1]}` } // fin de año: diciembre → enero
  return { date: iso, slot: m[3] }
}
