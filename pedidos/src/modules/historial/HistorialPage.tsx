// Historial de pedidos: TODOS los pedidos (web y cargados a mano), de cualquier día y en cualquier estado.
// Cada renglón muestra en qué va (Nuevo / Cocina / Camino / Entregado / Cancelado) y si está pago.
// Filtros: Todos · Por cobrar · Entregados sin pagar · Cancelados. Períodos: Hoy / Semana / Mes / Fechas.
// Se llega con ?f=cobrar o ?f=entregados desde el tablero y desde "Te deben".
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Loading } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { Row, RowActions, RowList } from '../../components/Rows'
import { db } from '../../data'
import { balanceOf, dayLabel, reminderMessage, waLink, type Encargo } from '../../lib/encargos'
import { addDays, FIN } from '../../lib/finance'
import { money } from '../../lib/format'
import { dateTimeIn } from '../../lib/schedule'
import type { Order } from '../../lib/types'
import { itemLine } from '../../lib/whatsapp'
import { announceOrdersChanged, ORDERS_CHANGED } from '../admin/NewOrdersBar'
import { LegacySale } from '../admin/OrdersPage'
import { friendly, useAdmin } from '../admin/context'
import { onDbChange } from '../admin/live'
import { ChargeForm, EncargoForm } from '../encargos/EncargoForm'
import { EncargoCard, NotReady, type FormState } from '../encargos/EncargosPage'
import { confirmErrorText, confirmWebOrder } from '../encargos/confirmOrder'
import '../encargos/encargos.css'
import '../finance/finance.css'
import { FinanceProvider, useFin } from '../finance/store'

type Filter = 'todos' | 'cobrar' | 'entregados' | 'cancelados'
type Period = 'hoy' | 'semana' | 'mes' | 'todo' | 'fechas'

/** Un renglón del historial: o un encargo (todo pedido confirmado o cargado a mano) o un pedido web sin encargo */
type Item =
  | { kind: 'enc'; id: string; date: string; time: string; name: string; e: Encargo; due: number }
  | { kind: 'web'; id: string; date: string; time: string; name: string; o: Order; due: number }

export function HistorialPage() {
  return <FinanceProvider><Historial /></FinanceProvider>
}

function Historial() {
  const fin = useFin()
  const { catalog, notify, confirm } = useAdmin()
  const tz = catalog!.settings.timezone
  const [params, setParams] = useSearchParams()
  const preset = params.get('f') as Filter | null
  const [filter, setFilter] = useState<Filter>(preset && ['cobrar', 'entregados', 'cancelados'].includes(preset) ? preset : 'todos')
  const onlyDay = params.get('d') // desde "Te deben" del tablero: solo ese día
  const [period, setPeriod] = useState<Period>(onlyDay ? 'fechas' : preset ? 'todo' : 'semana')
  const [from, setFrom] = useState(() => onlyDay ?? addDays(fin.today, -30))
  const [to, setTo] = useState(onlyDay ?? fin.today)
  const [q, setQ] = useState('')
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [openWeb, setOpenWeb] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(null)
  const [charge, setCharge] = useState<Encargo | null>(null)
  const [legacy, setLegacy] = useState<Order | null>(null)
  const [remind, setRemind] = useState(false)

  useEffect(() => { if (preset || onlyDay) setParams({}, { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const load = () => db.listOrders(300).then(setOrders).catch(() => setOrders((o) => o ?? []))
  useEffect(() => {
    void load()
    const on = () => { void load() }
    const off = onDbChange((t) => { if (t === 'orders' || t === '*') void load() })
    window.addEventListener(ORDERS_CHANGED, on)
    return () => { off(); window.removeEventListener(ORDERS_CHANGED, on) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Todo junto en una sola lista
  const all = useMemo<Item[]>(() => {
    const out: Item[] = []
    const withEnc = new Set<string>()
    for (const e of fin.encargos) {
      if (e.orderId) withEnc.add(e.orderId)
      const due = balanceOf(e, fin.movs)
      const time = (e.timeSlot.match(/(\d{1,2}):(\d{2})/)?.[0] ?? '').padStart(5, '0')
      out.push({ kind: 'enc', id: e.id, date: e.deliveryDate, time, name: e.customerName, e, due })
    }
    for (const o of orders ?? []) {
      if (!o.id || withEnc.has(o.id)) continue
      const at = o.createdAt ? dateTimeIn(tz, new Date(o.createdAt)) : { date: fin.today, time: '' }
      const st = o.status ?? 'pending'
      const due = st === 'confirmed' && o.finalTotal == null ? o.total : 0 // confirmados de antes, sin venta registrada
      out.push({ kind: 'web', id: o.id, date: at.date, time: at.time, name: o.customerName, o, due })
    }
    return out
  }, [fin.encargos, fin.movs, orders, tz, fin.today])

  const isCancelled = (it: Item) => (it.kind === 'enc' ? it.e.status === 'cancelled' : it.o.status === 'cancelled')
  // Cuenta corriente no es "cobrar al entregar": va en Por cobrar, pero no en Entregados sin pagar
  const isDeliveredUnpaid = (it: Item) => it.kind === 'enc' && it.e.status === 'delivered' && it.e.payMode !== 'account' && it.due > 0
  const pass = (it: Item, f: Filter) =>
    f === 'todos' ? true : f === 'cobrar' ? it.due > 0 && it.date <= fin.today : f === 'entregados' ? isDeliveredUnpaid(it) : isCancelled(it)

  const range: [string | null, string | null] =
    period === 'hoy' ? [fin.today, fin.today]
      : period === 'semana' ? [addDays(fin.today, -6), null]
        : period === 'mes' ? [addDays(fin.today, -29), null]
          : period === 'fechas' ? [from, to] : [null, null]
  const needle = q.trim().toLowerCase()
  const inView = all.filter((it) =>
    (!range[0] || it.date >= range[0]) && (!range[1] || it.date <= range[1]) &&
    (!needle || it.name.toLowerCase().includes(needle) || (it.kind === 'enc' && it.e.phone.includes(needle))))
  const count = (f: Filter) => inView.filter((it) => pass(it, f)).length
  const shown = inView.filter((it) => pass(it, filter)).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
  const dueOf = (it: Item) => (it.date <= fin.today ? it.due : 0) // lo de días que vienen todavía no se debe
  const dueTotal = shown.reduce((s, it) => s + dueOf(it), 0)
  const sold = shown.filter((it) => !isCancelled(it)).reduce((s, it) => s + (it.kind === 'enc' ? it.e.total : it.o.finalTotal ?? it.o.total), 0)

  // Deudores de lo que se está viendo (para "Recordar a todos"): uno por cliente, con lo que debe en total
  const debtors = (() => {
    const map = new Map<string, { name: string; phone: string; debt: number; n: number }>()
    for (const it of shown) {
      if (it.kind !== 'enc' || dueOf(it) <= 0) continue
      const k = it.e.customerId ?? it.e.customerName.trim().toLowerCase()
      const phone = it.e.phone || fin.customers.find((c) => c.id === it.e.customerId)?.phone || ''
      const cur = map.get(k) ?? { name: it.e.customerName, phone, debt: 0, n: 0 }
      cur.debt += dueOf(it); cur.n += 1; if (!cur.phone) cur.phone = phone
      map.set(k, cur)
    }
    return [...map.values()].sort((a, b) => b.debt - a.debt)
  })()

  // Agrupado por día
  const groups: { date: string; items: Item[] }[] = []
  for (const it of shown) {
    const g = groups[groups.length - 1]
    if (g && g.date === it.date) g.items.push(it); else groups.push({ date: it.date, items: [it] })
  }
  const dayName = (d: string) => (d === fin.today ? 'Hoy' : d === addDays(fin.today, -1) ? 'Ayer' : d === addDays(fin.today, 1) ? 'Mañana' : dayLabel(d))

  async function confirmOrder(o: Order, thenEdit = false) {
    if (!fin.encargosReady) { notify('Falta activar Encargos en la base de datos (correr 06-encargos.sql).', 'error'); return }
    setBusy(o.id ?? null)
    try {
      const date = await confirmWebOrder(o, catalog!.settings)
      announceOrdersChanged()
      // Confirmar y agregar platos: se abre el pedido recién pasado a cocina
      if (thenEdit) { const enc = (await db.finList<Encargo>(FIN.encargos)).find((x) => x.orderId === o.id); void fin.reload(['enc']); if (enc) { fin.patchLocal('encargos', [enc]); setForm({ initial: enc }); return } }
      notify(date && date !== fin.today ? `Pedido confirmado para el ${dayLabel(date)}` : 'Pedido confirmado: pasó a la cocina')
    } catch (err) { notify(confirmErrorText(friendly(err)), 'error') } finally { setBusy(null) }
  }
  async function setOrderStatus(o: Order, status: 'pending' | 'cancelled') {
    try { await db.updateOrder(o.id!, { status }); announceOrdersChanged(); notify(status === 'cancelled' ? 'Marcado como cancelado' : 'Volvió a Nuevo') } catch (err) { notify(friendly(err), 'error') }
  }
  async function removeOrder(o: Order) {
    if (await confirm({ title: `¿Borrar el pedido de ${o.customerName}?`, body: 'Se borra de la lista para siempre.', yes: 'Sí, borrar', danger: true })) {
      try { await db.deleteOrder(o.id!); notify('Pedido borrado'); void load() } catch { notify('No se pudo borrar.', 'error') }
    }
  }

  if (!fin.ready) return <Loading text="Cargando pedidos…" />
  if (!fin.encargosReady) return <NotReady />

  const F = (f: Filter, label: string) => (
    <button role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{label} <small>{count(f)}</small></button>
  )
  const P = (p: Period, label: string) => <button className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>{label}</button>

  return (
    <div className="page fin enc">
      <div className="page-head">
        <h1 className="page-title">Historial de pedidos</h1>
        <button className="btn" onClick={() => setForm({})}><Icon name="mas" />Nuevo pedido</button>
      </div>

      <div className="lsummary" aria-live="polite">
        {filter === 'cobrar' || filter === 'entregados'
          ? dueTotal > 0
            ? <><span>Te deben</span><b className="neg">{money(dueTotal)}</b><span>en {shown.length} {shown.length === 1 ? 'pedido' : 'pedidos'}{filter === 'entregados' ? ' ya entregados' : ''}</span></>
            : <><span>Nadie debe nada</span><b>✓</b></>
          : <><span>{shown.length === 1 ? 'Pedido' : 'Pedidos'}</span><b>{shown.length}</b>{filter !== 'cancelados' && <><span>Vendido</span><b>{money(sold)}</b></>}{dueTotal > 0 && <><span>Falta cobrar</span><b className="neg">{money(dueTotal)}</b></>}</>}
      </div>

      {(filter === 'cobrar' || filter === 'entregados') && debtors.some((d) => d.phone) && (
        <button className="btn soft" onClick={() => setRemind(true)}><Icon name="chat" size={18} />Recordar a todos por WhatsApp ({debtors.filter((d) => d.phone).length})</button>
      )}
      <label className="search adm-search"><Icon name="buscar" size={20} /><span className="sr-only">Buscar cliente</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o teléfono" /></label>
      <div className="lfilters" role="tablist" aria-label="Qué pedidos">
        {F('todos', 'Todos')}{F('cobrar', 'Por cobrar')}{F('entregados', 'Entregados sin pagar')}{F('cancelados', 'Cancelados')}
      </div>
      <div className="lfilters" role="group" aria-label="De qué días">
        {P('hoy', 'Hoy')}{P('semana', 'Semana')}{P('mes', 'Mes')}{P('todo', 'Todo')}{P('fechas', 'Elegir fechas')}
      </div>
      {period === 'fechas' && (
        <div className="hist-dates">
          <label className="field"><span>Desde</span><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="field"><span>Hasta</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
      )}

      {orders === null && <p className="muted">Cargando…</p>}
      {orders !== null && shown.length === 0 && (
        <p className="bempty">{filter === 'entregados' ? 'No hay pedidos entregados sin pagar. ✓' : filter === 'cobrar' ? 'No hay nada por cobrar. ✓' : filter === 'cancelados' ? 'No hay pedidos cancelados en esos días.' : 'No hay pedidos en esos días.'}</p>
      )}

      {groups.map((g) => (
        <section key={g.date}>
          <h2 className="lgroup-h">{dayName(g.date)} <small>{g.items.length} {g.items.length === 1 ? 'pedido' : 'pedidos'}{g.items.some((i) => dueOf(i) > 0) ? ` · falta ${money(g.items.reduce((s, i) => s + dueOf(i), 0))}` : ''}</small></h2>
          <RowList>
            {g.items.map((it) => it.kind === 'enc'
              ? <EncargoCard key={it.id} e={it.e} setForm={setForm} setCharge={setCharge} showDate={period !== 'hoy'} />
              : (() => {
                const o = it.o
                const st = o.status ?? 'pending'
                const open = openWeb === o.id
                const chip = st === 'pending' ? 'Nuevo · sin confirmar' : st === 'cancelled' ? 'Cancelado' : it.due > 0 ? `Debe ${money(it.due)}` : 'Pagado'
                const kind = st === 'pending' ? 'warn' : st === 'cancelled' ? 'muted' : it.due > 0 ? 'debe' : 'ok'
                return (
                  <Row key={it.id} open={open} onToggle={() => setOpenWeb(open ? null : o.id!)} className={st === 'cancelled' ? 'muted-row' : ''}
                    lead={it.time || '—'} title={o.customerName}
                    sub={`🌐 Web · ${money(o.finalTotal ?? o.total)} · ${o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}`}
                    chip={chip} chipKind={kind}>
                    <pre className="mini-pre">{o.items.map(itemLine).join('\n')}</pre>
                    <p className="detail">{[o.code, o.fulfillment === 'delivery' ? `📍 ${o.address}` : '🏠 Retira', o.timeSlot && `🕐 ${o.timeSlot}`, o.payment && `💳 ${o.payment}`].filter(Boolean).join(' · ')}</p>
                    {o.notes && <p className="detail">{o.notes}</p>}
                    <RowActions>
                      {st === 'pending' && <button className="btn soft" disabled={busy === o.id} onClick={() => void confirmOrder(o, true)}><Icon name="mas" size={18} />Confirmar y agregar o cambiar platos</button>}
                      {st === 'pending' && <button className="btn" disabled={busy === o.id} onClick={() => void confirmOrder(o)}><Icon name="check" size={18} />{busy === o.id ? 'Confirmando…' : 'Confirmar pedido'}</button>}
                      {it.due > 0 && <button className="btn" onClick={() => setLegacy(o)}><Icon name="billete" size={18} />Registrar venta</button>}
                      {st === 'pending' && <button className="btn ghost" onClick={() => void setOrderStatus(o, 'cancelled')}><Icon name="cerrar" size={18} />Cancelar</button>}
                      {st === 'cancelled' && <button className="btn ghost" onClick={() => void setOrderStatus(o, 'pending')}><Icon name="volver" size={18} />Volver a Nuevo</button>}
                      <button className="btn ghost" onClick={() => void removeOrder(o)}><Icon name="basura" size={18} />Borrar</button>
                    </RowActions>
                  </Row>
                )
              })())}
          </RowList>
        </section>
      ))}

      {form && <EncargoForm key={form.initial?.id ?? form.copyFrom?.id ?? 'nuevo'} {...form} onClose={() => setForm(null)} />}
      {charge && <ChargeForm encargo={charge} left={balanceOf(charge, fin.movs)} onClose={() => setCharge(null)} />}
      {remind && <RemindAll debtors={debtors} business={catalog!.settings.businessName} onClose={() => setRemind(false)} />}
      {legacy && <LegacySale order={legacy} onClose={() => setLegacy(null)} onDone={() => { setLegacy(null); void load() }} />}
    </div>
  )
}

/** Recordar a todos: va abriendo el WhatsApp de cada deudor con el mensaje listo (uno por toque, el navegador no deja abrir varios juntos) */
function RemindAll({ debtors, business, onClose }: { debtors: { name: string; phone: string; debt: number; n: number }[]; business: string; onClose: () => void }) {
  const [sent, setSent] = useState<Set<string>>(new Set())
  const list = debtors.filter((d) => d.phone)
  const next = list.find((d) => !sent.has(d.phone + d.name))
  const link = (d: (typeof list)[number]) => waLink(d.phone, reminderMessage(d.name, d.debt, d.n === 1 ? '1 pedido' : `${d.n} pedidos`, business))
  const mark = (d: (typeof list)[number]) => setSent((p) => new Set(p).add(d.phone + d.name))
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="ra-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head"><h2 id="ra-t">Recordar pagos</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
          <p className="muted">Tocá <b>Enviar</b>: se abre WhatsApp con el mensaje listo. Mandalo, volvé acá y seguí con el próximo.</p>
          <ul className="lrow-sub-list">
            {list.map((d) => {
              const done = sent.has(d.phone + d.name)
              return (
                <li key={d.phone + d.name}>
                  <span className="grow"><b>{d.name}</b> · debe {money(d.debt)}</span>
                  {done ? <span className="ok">✓ Enviado</span>
                    : <a className="btn sm" href={link(d)} target="_blank" rel="noreferrer" onClick={() => mark(d)}><Icon name="chat" size={16} />Enviar</a>}
                </li>
              )
            })}
          </ul>
          {debtors.length > list.length && <p className="muted small">{debtors.length - list.length} sin teléfono cargado (no se les puede mandar).</p>}
        </div>
        <div className="sheet-actions">
          {next
            ? <a className="btn lg grow" href={link(next)} target="_blank" rel="noreferrer" onClick={() => mark(next)}><Icon name="chat" />Enviar a {next.name}</a>
            : <button className="btn lg grow" onClick={onClose}><Icon name="check" />Listo, se mandaron todos</button>}
        </div>
      </div>
    </div>
  )
}
