// Mensajes de WhatsApp con el menú del día (para grupos y listas de difusión).
// Plantilla = encabezado (con {fecha}) + platos del día (se arman solos) + cuerpo fijo (se escribe a mano).
import { money } from './format'
import type { Menu } from './types'

export interface WaTemplate {
  id: string
  name: string
  /** Mostrar precios en los platos del día */
  prices: boolean
  /** Arriba de todo. {fecha} se cambia por el día: "VIERNES 06/11/26" */
  header: string
  /** Todo lo que va después de los platos del día (wraps, ensaladas, guarniciones…) */
  footer: string
}

const up = (s: string) => s.toLocaleUpperCase('es-AR')
/** "A, B o C" */
const joinOr = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} o ${l[l.length - 1]}`)

/** "VIERNES 06/11/26" en la zona del negocio */
export function waDate(tz: string, d = new Date()) {
  try {
    const f = new Intl.DateTimeFormat('es-AR', { timeZone: tz, weekday: 'long', day: '2-digit', month: '2-digit', year: '2-digit' }).formatToParts(d)
    const g = (t: string) => f.find((p) => p.type === t)?.value ?? ''
    return `${up(g('weekday'))} ${g('day')}/${g('month')}/${g('year')}`
  } catch { return '' }
}

/** Un plato como en los mensajes de siempre */
export function waDish(m: Menu, prices: boolean): string {
  const vs = m.variants ?? []
  const lines: string[] = []
  const sameVariantPrice = vs.length > 0 && vs.every((v) => v.price === vs[0].price)
  const titleWithVariants = vs.length ? `${up(m.name)} ${joinOr(vs.map((v) => up(v.name)))}` : up(m.name)
  if (!prices) {
    lines.push(`🟢 ${vs.length && !sameVariantPrice ? `${up(m.name)} (${joinOr(vs.map((v) => v.name))})` : titleWithVariants}`)
  } else if (!vs.length) {
    lines.push(`🟢 (${money(m.price)})`, up(m.name))
  } else if (sameVariantPrice) {
    lines.push(`🟢 (${money(vs[0].price)})`, titleWithVariants)
  } else {
    const [first, ...rest] = vs
    lines.push(`🟢 (${money(first.price)} ${first.name})`)
    if (rest.length) lines.push(`(${rest.map((v) => `${money(v.price)} ${v.name}`).join(' / ')})`)
    lines.push('', up(m.name))
  }
  if (m.hasSide) lines.push('Con Guarnición a elección.')
  return lines.join('\n')
}

/** El mensaje completo */
export function waMessage(t: WaTemplate, dishes: Menu[], fecha: string) {
  const parts = [t.header.replace(/\{fecha\}/g, fecha).trim()]
  if (dishes.length) parts.push(dishes.map((m) => waDish(m, t.prices)).join('\n\n'))
  if (t.footer.trim()) parts.push(t.footer.trim())
  return parts.join('\n\n')
}
