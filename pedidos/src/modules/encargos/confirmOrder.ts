// Confirmar un pedido web: pasa a Encargos y el cliente se agenda solo si no estaba.
// - Entra en una franja (cada N minutos, Configuración → Cada) que tenga lugar (tope: "Pedidos por franja"):
//   la de la hora que eligió o, si está llena, la siguiente con lugar.
// - "Lo antes posible": desde la hora de llegada + N minutos (Configuración, por defecto 40), igual que arriba.
// - Entra al final de la lista de entregas del día (después se puede arrastrar).
// Lo usan "Pedidos recibidos" y el aviso de pedidos nuevos de arriba del panel.
import { db, newId } from '../../data'
import { customerRow, encargoFromOrder, freeBucketFrom, nextPosition, orderColumnsReady, slotTime, type Customer, type Encargo } from '../../lib/encargos'
import { FIN } from '../../lib/finance'
import { addMinutes, dateTimeIn, slotRules } from '../../lib/schedule'
import type { Order, Settings } from '../../lib/types'

/** Mensaje claro si falta correr algún SQL */
export function confirmErrorText(msg: string) {
  if (/order_id/i.test(msg)) return 'Falta un paso en la base de datos: correr 07-clientes-y-pedidos.sql en Supabase.'
  if (/position|fixed/i.test(msg)) return 'Falta un paso en la base de datos: correr 08-horarios-y-orden.sql en Supabase.'
  if (/dispatched/i.test(msg)) return 'Falta un paso en la base de datos: correr 09-entregas.sql en Supabase.'
  if (/encargos|customers|relation|schema cache/i.test(msg)) return 'Falta activar Encargos en la base de datos (correr 06-encargos.sql).'
  return msg
}

/** Tamaño de franja según cómo se entrega */
export const stepFor = (s: Settings, fulfillment: 'delivery' | 'pickup') => Math.max(5, (fulfillment === 'pickup' ? s.pickup.step : s.delivery.step) || 15)

/** Devuelve el día (AAAA-MM-DD) para el que quedó el encargo */
export async function confirmWebOrder(o: Order, s: Settings): Promise<string | null> {
  if (!o.id) throw new Error('El pedido no tiene identificador.')
  const [customers, encargos] = await Promise.all([db.finList<Customer>(FIN.customers), db.finList<Encargo>(FIN.encargos)])
  const name = o.customerName.trim()
  let c = customers.find((x) => x.name.trim().toLowerCase() === name.toLowerCase())
  if (!c) {
    c = { id: newId(), name, phone: '', address: o.fulfillment === 'delivery' ? (o.address ?? '') : '', notes: '' }
    await db.finSave(FIN.customers, customerRow(c))
  }
  let date: string | null = encargos.find((e) => e.orderId === o.id)?.deliveryDate ?? null
  if (!encargos.some((e) => e.orderId === o.id)) {
    const now = dateTimeIn(s.timezone, new Date())
    const enc = encargoFromOrder(o, c.id, c.phone, now.date, newId())
    const step = stepFor(s, enc.fulfillment), cap = slotRules(s).limit
    const wanted = slotTime(enc.timeSlot)
    if (wanted) {
      // Eligió hora: entra en esa franja o en la siguiente con lugar
      const b = freeBucketFrom(encargos, enc.deliveryDate, wanted, step, cap)
      enc.timeSlot = `${b} h`
    } else {
      // Lo antes posible: llegada + N minutos (si se confirma otro día, desde ahora)
      const arrived = o.createdAt ? dateTimeIn(s.timezone, new Date(o.createdAt)) : now
      const base = arrived.date < now.date ? now : arrived
      enc.deliveryDate = base.date
      enc.timeSlot = `${freeBucketFrom(encargos, base.date, addMinutes(base.time, slotRules(s).asap), step, cap)} h (lo antes posible)`
    }
    if (orderColumnsReady(encargos)) enc.position = nextPosition(encargos, enc.deliveryDate)
    await db.finSave<Encargo>(FIN.encargos, enc)
    date = enc.deliveryDate
  }
  await db.updateOrder(o.id, { status: 'confirmed', finalTotal: null })
  return date
}
