// Aviso arriba del panel: "+N pedidos nuevos". Al tocarlo se ven los pedidos web sin confirmar
// y se confirman ahí mismo (pasan a Encargos). Revisa cada 30 segundos y al volver a la pestaña.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { money } from '../../lib/format'
import type { Order } from '../../lib/types'
import { itemLine } from '../../lib/whatsapp'
import { confirmErrorText, confirmWebOrder } from '../encargos/confirmOrder'
import '../finance/finance.css'
import { friendly, useAdmin } from './context'
import { onDbChange } from './live'

/** Avisar a otras pantallas (Pedidos recibidos, Encargos) que cambiaron los pedidos */
export const ORDERS_CHANGED = 'as-orders-changed'
export const announceOrdersChanged = () => window.dispatchEvent(new Event(ORDERS_CHANGED))


export function NewOrdersBar() {
  const { catalog, notify, confirm } = useAdmin()
  const loc = useLocation()
  const [pending, setPending] = useState<Order[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const prev = useRef<number | null>(null)

  const load = useCallback(async () => {
    try {
      const list = (await db.listOrders(60)).filter((o) => (o.status ?? 'pending') === 'pending')
      // Si entró uno nuevo (no en la primera carga), el celular vibra un poquito
      if (prev.current !== null && list.length > prev.current) { try { navigator.vibrate?.(200) } catch { /* nada */ } }
      prev.current = list.length
      setPending(list)
    } catch { /* sin conexión: se reintenta en la próxima vuelta */ }
  }, [])

  useEffect(() => {
    void load()
    // Se actualiza solo: al instante si entra un pedido (tiempo real) o cada 5 segundos si no hay tiempo real
    const off = onDbChange((table) => { if (table === 'orders' || table === '*') void load() })
    window.addEventListener(ORDERS_CHANGED, load)
    return () => { off(); window.removeEventListener(ORDERS_CHANGED, load) }
  }, [load])

  useEffect(() => { if (open && pending.length === 0) setOpen(false) }, [open, pending.length])

  async function doConfirm(o: Order) {
    setBusy(o.id ?? null)
    try {
      await confirmWebOrder(o, catalog!.settings)
      notify(`Pedido de ${o.customerName} confirmado: quedó en Encargos`)
      announceOrdersChanged()
    } catch (err) { notify(confirmErrorText(friendly(err)), 'error') } finally { setBusy(null) }
  }
  async function doCancel(o: Order) {
    if (!(await confirm({ title: `¿El pedido de ${o.customerName} no se concretó?`, body: 'Queda marcado como "No se concretó" en Pedidos recibidos.', yes: 'Sí, no se concretó', danger: true }))) return
    setBusy(o.id ?? null)
    try { await db.updateOrder(o.id!, { status: 'cancelled', finalTotal: null }); notify('Marcado como no concretado'); announceOrdersChanged() }
    catch (err) { notify(friendly(err), 'error') } finally { setBusy(null) }
  }

  if (pending.length === 0) return null
  const onOrdersPage = loc.pathname.startsWith('/admin/pedidos')
  // En el Inicio la franja no se muestra (el tablero tiene la pestaña "Nuevos")
  const onHome = /^\/admin\/?$/.test(loc.pathname)
  const time = (iso?: string) => iso ? new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : ''

  return (
    <>
      {/* En el Inicio no hace falta: el tablero ya los muestra en "Nuevos" */}
      {!onOrdersPage && !onHome && (
        <button className="new-orders" onClick={() => setOpen(true)} aria-label={`${pending.length} pedidos nuevos para confirmar`}>
          <span className="no-badge">+{pending.length}</span>
          <span className="grow"><b>{pending.length === 1 ? 'Pedido nuevo' : 'Pedidos nuevos'}</b><small>Tocá para confirmar y pasar a encargo</small></span>
          <Icon name="adelante" />
        </button>
      )}
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="no-t" onClick={(e) => e.stopPropagation()}>
            <div className="fin-form-head"><h2 id="no-t">Pedidos nuevos (+{pending.length})</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
            <div className="fin-form-body">
              <ul className="no-list">
                {pending.map((o) => (
                  <li key={o.id ?? o.code} className="card">
                    <div className="no-top">
                      <span className="grow"><b>{o.customerName}</b><small>{time(o.createdAt)} · {o.code}</small></span>
                      <b className="no-total">{money(o.total)}</b>
                    </div>
                    <pre className="mini-pre">{o.items.map(itemLine).join('\n')}</pre>
                    <p className="no-meta">
                      <Icon name={o.fulfillment === 'delivery' ? 'moto' : 'casa'} size={16} />{o.fulfillment === 'delivery' ? (o.address || 'Envío') : 'Retira en el local'}
                      {o.timeSlot && <> · {o.timeSlot}</>}{o.payment && <> · {o.payment}</>}
                    </p>
                    {o.notes && <p className="no-meta"><Icon name="info" size={16} />{o.notes}</p>}
                    <div className="row-actions">
                      <button className="btn" disabled={busy === o.id} onClick={() => void doConfirm(o)}><Icon name="check" size={18} />{busy === o.id ? 'Confirmando…' : 'Confirmar y pasar a encargo'}</button>
                      <button className="btn ghost" disabled={busy === o.id} onClick={() => void doCancel(o)}><Icon name="cerrar" size={18} />No se concretó</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="sheet-actions">
              <Link className="btn ghost lg grow" to="/admin/pedidos" onClick={() => setOpen(false)}><Icon name="lista" />Ver en Pedidos recibidos</Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
