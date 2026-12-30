// Encargos (pedidos programados): próximos, lista de cocina y lista de entregas.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Loading } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { Row, RowActions } from '../../components/Rows'
import { db } from '../../data'
import { balanceOf, salesOf, byDeliveryOrder, confirmMessage, dayLabel, itemLabel, kitchenList, payChip, slotTime, waLink, type Encargo } from '../../lib/encargos'
import { addDays, FIN } from '../../lib/finance'
import { money } from '../../lib/format'
import { friendly, useAdmin } from '../admin/context'
import { FinanceProvider, useFin } from '../finance/store'
import '../finance/finance.css'
import { ChargeForm, EncargoForm } from './EncargoForm'
import './encargos.css'

export function EncargosPage() {
  return <FinanceProvider><Encargos /></FinanceProvider>
}

type Tab = 'proximos' | 'cocina' | 'entregas'
export type FormState = { initial?: Encargo; copyFrom?: Encargo; customer?: import('../../lib/encargos').Customer } | null

function Encargos() {
  const fin = useFin()
  const [tab, setTab] = useState<Tab>(() => { try { return (sessionStorage.getItem('as-enc-tab') as Tab) || 'proximos' } catch { return 'proximos' } })
  // Desde el Inicio se llega con ?nuevo=1: abre directo el formulario de encargo nuevo
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState<FormState>(() => (params.get('nuevo') ? {} : null))
  useEffect(() => { if (params.get('nuevo')) setParams({}, { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [charge, setCharge] = useState<Encargo | null>(null)
  const go = (t: Tab) => { setTab(t); try { sessionStorage.setItem('as-enc-tab', t) } catch { /* nada */ } }

  if (!fin.ready) return <Loading text="Cargando encargos…" />
  if (!fin.encargosReady) return <NotReady />

  return (
    <div className="page fin enc">
      <div className="page-head">
        <h1 className="page-title">Encargos</h1>
        <button className="btn" onClick={() => setForm({})}><Icon name="mas" />Nuevo pedido</button>
      </div>
      <nav className="fin-tabs" aria-label="Secciones de encargos">
        {([['proximos', 'Próximos', 'reloj'], ['cocina', 'Qué cocinar', 'olla'], ['entregas', 'Entregas', 'moto']] as const).map(([id, l, ic]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={ic} size={20} />{l}</button>
        ))}
      </nav>
      {tab === 'proximos' && <Upcoming setForm={setForm} setCharge={setCharge} />}
      {tab === 'cocina' && <Kitchen />}
      {tab === 'entregas' && <Deliveries setCharge={setCharge} />}
      {form && <EncargoForm key={form.initial?.id ?? form.copyFrom?.id ?? 'nuevo'} {...form} onClose={() => setForm(null)} />}
      {charge && <ChargeForm encargo={charge} left={balanceOf(charge, fin.movs)} onClose={() => setCharge(null)} />}
    </div>
  )
}

export function NotReady() {
  return (
    <div className="page">
      <h1 className="page-title">Encargos y clientes</h1>
      <div className="notice warn"><Icon name="info" /><span>Falta activar esta sección en la base de datos: corré <b>06-encargos.sql</b> en Supabase (SQL Editor). Después recargá la página.</span></div>
    </div>
  )
}

/** Fila de día: Hoy / Mañana / Pasado / elegir otra fecha */
function DayPicker({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const fin = useFin()
  const opts = [[fin.today, 'Hoy'], [addDays(fin.today, 1), 'Mañana'], [addDays(fin.today, 2), 'Pasado']] as const
  return (
    <div className="day-pick">
      {opts.map(([d, l]) => <button key={d} className={value === d ? 'on' : ''} onClick={() => onChange(d)}>{l}<small>{dayLabel(d)}</small></button>)}
      <label className="field"><span className="sr-only">Otro día</span><input className="input" type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} /></label>
    </div>
  )
}

/* ---------------- Renglón de encargo (cerrado: lo justo; abierto: detalle y botones) ---------------- */
export function EncargoCard({ e, setForm, setCharge, compact, showDate }: { e: Encargo; setForm?: (f: FormState) => void; setCharge: (e: Encargo) => void; compact?: boolean; showDate?: boolean }) {
  const fin = useFin()
  const { catalog, confirm, notify } = useAdmin()
  const [open, setOpen] = useState(false)
  const chip = payChip(e, fin.movs)
  const left = balanceOf(e, fin.movs)
  const tagsOf = fin.customers.find((c) => c.id === e.customerId)?.tags ?? []
  async function setStatus(status: Encargo['status']) {
    try {
      const next: Encargo = { ...e, status, deliveredAt: status === 'delivered' ? new Date().toISOString() : null }
      fin.patchLocal('encargos', [next]) // se ve al instante
      notify(status === 'delivered' ? 'Marcado como entregado' : status === 'cancelled' ? 'Encargo cancelado' : 'Volvió a programado')
      await db.finSave<Encargo>(FIN.encargos, next)
    } catch (err) { notify(friendly(err), 'error'); void fin.reload(['enc']) }
  }
  const state = e.status === 'delivered' ? '✓ Entregado' : e.status === 'cancelled' ? 'Cancelado' : e.dispatchedAt ? '🛵 En camino' : '🍳 Cocina'
  const time = slotTime(e.timeSlot) ?? (/antes posible/i.test(e.timeSlot) ? 'Ya' : '—')
  return (
    <Row open={open} onToggle={() => setOpen(!open)} className={e.status === 'cancelled' ? 'muted-row' : ''}
      lead={showDate ? <span className="lead2"><small>{e.deliveryDate.slice(8, 10)}/{e.deliveryDate.slice(5, 7)}</small>{time !== '—' && time}</span> : time} title={e.customerName} tags={tagsOf}
      sub={[state, e.items.map((i) => `${i.qty} ${itemLabel(i)}`).join(', ')].filter(Boolean).join(' · ')}
      chip={e.status === 'cancelled' ? 'Cancelado' : chip.cls === 'sena' ? `Seña · falta ${money(left)}` : chip.text} chipKind={e.status === 'cancelled' ? 'muted' : chip.cls}>
      <ul className="items">{e.items.map((i, k) => <li key={k}><b>{i.qty}</b> {i.name}{i.side && <em> · con {i.side}</em>}{i.notes ? <span> · {i.notes}</span> : null}</li>)}</ul>
      <p className="detail">{[e.fulfillment === 'delivery' ? `📍 ${e.address || 'Envío'}` : '🏠 Retira', e.phone && `📞 ${e.phone}`, `Total ${money(e.total)}`].filter(Boolean).join(' · ')}</p>
      {e.notes && <p className="detail">{e.notes}</p>}
      <RowActions>
        {!compact && setForm && e.status !== 'cancelled' && <button className="btn soft" onClick={() => setForm({ initial: e })}><Icon name="mas" size={18} />Agregar o cambiar platos</button>}
        {e.status === 'scheduled' && <button className="btn" onClick={() => void setStatus('delivered')}><Icon name="check" size={18} />Entregado</button>}
        {left > 0 && e.status !== 'cancelled' && <button className="btn soft" onClick={() => setCharge(e)}><Icon name="billete" size={18} />Cobrar {money(left)}</button>}
        {e.phone && <a className="btn ghost" href={waLink(e.phone, confirmMessage(e, fin.movs, catalog!.settings.businessName))} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />WhatsApp</a>}
        {!compact && setForm && <>
          {e.status === 'cancelled' && <button className="btn ghost" onClick={() => setForm({ initial: e })}><Icon name="lapiz" size={18} />Editar</button>}
          <button className="btn ghost" onClick={() => setForm({ copyFrom: e })}><Icon name="lista" size={18} />Copiar</button>
          {e.status === 'delivered' && <button className="btn ghost" onClick={() => void setStatus('scheduled')}><Icon name="volver" size={18} />No entregado</button>}
          {e.status === 'scheduled' && <button className="btn ghost" onClick={async () => { const sales = salesOf(e, fin.movs); const paid = sales.reduce((a, m) => a + m.amount, 0)
            if (!(await confirm({ title: `¿Cancelar el pedido de ${e.customerName}?`, body: paid > 0 ? `Ya pagó ${money(paid)}: ese cobro también se borra de la caja.` : 'Queda como cancelado en el historial.', yes: 'Sí, cancelar', danger: true }))) return
            for (const m of sales) if (!(await fin.deleteMovement(m))) { notify('No se pudo borrar el cobro (es de otro día: solo el dueño puede). El pedido no se canceló.', 'error'); return }
            void setStatus('cancelled') }}><Icon name="cerrar" size={18} />Cancelar</button>}
        </>}
      </RowActions>
    </Row>
  )
}

/* ---------------- Próximos ---------------- */
function Upcoming({ setForm, setCharge }: { setForm: (f: FormState) => void; setCharge: (e: Encargo) => void }) {
  const fin = useFin()
  const [showPast, setShowPast] = useState(false)
  const late = fin.encargos.filter((e) => e.deliveryDate < fin.today && e.status === 'scheduled')
  const unpaidDelivered = fin.encargos.filter((e) => e.status === 'delivered' && balanceOf(e, fin.movs) > 0 && e.payMode !== 'account')
  const upcoming = fin.encargos.filter((e) => e.deliveryDate >= fin.today && e.status !== 'cancelled')
  const groups = useMemo(() => {
    const map = new Map<string, Encargo[]>()
    for (const e of upcoming) map.set(e.deliveryDate, [...(map.get(e.deliveryDate) || []), e])
    return [...map.entries()]
  }, [upcoming])
  const past = fin.encargos.filter((e) => e.deliveryDate < fin.today).sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate)).slice(0, 30)
  const rel = (d: string) => (d === fin.today ? 'Hoy' : d === addDays(fin.today, 1) ? 'Mañana' : '')

  return (
    <div className="fin-tab">
      {late.length > 0 && <div className="notice warn"><Icon name="reloj" /><span>Hay <b>{late.length}</b> {late.length === 1 ? 'encargo de días anteriores que no se marcó' : 'encargos de días anteriores que no se marcaron'} como entregado.</span></div>}
      {unpaidDelivered.length > 0 && <div className="notice"><Icon name="billete" /><span>Entregados con pago pendiente: <b>{unpaidDelivered.length}</b> (total {money(unpaidDelivered.reduce((a, e) => a + balanceOf(e, fin.movs), 0))}).</span></div>}
      {late.length > 0 && <section><h2 className="sec-h">Sin marcar</h2><ul className="lrows">{late.map((e) => <EncargoCard key={e.id} e={e} setForm={setForm} setCharge={setCharge} />)}</ul></section>}
      {groups.length === 0 && <div className="empty"><img src="/marca/01-hoja.svg" alt="" width={48} /><p>No hay encargos programados. Tocá <b>Nuevo encargo</b> para cargar uno.</p></div>}
      {groups.map(([d, list]) => (
        <section key={d}>
          <h2 className="sec-h day-h">{rel(d) && <span className="rel">{rel(d)}</span>}{dayLabel(d)} <small>({list.length} · {money(list.reduce((a, e) => a + e.total, 0))})</small></h2>
          <ul className="lrows">{list.map((e) => <EncargoCard key={e.id} e={e} setForm={setForm} setCharge={setCharge} />)}</ul>
        </section>
      ))}
      {past.length > 0 && <button className="btn ghost" onClick={() => setShowPast((v) => !v)}><Icon name={showPast ? 'arriba' : 'abajo'} size={18} />{showPast ? 'Ocultar anteriores' : 'Ver encargos anteriores'}</button>}
      {showPast && <ul className="lrows">{past.map((e) => <EncargoCard key={e.id} e={e} setForm={setForm} setCharge={setCharge} />)}</ul>}
    </div>
  )
}

/* ---------------- Qué cocinar ---------------- */
function Kitchen() {
  const fin = useFin()
  const [day, setDay] = useState(addDays(fin.today, 1))
  const list = fin.encargos.filter((e) => e.deliveryDate === day && e.status !== 'cancelled')
  const dishes = kitchenList(list)
  const units = dishes.reduce((a, d) => a + d.qty, 0)
  return (
    <div className="fin-tab">
      <DayPicker value={day} onChange={setDay} />
      <section className="card">
        <h2 className="sec-h">Para el {dayLabel(day)} <small>· {list.length} {list.length === 1 ? 'encargo' : 'encargos'} · {units} porciones</small></h2>
        {dishes.length === 0 ? <p className="muted">No hay encargos para ese día.</p> : (
          <ul className="cook">
            {dishes.map((d) => (
              <li key={d.name}><span className="cook-q">{d.qty}</span><span className="grow"><b>{d.name}</b>{d.notes.length > 0 && <small>{d.notes.join(' · ')}</small>}</span></li>
            ))}
          </ul>
        )}
      </section>
      <p className="muted small">Suma los platos de todos los encargos del día (no incluye los pedidos que llegan por la web en el momento).</p>
    </div>
  )
}

/* ---------------- Entregas ---------------- */
function Deliveries({ setCharge }: { setCharge: (e: Encargo) => void }) {
  const fin = useFin()
  const [day, setDay] = useState(fin.today)
  // Mismo orden que la lista del Inicio (el que se arma arrastrando)
  const list = fin.encargos.filter((e) => e.deliveryDate === day && e.status !== 'cancelled').sort(byDeliveryOrder)
  const toCollect = list.reduce((a, e) => a + (e.payMode === 'account' ? 0 : balanceOf(e, fin.movs)), 0)
  const done = list.filter((e) => e.status === 'delivered').length
  // Agrupadas por la etiqueta del cliente (la primera), así se arma el recorrido por zona
  const tagOf = (e: Encargo) => fin.customers.find((c) => c.id === e.customerId)?.tags?.[0] ?? ''
  const groups = [...list.reduce((m, e) => m.set(tagOf(e), [...(m.get(tagOf(e)) ?? []), e]), new Map<string, Encargo[]>())]
    .sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || a[0].localeCompare(b[0]))
  return (
    <div className="fin-tab">
      <DayPicker value={day} onChange={setDay} />
      <div className="fin-cards">
        <div className="pos"><span>Entregas</span><b>{done}/{list.length}</b></div>
        <div className={toCollect > 0 ? 'neg' : 'pos'}><span>A cobrar en la entrega</span><b>{money(toCollect)}</b></div>
      </div>
      {list.length === 0 ? <div className="empty"><p>No hay entregas para ese día.</p></div> : groups.length === 1 && !groups[0][0] ? (
        <ul className="lrows">{list.map((e) => <EncargoCard key={e.id} e={e} setCharge={setCharge} compact />)}</ul>
      ) : groups.map(([t, items]) => (
        <section key={t || '-'}>
          <h2 className="sec-h">{t || 'Sin etiqueta'} <small>({items.length})</small></h2>
          <ul className="lrows">{items.map((e) => <EncargoCard key={e.id} e={e} setCharge={setCharge} compact />)}</ul>
        </section>
      ))}
    </div>
  )
}
