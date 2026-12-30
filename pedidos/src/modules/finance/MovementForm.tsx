// Formulario único para cargar o editar cualquier movimiento (venta, gasto, pago, compra, retiro...).
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { newId } from '../../data'
import { money, menuPriceRange } from '../../lib/format'
import { KIND, supplierDebts, type Movement, type MovementKind, type SaleItem } from '../../lib/finance'
import { useAdmin } from '../admin/context'
import { useFin } from './store'

const HELP: Partial<Record<MovementKind, string>> = {
  sale: 'Ventas que no llegaron por la web: en el local, por teléfono o por WhatsApp directo.',
  expense: 'Cualquier gasto del día a día: verdura, gas, envases…',
  staff_payment: 'Lo que se le pagó a una persona (ayudante, cadete, delivery).',
  purchase: 'Mercadería que le compraste a un proveedor. Si quedó para pagar después, se suma a lo que le debés.',
  supplier_payment: 'Un pago de lo que le debés a un proveedor (no cuenta como gasto nuevo).',
  withdrawal: 'Plata que sacás del negocio para vos. No cambia la ganancia.',
  contribution: 'Plata tuya que ponés en el negocio. No cambia la ganancia.',
  transfer: 'Mover plata de una caja a otra, por ejemplo depositar el efectivo en el banco.',
}

export function MovementForm({ kind, initial, preset, onClose }: {
  kind: MovementKind; initial?: Movement; preset?: Partial<Movement>; onClose: () => void
}) {
  const { catalog, role } = useAdmin()
  const fin = useFin()
  const owner = role === 'owner'
  const [m, setM] = useState<Movement>(() => initial ?? {
    id: newId(), date: fin.today, kind, amount: 0, accountId: 'efectivo', note: '', onCredit: false, items: null,
    categoryId: kind === 'staff_payment' ? fin.catByName('Sueldos y ayudantes')?.id ?? null : kind === 'purchase' ? fin.catByName('Almacén')?.id ?? null : null,
    ...preset,
  })
  const [detail, setDetail] = useState<boolean>(!!initial?.items?.length)
  const [q, setQ] = useState('')
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof Movement>(k: K, v: Movement[K]) => setM((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  // Venta con platos: el total se calcula solo (se puede cambiar)
  const menus = useMemo(() => catalog!.menus.filter((x) => x.status === 'active').sort((a, b) => a.name.localeCompare(b.name)), [catalog])
  const items = m.items ?? []
  const itemsTotal = items.reduce((a, i) => a + i.qty * i.price, 0)
  const setItems = (next: SaleItem[]) => setM((p) => ({ ...p, items: next, amount: next.reduce((a, i) => a + i.qty * i.price, 0) }))
  const addItem = (id: string) => {
    const menu = menus.find((x) => x.id === id)!
    const found = items.find((i) => i.menuId === id)
    setItems(found ? items.map((i) => (i.menuId === id ? { ...i, qty: i.qty + 1 } : i)) : [...items, { menuId: id, name: menu.name, qty: 1, price: menuPriceRange(menu).min }])
  }

  const debts = useMemo(() => supplierDebts(fin.movs), [fin.movs])
  const accounts = fin.accounts.filter((a) => a.active)
  const isTransfer = m.kind === 'transfer'
  const needsCategory = m.kind === 'expense' || m.kind === 'purchase'
  const needsPerson = m.kind === 'staff_payment'
  const needsSupplier = m.kind === 'purchase' || m.kind === 'supplier_payment'
  const paysNow = !(m.kind === 'purchase' && m.onCredit)

  const errors = {
    amount: m.amount <= 0 ? 'Escribí el monto.' : '',
    category: needsCategory && !m.categoryId ? 'Elegí una categoría.' : '',
    person: needsPerson && !m.personId ? 'Elegí la persona.' : '',
    supplier: needsSupplier && !m.supplierId ? 'Elegí el proveedor.' : '',
    account: paysNow && !m.accountId ? 'Elegí la caja.' : '',
    to: isTransfer && (!m.toAccountId || m.toAccountId === m.accountId) ? 'Elegí una caja distinta de destino.' : '',
  }
  const bad = Object.values(errors).some(Boolean)

  async function save() {
    setTried(true)
    if (bad) return
    setSaving(true)
    const clean: Movement = { ...m, note: m.note.trim(), items: m.kind === 'sale' && detail && items.length ? items : null }
    if (!paysNow) clean.accountId = null
    const ok = await fin.saveMovement(clean, initial ? 'Cambios guardados' : 'Guardado')
    setSaving(false)
    if (ok) onClose()
  }

  const Err = ({ k }: { k: keyof typeof errors }) => (tried && errors[k] ? <span className="err-msg">{errors[k]}</span> : null)

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="mf-t" onClick={(e) => e.stopPropagation()}>
        <div className="fin-form-head" style={{ ['--kc' as string]: KIND[m.kind].color }}>
          <h2 id="mf-t">{initial ? 'Editar' : 'Cargar'} {KIND[m.kind].label.toLowerCase()}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button>
        </div>
        <div className="fin-form-body">
          {HELP[m.kind] && <p className="muted">{HELP[m.kind]}</p>}

          {m.kind === 'sale' && (
            <div className="two-opts">
              <label className="choice big"><input type="radio" checked={!detail} onChange={() => setDetail(false)} /><span className="grow">Rápida <small className="muted">· solo el monto</small></span></label>
              <label className="choice big"><input type="radio" checked={detail} onChange={() => setDetail(true)} /><span className="grow">Con los platos <small className="muted">· cuenta en "más vendidos"</small></span></label>
            </div>
          )}

          {m.kind === 'sale' && detail && (
            <div className="sale-items">
              {items.map((it, i) => (
                <div key={it.menuId} className="sale-item">
                  <b>{it.name}</b>
                  <div className="qty sm">
                    <button onClick={() => setItems(it.qty <= 1 ? items.filter((_, j) => j !== i) : items.map((x, j) => (j === i ? { ...x, qty: x.qty - 1 } : x)))} aria-label="Uno menos"><Icon name={it.qty <= 1 ? 'basura' : 'menos'} size={18} /></button>
                    <output>{it.qty}</output>
                    <button onClick={() => setItems(items.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x)))} aria-label="Uno más"><Icon name="mas" size={18} /></button>
                  </div>
                  <PriceInput label={`Precio de ${it.name}`} value={it.price} onChange={(n) => setItems(items.map((x, j) => (j === i ? { ...x, price: n } : x)))} />
                </div>
              ))}
              <label className="field"><span>Agregar plato</span>
                <input className="input" list="fin-menus" value={q} placeholder="Escribí y elegí un plato"
                  onChange={(e) => {
                    const v = e.target.value; setQ(v)
                    const hit = menus.find((x) => x.name === v)
                    if (hit) { addItem(hit.id); setQ('') }
                  }} />
                <datalist id="fin-menus">{menus.map((x) => <option key={x.id} value={x.name} />)}</datalist>
              </label>
              {items.length > 0 && <p className="muted">Suma de los platos: <b>{money(itemsTotal)}</b></p>}
            </div>
          )}

          <label className="field"><span>{m.kind === 'sale' ? 'Total cobrado' : 'Monto'}</span>
            <PriceInput label="Monto" value={m.amount} onChange={(n) => set('amount', n)} />
            <Err k="amount" />
          </label>

          {needsSupplier && (
            <label className="field"><span>Proveedor</span>
              <select className="select" value={m.supplierId ?? ''} onChange={(e) => set('supplierId', e.target.value || null)}>
                <option value="">Elegí…</option>
                {fin.suppliers.filter((s) => s.active || s.id === m.supplierId).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}{owner && (debts.get(s.id) || 0) > 0 ? ` · le debés ${money(debts.get(s.id)!)}` : ''}</option>
                ))}
              </select>
              {fin.suppliers.length === 0 && <small>Todavía no hay proveedores. {owner ? 'Cargalos en la pestaña Proveedores.' : 'Pedile al administrador que los cargue.'}</small>}
              <Err k="supplier" />
            </label>
          )}

          {needsPerson && (
            <label className="field"><span>Persona</span>
              <select className="select" value={m.personId ?? ''} onChange={(e) => set('personId', e.target.value || null)}>
                <option value="">Elegí…</option>
                {fin.people.filter((p) => p.active || p.id === m.personId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.role ? ` · ${p.role}` : ''}</option>)}
              </select>
              {fin.people.length === 0 && <small>Todavía no hay personas. {owner ? 'Cargalas en la pestaña Personal.' : 'Pedile al administrador que las cargue.'}</small>}
              <Err k="person" />
            </label>
          )}

          {needsCategory && (
            <label className="field"><span>Categoría</span>
              <select className="select" value={m.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)}>
                <option value="">Elegí…</option>
                {fin.cats.filter((c) => c.active || c.id === m.categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <Err k="category" />
            </label>
          )}

          {m.kind === 'purchase' && (
            <fieldset className="group">
              <legend>¿Cómo se pagó?</legend>
              <div className="two-opts">
                <label className="choice big"><input type="radio" checked={!m.onCredit} onChange={() => set('onCredit', false)} /><span className="grow">Lo pagué ahora</span></label>
                <label className="choice big"><input type="radio" checked={!!m.onCredit} onChange={() => set('onCredit', true)} /><span className="grow">Queda para pagar después</span></label>
              </div>
            </fieldset>
          )}

          {paysNow && (
            <fieldset className="group">
              <legend>{isTransfer ? 'Sale de' : KIND[m.kind].sign > 0 ? '¿Dónde entró la plata?' : '¿De dónde salió la plata?'}</legend>
              <div className="acc-pick">
                {accounts.map((a) => (
                  <label key={a.id} className="choice big"><input type="radio" checked={m.accountId === a.id} onChange={() => set('accountId', a.id)} />
                    <span className="grow">{a.name}{m.kind === 'sale' && a.commissionPct > 0 ? <small className="muted"> · comisión {a.commissionPct}%</small> : null}</span></label>
                ))}
              </div>
              <Err k="account" />
            </fieldset>
          )}

          {isTransfer && (
            <fieldset className="group">
              <legend>Va a</legend>
              <div className="acc-pick">
                {accounts.map((a) => (
                  <label key={a.id} className="choice big"><input type="radio" checked={m.toAccountId === a.id} onChange={() => set('toAccountId', a.id)} /><span className="grow">{a.name}</span></label>
                ))}
              </div>
              <Err k="to" />
            </fieldset>
          )}

          {owner && (
            <label className="field"><span>Fecha</span>
              <input className="input" type="date" value={m.date} max={fin.today} onChange={(e) => set('date', e.target.value || fin.today)} />
            </label>
          )}

          <label className="field"><span>Nota <small>(opcional)</small></span>
            <input className="input" value={m.note} onChange={(e) => set('note', e.target.value)} placeholder="Ej: 10 kg de papa, factura 0012…" />
          </label>
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" onClick={() => void save()} disabled={saving}><Icon name="check" />{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}
