// Clientes: datos, saldo de cuenta corriente, historial, cobros y recordatorio por WhatsApp.
import { useMemo, useState } from 'react'
import { Loading } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { initials, Row, RowActions, RowList } from '../../components/Rows'
import { PriceInput } from '../../components/PriceInput'
import { db, newId } from '../../data'
import { allTags, itemLabel, balanceOf, customerDebt, customerRow, dayLabel, payState, reminderMessage, waLink, type Customer, type Encargo } from '../../lib/encargos'
import { TagPicker } from './TagPicker'
import { FIN, prettyDate } from '../../lib/finance'
import { money } from '../../lib/format'
import { friendly, useAdmin } from '../admin/context'
import { FinanceProvider, useFin } from '../finance/store'
import '../finance/finance.css'
import { ChargeForm, EncargoForm } from './EncargoForm'
import { NotReady, type FormState } from './EncargosPage'
import './encargos.css'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function ClientesPage() {
  return <FinanceProvider><Clientes /></FinanceProvider>
}

function Clientes() {
  const fin = useFin()
  const [q, setQ] = useState('')
  const [onlyDebt, setOnlyDebt] = useState(false)
  const [tag, setTag] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [edit, setEdit] = useState<Customer | null>(null)
  const [form, setForm] = useState<FormState>(null)
  const [charge, setCharge] = useState<Encargo | null>(null)
  const [pay, setPay] = useState<Customer | null>(null)

  const rows = useMemo(() => fin.customers.map((c) => ({ c, debt: customerDebt(c.id, fin.encargos, fin.movs), count: fin.encargos.filter((e) => e.customerId === c.id).length }))
    .filter((r) => (!q.trim() || norm(r.c.name + ' ' + r.c.phone + ' ' + (r.c.tags ?? []).join(' ')).includes(norm(q.trim()))) && (!onlyDebt || r.debt > 0) && (!tag || (r.c.tags ?? []).includes(tag)))
    .sort((a, b) => b.debt - a.debt || a.c.name.localeCompare(b.c.name)), [fin.customers, fin.encargos, fin.movs, q, onlyDebt, tag])
  const tags = allTags(fin.customers)
  const totalDebt = fin.customers.reduce((a, c) => a + customerDebt(c.id, fin.encargos, fin.movs), 0)
  const debtors = fin.customers.filter((c) => customerDebt(c.id, fin.encargos, fin.movs) > 0).length
  // Lo que debe toda la etiqueta elegida (todos sus clientes, sin importar la búsqueda)
  const inTag = tag ? fin.customers.filter((c) => (c.tags ?? []).includes(tag)) : []
  const tagDebts = inTag.map((c) => customerDebt(c.id, fin.encargos, fin.movs))
  const tagDebt = tagDebts.reduce((a, d) => a + d, 0)
  const tagDebtors = tagDebts.filter((d) => d > 0).length

  if (!fin.ready) return <Loading text="Cargando clientes…" />
  if (!fin.encargosReady) return <NotReady />

  const debtLeft = (e: Encargo) => balanceOf(e, fin.movs)
  return (
    <div className="page fin enc">
      <div className="page-head">
        <h1 className="page-title">Clientes</h1>
        <button className="btn" onClick={() => setEdit({ id: newId(), name: '', phone: '', address: '', notes: '' })}><Icon name="mas" />Cliente nuevo</button>
      </div>
      <div className="lsummary">
        <span>Te deben</span><b className={totalDebt > 0 ? 'neg' : ''}>{money(totalDebt)}</b>
        <span>{debtors} de {fin.customers.length} clientes con saldo</span>
      </div>
      <label className="search adm-search"><Icon name="buscar" size={20} /><span className="sr-only">Buscar cliente</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o etiqueta" /></label>
      <div className="lfilters" role="group" aria-label="Filtros">
        <button className={!onlyDebt && tag === null ? 'on' : ''} onClick={() => { setOnlyDebt(false); setTag(null) }}>Todos <small>{fin.customers.length}</small></button>
        <button className={onlyDebt ? 'on' : ''} onClick={() => setOnlyDebt(!onlyDebt)}>Deben <small>{debtors}</small></button>
        {tags.map((t) => <button key={t} className={tag === t ? 'on' : ''} onClick={() => setTag(tag === t ? null : t)}>{t} <small>{fin.customers.filter((c) => (c.tags ?? []).includes(t)).length}</small></button>)}
      </div>
      {tag && (
        <p className={`tag-total ${tagDebt > 0 ? 'has' : ''}`} aria-live="polite">
          <span>{tagDebt > 0 ? <><b>{tag}</b> debe <b>{money(tagDebt)}</b></> : <><b>{tag}</b> está al día</>}</span>
          <small>{tagDebtors} de {inTag.length} con saldo{totalDebt > 0 && tagDebt > 0 ? ` · ${Math.round((tagDebt / totalDebt) * 100)}% de lo que te deben` : ''}</small>
        </p>
      )}

      {rows.length === 0 && <p className="bempty">{fin.customers.length === 0 ? 'Todavía no hay clientes. Se crean solos al cargar un pedido, o con "Cliente nuevo".' : 'No hay clientes con ese filtro.'}</p>}
      <RowList className="two">
        {rows.map(({ c, debt, count }) => {
          const open = openId === c.id
          const hist = fin.encargos.filter((e) => e.customerId === c.id).sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate))
          const pays = fin.movs.filter((m) => m.kind === 'sale' && m.encargoId && hist.some((e) => e.id === m.encargoId)).slice(0, 5)
          const last = hist[0]
          return (
            <Row key={c.id} open={open} onToggle={() => setOpenId(open ? null : c.id)}
              lead={initials(c.name)} title={c.name} tags={c.tags}
              sub={[c.phone, last ? `último: ${dayLabel(last.deliveryDate)}` : `${count} pedidos`].filter(Boolean).join(' · ')}
              chip={debt > 0 ? `Debe ${money(debt)}` : 'Al día'} chipKind={debt > 0 ? 'debe' : 'ok'}>
              <p className="detail">{[c.address && `📍 ${c.address}`, c.address2 && `📍 ${c.address2}`, c.notes].filter(Boolean).join(' · ') || 'Sin dirección cargada'}</p>
              <RowActions>
                {debt > 0 && <button className="btn" onClick={() => setPay(c)}><Icon name="billete" size={18} />Registrar pago</button>}
                {debt > 0 && c.phone && (
                  <a className="btn soft" target="_blank" rel="noreferrer"
                    href={waLink(c.phone, reminderMessage(c.name, debt, (() => { const n = hist.filter((e) => debtLeft(e) > 0).length; return n === 1 ? '1 pedido' : `${n} pedidos` })(), 'Alimentos Saludables'))}>
                    <Icon name="chat" size={18} />Recordar pago
                  </a>
                )}
                <button className="btn ghost" onClick={() => setForm({ customer: c })}><Icon name="mas" size={18} />Nuevo pedido</button>
                {last && <button className="btn ghost" onClick={() => setForm({ copyFrom: last })}><Icon name="lista" size={18} />Copiar último</button>}
                <button className="btn ghost" onClick={() => setEdit(c)}><Icon name="lapiz" size={18} />Editar datos</button>
              </RowActions>
              {hist.length > 0 && (
                <>
                  <p className="detail"><b>Últimos pedidos</b> ({count})</p>
                  <ul className="lrow-sub-list">
                    {hist.slice(0, 5).map((e) => {
                      const ps = payState(e, fin.movs)
                      return (
                        <li key={e.id}>
                          <span className="grow"><b>{dayLabel(e.deliveryDate)}</b> · {e.items.map((i) => `${i.qty} ${itemLabel(i)}`).join(', ')}</span>
                          {debtLeft(e) > 0
                            ? <button className="linkish" onClick={() => setCharge(e)}>Cobrar {money(debtLeft(e))}</button>
                            : <span className={ps.cls === 'ok' ? 'ok' : 'bad'}>{ps.label}</span>}
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
              {pays.length > 0 && <p className="detail">Pagos: {pays.map((m) => `${prettyDate(m.date)} ${money(m.amount)}`).join(' · ')}</p>}
            </Row>
          )
        })}
      </RowList>
      {form && <EncargoForm key={form.customer?.id ?? form.copyFrom?.id ?? 'nuevo'} {...form} onClose={() => setForm(null)} />}
      {charge && <ChargeForm encargo={charge} left={balanceOf(charge, fin.movs)} onClose={() => setCharge(null)} />}
      {pay && <AccountPayment c={pay} onClose={() => setPay(null)} />}
      {edit && <CustomerEditor key={edit.id} c={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

function CustomerEditor({ c, onClose }: { c: Customer; onClose: () => void }) {
  const fin = useFin()
  const { notify } = useAdmin()
  const [v, setV] = useState<Customer>({ ...c, phone: c.phone ?? '', address: c.address ?? '', notes: c.notes ?? '', tags: c.tags ?? [] })
  const [saving, setSaving] = useState(false)
  const exists = fin.customers.some((x) => x.id === c.id)
  async function save() {
    setSaving(true)
    try {
      await db.finSave(FIN.customers, customerRow({ ...v, name: v.name.trim() }, Array.isArray(c.tags), 'address2' in c))
      // Encargos programados: se actualiza el nombre, y el teléfono/dirección solo si tenían los datos viejos
      // (si en un encargo se puso otro teléfono o dirección a propósito, se respeta)
      for (const e of fin.encargos.filter((x) => x.customerId === v.id && x.status === 'scheduled')) {
        await db.finSave<Encargo>(FIN.encargos, { ...e, customerName: v.name.trim(),
          phone: e.phone === c.phone ? v.phone : e.phone, address: e.address === c.address ? v.address : e.address })
      }
      void fin.reload(['enc']); notify('Cliente guardado'); onClose()
    } catch (err) { notify(friendly(err), 'error') } finally { setSaving(false) }
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="ce-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head"><h2 id="ce-t">{exists ? 'Editar cliente' : 'Cliente nuevo'}</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
      <label className="field"><span>Nombre</span><input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      <label className="field"><span>Teléfono / WhatsApp</span><input className="input" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder="3863 123456" /></label>
      <label className="field"><span>Dirección</span><input className="input" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} placeholder="Ej: Las Heras 450 (casa)" /></label>
      <label className="field"><span>Otra dirección <small>(opcional)</small></span><input className="input" value={v.address2 ?? ''} onChange={(e) => setV({ ...v, address2: e.target.value })} placeholder="Ej: Tribunales, 2º piso (trabajo)" /></label>
      <label className="field"><span>Notas <small>(opcional)</small></span><input className="input" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Ej: celíaca, sin cebolla, paga los viernes" /></label>
      <TagPicker value={v.tags ?? []} onChange={(tags) => setV({ ...v, tags })} options={allTags(fin.customers)} />
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" disabled={saving || !v.name.trim()} onClick={() => void save()}><Icon name="check" />{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}

/** Pago de cuenta corriente: se aplica a los encargos más viejos que deben */
export function AccountPayment({ c, onClose }: { c: Customer; onClose: () => void }) {
  const fin = useFin()
  const { notify } = useAdmin()
  const owed = fin.encargos.filter((e) => e.customerId === c.id && balanceOf(e, fin.movs) > 0).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))
  const debt = owed.reduce((a, e) => a + balanceOf(e, fin.movs), 0)
  const [amount, setAmount] = useState(debt)
  const [acc, setAcc] = useState('efectivo')
  const [saving, setSaving] = useState(false)
  // Cómo se reparte el pago
  const plan: { e: Encargo; amount: number }[] = []
  let rest = Math.min(amount, debt)
  for (const e of owed) { if (rest <= 0) break; const a = Math.min(rest, balanceOf(e, fin.movs)); plan.push({ e, amount: a }); rest -= a }

  async function save() {
    setSaving(true)
    try {
      // Todos los pagos juntos; se ven al instante
      const movs = plan.map((p) => ({ id: newId(), date: fin.today, kind: 'sale' as const, amount: p.amount, accountId: acc, encargoId: p.e.id, note: `Pago de cuenta · ${c.name}` }))
      fin.patchLocal('movs', movs)
      await Promise.all(movs.map((m) => db.finSave(FIN.movements, m)))
      void fin.reload(['movs']); notify(`Pago de ${money(Math.min(amount, debt))} registrado`); onClose()
    } catch (err) { notify(friendly(err), 'error') } finally { setSaving(false) }
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="ap-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head"><h2 id="ap-t">Pago de {c.name}</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
          <p>Debe <b>{money(debt)}</b> en {owed.length} {owed.length === 1 ? 'encargo' : 'encargos'}.</p>
          <label className="field"><span>¿Cuánto pagó?</span><PriceInput label="Monto" value={amount} onChange={setAmount} />
            {amount > debt && <small className="err-msg">Es más de lo que debe: se registra hasta {money(debt)}.</small>}
            {amount > 0 && amount < debt && <small>Le queda debiendo {money(debt - amount)}.</small>}</label>
          <div className="acc-pick">
            {fin.accounts.filter((a) => a.active).map((a) => (
              <label key={a.id} className="choice big"><input type="radio" checked={acc === a.id} onChange={() => setAcc(a.id)} /><span className="grow">{a.name}</span></label>
            ))}
          </div>
          {plan.length > 0 && (
            <div className="calc">
              {plan.map((p) => <div key={p.e.id}><span>Encargo del {dayLabel(p.e.deliveryDate)}</span><b>{money(p.amount)}</b></div>)}
            </div>
          )}
          <p className="muted small">Se aplica a los encargos más viejos primero y entra como venta de hoy en Finanzas.</p>
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" disabled={saving || amount <= 0} onClick={() => void save()}><Icon name="check" />{saving ? 'Guardando…' : 'Registrar pago'}</button>
        </div>
      </div>
    </div>
  )
}
