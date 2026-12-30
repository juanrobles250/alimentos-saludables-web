// Arma el mensaje del pedido y el link de WhatsApp.
import { digits, money } from './format'
import type { CartItem, Order, Settings } from './types'

export function itemLine(it: CartItem) {
  const parts = [it.name]
  if (it.variant) parts.push(it.variant.name)
  const price = it.special ? 'precio a confirmar' : money(it.unitPrice * it.qty)
  let line = it.special ? `• ${it.name} — ${price}` : `• ${it.qty} x ${parts.join(' · ')} — ${price}`
  const extra: string[] = []
  if (it.side) extra.push(`Guarnición: ${it.side}${it.sidePrice ? ` (+${money(it.sidePrice)})` : ''}`)
  if (it.options.length) extra.push(it.options.map((o) => o.name).join(', '))
  if (it.notes) extra.push(it.special ? `“${it.notes}”` : `Nota: ${it.notes}`)
  if (extra.length) line += `\n   ${extra.join(' · ')}`
  return line
}

export function buildMessage(order: Order, s: Settings) {
  const lines: string[] = []
  lines.push(s.greeting || '¡Hola! Quiero hacer este pedido:')
  lines.push('')
  lines.push(`*Pedido ${order.code}*`)
  order.items.forEach((it) => lines.push(itemLine(it)))
  lines.push('')
  const hasSpecial = order.items.some((i) => i.special)
  const hasPriced = order.items.some((i) => !i.special)
  if (hasPriced) lines.push(`*Subtotal: ${money(order.total)}*${hasSpecial ? ' + pedido especial' : ''}${order.fulfillment === 'delivery' ? ' + envío' : ''}`)
  else lines.push('*Subtotal: a confirmar*')
  if (s.priceNote) lines.push(`_${s.priceNote}_`)
  lines.push('')
  lines.push(`👤 *Nombre:* ${order.customerName}`)
  if (order.fulfillment === 'delivery') {
    lines.push(`🛵 *Envío a domicilio:* ${order.address ?? ''}`)
    if (s.deliveryNote) lines.push(`   ${s.deliveryNote}`)
  } else {
    lines.push(`🏠 *Retiro en el local*${s.pickupAddress ? `: ${s.pickupAddress}` : ''}`)
  }
  if (order.timeSlot) lines.push(`🕐 *Horario:* ${order.timeSlot}`)
  if (order.payment) {
    lines.push(`💵 *Pago:* ${order.payment}`)
    const pm = s.paymentMethods.find((p) => p.name === order.payment)
    if (pm?.details) lines.push(`   ${pm.details}`)
  }
  if (order.notes) lines.push(`📝 *Comentarios:* ${order.notes}`)
  lines.push('')
  lines.push('¡Gracias! 💚')
  return lines.join('\n')
}

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`

/** Fecha del pedido en la zona horaria del negocio: 08/11/26 */
export function orderDate(tz: string, date = new Date()) {
  try {
    return new Intl.DateTimeFormat('es-AR', { timeZone: tz, day: '2-digit', month: '2-digit', year: '2-digit' }).format(date)
  } catch {
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).slice(-2)}`
  }
}

/** Código del pedido: AS-08/11/26-3 (el número lo da la base de datos, correlativo por día) */
export const formatOrderCode = (tz: string, n: number | string, date = new Date()) => `AS-${orderDate(tz, date)}-${n}`

/** Si no hay conexión con la base, se usa la hora para que el código siga siendo único: AS-08/11/26-1432 */
export function fallbackOrderCode(tz: string, date = new Date()) {
  const hm = new Intl.DateTimeFormat('es-AR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).replace(':', '')
  return formatOrderCode(tz, hm, date)
}
