// Pedidos que se enviaron desde la web (queda un registro aunque el cliente no toque "Enviar" en WhatsApp).
// 1) Confirmar pedido: pasa a Encargos (para hoy, pendiente de pago). No toca Finanzas.
// 2) Cobrar: desde acá o desde Encargos. Recién ahí entra la venta en Finanzas. Con todo cobrado queda "Pagado".
// Pedidos viejos confirmados sin encargo siguen con "Registrar venta" (finalTotal = venta registrada).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Row, RowActions, RowList } from '../../components/Rows'
import { PriceInput } from '../../components/PriceInput'
import { db, newId } from '../../data'
import { balanceOf, paidOf, type Encargo } from '../../lib/encargos'
import { confirmErrorText, confirmWebOrder } from '../encargos/confirmOrder'
import { FIN, itemsFromCart } from '../../lib/finance'
import { money } from '../../lib/format'
import type { Order } from '../../lib/types'
import { itemLine } from '../../lib/whatsapp'
import { ChargeForm } from '../encargos/EncargoForm'
import { announceOrdersChanged, ORDERS_CHANGED } from './NewOrdersBar'
import { FinanceProvider, useFin } from '../finance/store'
import '../finance/finance.css'
import { friendly, useAdmin } from './context'
import { onDbChange } from './live'

type Filter = 'pending' | 'tocollect' | 'all'
type StateKey = 'pending' | 'tocollect' | 'paid' | 'cancelled'

/** Caja sugerida según la forma de pago que eligió el cliente */
const guessAccount = (payment?: string) => {
  const p = (payment || '').toLowerCase()
  if (p.includes('mercado')) return 'mp'
  if (p.includes('transf') || p.includes('banco') || p.includes('débito') || p.includes('debito') || p.includes('tarjeta')) return 'banco'
  return 'efectivo'
}

export function OrdersPage() {
  return <FinanceProvider><Orders /></FinanceProvider>
}

function Orders() {
  const { notify, confirm, catalog } = useAdmin()
  const fin = useFin()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('pending')
  const [legacySale, setLegacySale] = useState<Order | null>(null)
  const [charge, setCharge] = useState<Encargo | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = () => db.listOrders(200).then(setOrders).catch(() => { setOrders([]); notify('No se pudieron cargar los pedidos.', 'error') })
  useEffect(() => {
    void load()
    const on = () => { void load() }
    // Actualización automática (sin avisos de error en cada vuelta)
    const off = onDbChange((table) => { if (table === 'orders' || table === '*') void db.listOrders(200).then(setOrders).catch(() => { /* reintenta en la próxima */ }) })
    window.addEventListener(ORDERS_CHANGED, on)
    return () => { off(); window.removeEventListener(ORDERS_CHANGED, on) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const encOf = (o: Order) => (o.id ? fin.encargos.find((e) => e.orderId === o.id) : undefined)
  function stateOf(o: Order): { key: StateKey; label: string; cls: string } {
    const st = o.status ?? 'pending'
    if (st === 'cancelled') return { key: 'cancelled', label: 'No se concretó', cls: 'cancelled' }
    if (st === 'pending') return { key: 'pending', label: 'Sin confirmar', cls: 'pending' }
    const enc = encOf(o)
    if (enc) {
      const left = balanceOf(enc, fin.movs)
      if (left <= 0) return { key: 'paid', label: 'Pagado', cls: 'confirmed' }
      return { key: 'tocollect', label: paidOf(enc, fin.movs) > 0 ? `En encargos · falta ${money(left)}` : 'En encargos · falta cobrar', cls: 'nosale' }
    }
    return o.finalTotal != null ? { key: 'paid', label: 'Venta registrada', cls: 'confirmed' } : { key: 'tocollect', label: 'Confirmado · falta cobrar', cls: 'nosale' }
  }

  const fmt = (iso?: string) => iso ? new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : ''
  const today = new Date().toDateString()
  const todays = (orders ?? []).filter((o) => o.createdAt && new Date(o.createdAt).toDateString() === today)
  const pendingCount = (orders ?? []).filter((o) => stateOf(o).key === 'pending').length
  const toCollectCount = (orders ?? []).filter((o) => stateOf(o).key === 'tocollect').length
  const shown = (orders ?? []).filter((o) => filter === 'all' || stateOf(o).key === filter)

  async function remove(o: Order) {
    if (!o.id) return
    if (await confirm({ title: `¿Borrar el pedido ${o.code}?`, body: 'Solo se borra de esta lista. Si ya era encargo, el encargo queda.', yes: 'Sí, borrar', danger: true })) {
      try { await db.deleteOrder(o.id); notify('Pedido borrado'); void load() } catch { notify('No se pudo borrar.', 'error') }
    }
  }

  /** Confirmar: el pedido pasa a Encargos (hoy, pendiente de pago). El cliente se agenda solo si no estaba. */
  async function confirmOrder(o: Order) {
    if (!fin.encargosReady) { notify('Falta activar Encargos en la base de datos (correr 06-encargos.sql).', 'error'); return }
    setBusy(o.id ?? null)
    try {
      await confirmWebOrder(o, catalog!.settings)
      announceOrdersChanged()
      notify('Pedido confirmado: quedó en Encargos hasta que se cobre')
    } catch (err) { notify(confirmErrorText(friendly(err)), 'error') } finally { setBusy(null) }
  }

  /** Borra los cobros del pedido en Finanzas. false si no se pudo (el secretario no ve cobros de otros días). */
  async function dropSales(o: Order, enc?: Encargo) {
    const sales = fin.movs.filter((m) => m.kind === 'sale' && ((o.id && m.orderId === o.id) || (enc && m.encargoId === enc.id)))
    const expected = enc ? paidOf(enc, fin.movs) > 0 : o.finalTotal != null
    if (expected && sales.length === 0) { notify('Ese cobro es de otro día: solo el dueño puede deshacerlo.', 'error'); return false }
    for (const m of sales) if (!(await fin.deleteMovement(m))) return false
    return true
  }

  async function setStatus(o: Order, status: 'pending' | 'cancelled') {
    const enc = encOf(o)
    const paid = enc ? paidOf(enc, fin.movs) : (o.finalTotal ?? 0)
    if (paid > 0 && !(await confirm({ title: '¿Seguro?', body: `Este pedido ya tiene ${money(paid)} cobrados. Se borran de Finanzas.`, yes: 'Sí, seguir', danger: true }))) return
    try {
      if (!(await dropSales(o, enc))) return
      if (enc) {
        if (status === 'pending') await db.finDelete(FIN.encargos, enc.id)
        else await db.finSave<Encargo>(FIN.encargos, { ...enc, status: 'cancelled' })
      }
      await db.updateOrder(o.id!, { status, finalTotal: null })
      announceOrdersChanged()
      notify(status === 'pending' ? 'El pedido volvió a "sin confirmar"' : 'Marcado como no concretado')
    } catch (err) { notify(friendly(err), 'error') }
  }

  return (
    <div className="page">
      <h1 className="page-title">Pedidos recibidos</h1>
      <p className="page-help">El historial de los pedidos que llegan por la web. Para el día a día usá <b>Pedidos de hoy</b>.</p>
      <div className="lsummary"><span>Hoy</span><b>{todays.length}</b><span>Sin confirmar</span><b>{pendingCount}</b><span>Falta cobrar</span><b className={toCollectCount ? 'neg' : ''}>{toCollectCount}</b></div>
      <div className="lfilters" role="tablist" aria-label="Filtros">
        <button role="tab" aria-selected={filter === 'pending'} className={filter === 'pending' ? 'on' : ''} onClick={() => setFilter('pending')}>Sin confirmar <small>{pendingCount}</small></button>
        <button role="tab" aria-selected={filter === 'tocollect'} className={filter === 'tocollect' ? 'on' : ''} onClick={() => setFilter('tocollect')}>Sin cobrar <small>{toCollectCount}</small></button>
        <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Todos</button>
      </div>
      {orders === null || !fin.ready ? <p className="muted">Cargando…</p> : shown.length === 0 ? (
        <p className="bempty">{filter === 'pending' ? 'No hay pedidos sin confirmar.' : filter === 'tocollect' ? 'No hay pedidos confirmados sin cobrar.' : 'Todavía no hay pedidos.'}</p>
      ) : (
        <RowList>
          {shown.map((o) => {
            const st = o.status ?? 'pending'
            const ss = stateOf(o)
            const enc = encOf(o)
            const open = openId === o.id
            const kind = ss.key === 'paid' ? 'ok' : ss.key === 'pending' ? 'warn' : ss.key === 'cancelled' ? 'muted' : 'debe'
            const hour = o.createdAt ? new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(o.createdAt)) : ''
            return (
              <Row key={o.id ?? o.code} open={open} onToggle={() => setOpenId(open ? null : o.id ?? null)}
                lead={hour} title={o.customerName}
                sub={`${money(enc ? enc.total : o.finalTotal ?? o.total)} · ${o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}`}
                chip={ss.label} chipKind={kind}>
                <pre className="mini-pre">{o.items.map(itemLine).join('\n')}</pre>
                <p className="detail">{[fmt(o.createdAt), o.code, o.fulfillment === 'delivery' ? `📍 ${o.address}` : '🏠 Retira', o.timeSlot && `🕐 ${o.timeSlot}`, o.payment && `💳 ${o.payment}`].filter(Boolean).join(' · ')}</p>
                {o.notes && <p className="detail">{o.notes}</p>}
                <RowActions>
                  {ss.key === 'pending' && <button className="btn" disabled={busy === o.id} onClick={() => void confirmOrder(o)}><Icon name="check" size={18} />{busy === o.id ? 'Confirmando…' : 'Confirmar pedido'}</button>}
                  {ss.key === 'tocollect' && enc && <button className="btn" onClick={() => setCharge(enc)}><Icon name="billete" size={18} />Cobrar</button>}
                  {ss.key === 'tocollect' && !enc && <button className="btn" onClick={() => setLegacySale(o)}><Icon name="billete" size={18} />Registrar venta</button>}
                  {enc && <Link className="btn ghost" to="/admin"><Icon name="casa" size={18} />Ver en Pedidos de hoy</Link>}
                  {(ss.key === 'pending' || ss.key === 'tocollect') && <button className="btn ghost" onClick={() => void setStatus(o, 'cancelled')}><Icon name="cerrar" size={18} />No se concretó</button>}
                  {st !== 'pending' && <button className="btn ghost" onClick={() => void setStatus(o, 'pending')}><Icon name="volver" size={18} />Volver a sin confirmar</button>}
                  <button className="btn ghost" onClick={() => void remove(o)}><Icon name="basura" size={18} />Borrar de la lista</button>
                </RowActions>
              </Row>
            )
          })}
        </RowList>
      )}
      {charge && <ChargeForm encargo={charge} left={balanceOf(charge, fin.movs)} onClose={() => { setCharge(null); void load() }} />}
      {legacySale && <LegacySale order={legacySale} onClose={() => setLegacySale(null)} onDone={() => { setLegacySale(null); void load() }} />}
    </div>
  )
}

/** Pedidos confirmados antes de que existiera Encargos: registrar la venta directo */
export function LegacySale({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const fin = useFin()
  const { notify } = useAdmin()
  const [amount, setAmount] = useState(order.total)
  const [acc, setAcc] = useState(guessAccount(order.payment))
  const [saving, setSaving] = useState(false)

  async function save() {
    if (amount <= 0) return
    setSaving(true)
    const ok = await fin.saveMovement({
      id: newId(), date: fin.today, kind: 'sale', amount, accountId: acc, orderId: order.id ?? null,
      items: itemsFromCart(order.items), note: `Pedido ${order.code} · ${order.customerName}`,
    }, 'Venta registrada en Finanzas')
    if (ok) {
      try { await db.updateOrder(order.id!, { status: 'confirmed', finalTotal: amount }) } catch { notify('La venta quedó cargada, pero no se pudo marcar el pedido.', 'error') }
      onDone()
    }
    setSaving(false)
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="cs-t" onClick={(e) => e.stopPropagation()}>
        <div className="fin-form-head"><h2 id="cs-t">Registrar venta</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
          <p><b>{order.customerName}</b> · {order.code}</p>
          <pre className="mini-pre">{order.items.map(itemLine).join('\n')}</pre>
          <label className="field"><span>Monto final cobrado <small>(con envío o cambios)</small></span>
            <PriceInput label="Monto final" value={amount} onChange={setAmount} />
            <small>El subtotal del pedido era {money(order.total)}.</small>
          </label>
          <fieldset className="group">
            <legend>¿Dónde entró la plata?{order.payment ? ` (eligió ${order.payment})` : ''}</legend>
            <div className="acc-pick">
              {fin.accounts.filter((a) => a.active).map((a) => (
                <label key={a.id} className="choice big"><input type="radio" checked={acc === a.id} onChange={() => setAcc(a.id)} /><span className="grow">{a.name}</span></label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" onClick={() => void save()} disabled={saving || amount <= 0}><Icon name="check" />{saving ? 'Guardando…' : 'Registrar venta'}</button>
        </div>
      </div>
    </div>
  )
}
