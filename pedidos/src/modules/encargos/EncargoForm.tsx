// Cargar o editar un encargo (pedido programado). Uno nuevo se carga en 3 pasos (quién · qué · cuándo y cómo paga),
// con los clientes que más piden y "Lo de siempre" a un toque; al editar se ve todo junto.
import { PayDate } from './PayDate'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { db, newId } from '../../data'
import { addressesOf, allTags, customerDebt, customerRow, dayLabel, itemLabel, paidOf, slotTime, nextPosition, orderColumnsReady, type Customer, type Encargo, type EncargoItem, type PayMode } from '../../lib/encargos'
import { TagPicker } from './TagPicker'
import { addDays, FIN } from '../../lib/finance'
import { money } from '../../lib/format'
import { slotRules, timeSlots } from '../../lib/schedule'
import { friendly, useAdmin } from '../admin/context'
import { useFin } from '../finance/store'

const PAY_OPTIONS: { key: PayMode | 'debt'; title: string; sub: string }[] = [
  { key: 'prepaid', title: 'Ya pagó', sub: 'Entra a la caja hoy' },
  { key: 'pending', title: 'Paga al recibir', sub: 'Se cobra al entregar' },
  { key: 'deposit', title: 'Dejó seña', sub: 'Cuánto dejó' },
  { key: 'account', title: 'Cuenta corriente', sub: 'Se suma a su cuenta' },
  { key: 'debt', title: 'Queda debiendo', sub: 'Ya lo llevó y paga otro día' },
]

/** Los pedidos especiales no son un plato del menú */
const SPECIAL = 'especial'

/** Un pedido nuevo se carga en 3 pasos cortos (como se anota en la libreta: quién, qué, cuándo y cómo paga) */
type Step = 1 | 2 | 3
const STEP_TITLE: Record<Step, string> = { 1: '¿Quién pide?', 2: '¿Qué pidió?', 3: '¿Cuándo y cómo paga?' }

export function EncargoForm({ initial, copyFrom, customer, defaultDate, onClose }: {
  /** Día con que arranca un pedido nuevo (el que se está mirando en el tablero). Si no, hoy. */ defaultDate?: string
  /** Editar uno existente */ initial?: Encargo
  /** Copiar platos y datos de otro encargo (nuevo, para otra fecha) */ copyFrom?: Encargo
  /** Empezar con este cliente elegido */ customer?: Customer
  onClose: () => void
}) {
  const { catalog, notify } = useAdmin()
  const fin = useFin()
  const editing = !!initial
  const base: Encargo = initial ?? {
    id: newId(), customerId: customer?.id ?? copyFrom?.customerId ?? null, customerName: customer?.name ?? copyFrom?.customerName ?? '',
    phone: customer?.phone ?? copyFrom?.phone ?? '', address: (customer ? addressesOf(customer)[0] : undefined) ?? copyFrom?.address ?? '',
    deliveryDate: defaultDate && defaultDate >= fin.today ? defaultDate : fin.today, timeSlot: copyFrom?.timeSlot ?? '', fulfillment: copyFrom?.fulfillment ?? 'delivery',
    items: copyFrom ? copyFrom.items.map((i) => ({ ...i })) : [], total: copyFrom?.total ?? 0, notes: copyFrom?.notes ?? '',
    payMode: copyFrom?.payMode ?? 'pending', status: 'scheduled',
  }
  const [e, setE] = useState<Encargo>(base)
  const sumOf = (items: EncargoItem[]) => items.reduce((a, i) => a + i.qty * i.price, 0)
  /** Lo que el total tiene de más o de menos que la suma de platos (envío, descuento). Al agregar o sacar platos, el total los sigue y conserva este ajuste. */
  const [extra, setExtra] = useState(base.total ? base.total - sumOf(base.items) : 0)
  /** Lo que ya pagó este pedido (al editar) */
  const paidBefore = initial ? paidOf(initial, fin.movs) : 0
  const [q, setQ] = useState('')
  const [newTags, setNewTags] = useState<string[]>([])
  const [payAcc, setPayAcc] = useState('efectivo')
  const [payDate, setPayDate] = useState(fin.today)
  const [deposit, setDeposit] = useState(0)
  /** "Queda debiendo": ya se lo llevó y paga otro día (se guarda como entregado y sin pagar) */
  const [owes, setOwes] = useState(false)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof Encargo>(k: K, v: Encargo[K]) => setE((p) => ({ ...p, [k]: v }))
  /** Los pasos son solo para pedidos nuevos. Si ya viene el cliente (o se copia otro pedido), arranca en "¿Qué pidió?" */
  const wizard = !editing
  const [step, setStep] = useState<Step>(customer || copyFrom ? 2 : 1)
  const sheetRef = useRef<HTMLDivElement>(null)
  const go = (n: Step) => { setTried(false); setStep(n); sheetRef.current?.scrollTo({ top: 0 }) }

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const menus = useMemo(() => catalog!.menus.filter((m) => m.status === 'active').sort((a, b) => a.name.localeCompare(b.name)), [catalog])
  const itemsTotal = e.items.reduce((a, i) => a + i.qty * i.price, 0)
  const setItems = (items: EncargoItem[]) => setE((p) => ({ ...p, items, total: Math.max(0, sumOf(items) + extra) }))
  // Cada plato (y cada variante) es una fila con su botón +
  const dishes = useMemo(() => menus.flatMap((m) => m.variants?.length
    ? m.variants.map((v) => ({ menuId: m.id, name: `${m.name} · ${v.name}`, price: v.price, hasSide: m.hasSide }))
    : [{ menuId: m.id, name: m.name, price: m.price, hasSide: m.hasSide }]), [menus])
  // Arriba: los destacados del día y después los más pedidos del último mes (así casi nunca hay que buscar)
  const popular = useMemo(() => {
    const since = addDays(fin.today, -30), n = new Map<string, number>()
    for (const x of fin.encargos) if (x.deliveryDate >= since && x.status !== 'cancelled') for (const i of x.items) n.set(i.menuId, (n.get(i.menuId) ?? 0) + i.qty)
    return n
  }, [fin.encargos, fin.today])
  const featured = useMemo(() => catalog!.settings.featured ?? [], [catalog])
  const sortedDishes = useMemo(() => {
    const rank = (id: string) => (featured.includes(id) ? 1e6 - featured.indexOf(id) : popular.get(id) ?? 0)
    return [...dishes].sort((a, b) => rank(b.menuId) - rank(a.menuId))
  }, [dishes, popular, featured])
  const [allDishes, setAllDishes] = useState(false)
  const [openItem, setOpenItem] = useState<number | null>(null)
  const [otherDay, setOtherDay] = useState(false)
  const sides = useMemo(() => catalog!.sides.filter((x) => x.active).sort((a, b) => a.sort - b.sort), [catalog])
  const needsSide = (menuId: string) => sides.length > 0 && !!menus.find((m) => m.id === menuId)?.hasSide
  // Guarniciones con botones: primero las 6 que más salen; "Otra…" muestra todas en ese plato
  const topSides = useMemo(() => {
    const n = new Map<string, number>()
    for (const x of fin.encargos) if (x.status !== 'cancelled') for (const i of x.items) if (i.side) n.set(i.side, (n.get(i.side) ?? 0) + i.qty)
    return [...sides].sort((a, b) => (n.get(b.name) ?? 0) - (n.get(a.name) ?? 0)).slice(0, 6)
  }, [sides, fin.encargos])
  const [allSides, setAllSides] = useState<number | null>(null)
  // Paso 1: los clientes que más piden (pesan más los pedidos de los últimos 2 meses); si todavía no hay pedidos, los agendados
  const frequent = useMemo(() => {
    const since = addDays(fin.today, -60), n = new Map<string, number>()
    for (const x of fin.encargos) if (x.customerId && x.status !== 'cancelled') n.set(x.customerId, (n.get(x.customerId) ?? 0) + (x.deliveryDate >= since ? 100 : 1))
    const byName = (a: Customer, b: Customer) => a.name.localeCompare(b.name)
    const list = fin.customers.filter((c) => n.has(c.id)).sort((a, b) => n.get(b.id)! - n.get(a.id)! || byName(a, b)).slice(0, 8)
    return list.length ? { list, byOrders: true } : { list: [...fin.customers].sort(byName).slice(0, 8), byOrders: false }
  }, [fin.encargos, fin.customers, fin.today])
  /** Cambiar la guarnición de una fila: el precio suma o resta la diferencia */
  const setSide = (i: number, name: string) => {
    const sp = sides.find((x) => x.name === name)?.price || 0
    setItems(e.items.map((x, j) => (j === i ? { ...x, side: name || undefined, sidePrice: sp || undefined, price: x.price - (x.sidePrice || 0) + sp } : x)))
  }
  const nq = q.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const matching = nq ? sortedDishes.filter((d) => d.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(nq)) : sortedDishes
  const shownDishes = nq || allDishes ? matching : matching.slice(0, 8)
  const qtyOf = (d: { menuId: string; name: string }) => e.items.filter((i) => i.menuId === d.menuId && i.name === d.name).reduce((a, i) => a + i.qty, 0)
  const addDish = (d: { menuId: string; name: string; price: number; hasSide: boolean }) => {
    const same = (i: EncargoItem) => i.menuId === d.menuId && i.name === d.name
    // Platos con guarnición: suma a la fila que todavía no tiene guarnición; si todas tienen, abre otra fila
    const target = d.hasSide && sides.length ? e.items.findIndex((i) => same(i) && !i.side) : e.items.findIndex(same)
    const row: EncargoItem = { menuId: d.menuId, name: d.name, price: d.price, qty: 1 }
    setItems(target >= 0 ? e.items.map((i, j) => (j === target ? { ...i, qty: i.qty + 1 } : i)) : [...e.items, row])
  }
  /** Pedido especial: cualquier texto, con el precio que se acuerde. Se abre para poner el precio. */
  const addSpecial = (text: string) => {
    const name = text.trim() || 'Pedido especial'
    setItems([...e.items, { menuId: SPECIAL, name, price: 0, qty: 1 }])
    setOpenItem(e.items.length)
    setQ('')
  }

  // Cliente: al elegirlo se completan su teléfono y dirección. Cambiarlos acá vale solo para este encargo.
  const match = fin.customers.find((c) => c.id === e.customerId)
  const nName = e.customerName.trim().toLowerCase()
  const suggestions = !match && nName ? fin.customers.filter((c) => (c.name + ' ' + c.phone + ' ' + (c.tags ?? []).join(' ')).toLowerCase().includes(nName)).slice(0, 6) : []
  function typeName(v: string) {
    // Si escribió el nombre exacto de alguien agendado, se elige solo
    const exact = fin.customers.find((c) => c.name.trim().toLowerCase() === v.trim().toLowerCase())
    if (exact) pickCustomer(exact)
    else setE((p) => ({ ...p, customerName: v, customerId: null }))
  }
  function pickCustomer(c: Customer) {
    setE((p) => ({ ...p, customerName: c.name, customerId: c.id, phone: c.phone, address: addressesOf(c)[0] ?? '' }))
  }
  /** Tocar un cliente de la lista: en el paso 1 ya pasa a "¿Qué pidió?" */
  function tapCustomer(c: Customer) {
    pickCustomer(c)
    if (wizard && step === 1) go(2)
  }
  function clearCustomer() {
    setE((p) => ({ ...p, customerName: '', customerId: null, phone: '', address: '' }))
  }
  const phoneChanged = !!match && e.phone.trim() !== (match.phone || '').trim()
  const savedAddrs = addressesOf(match)
  const addressChanged = !!match && savedAddrs.length > 0 && !savedAddrs.includes(e.address.trim())
  const lastOfCustomer = match ? [...fin.encargos].filter((x) => x.customerId === match.id && x.id !== e.id).sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate))[0] : undefined
  function copyLast() {
    if (!lastOfCustomer) return
    setExtra(lastOfCustomer.total - sumOf(lastOfCustomer.items))
    setE((p) => ({ ...p, items: lastOfCustomer.items.map((i) => ({ ...i })), total: lastOfCustomer.total, timeSlot: lastOfCustomer.timeSlot,
      fulfillment: lastOfCustomer.fulfillment, notes: lastOfCustomer.notes, payMode: lastOfCustomer.payMode }))
    notify(wizard ? 'Se copió su último pedido. Revisalo y tocá Seguir.' : 'Se copió su último encargo. Revisá la fecha y tocá Guardar.')
  }

  const slotOptions = useMemo(() => {
    const s = catalog!.settings
    const w = e.fulfillment === 'delivery' ? s.delivery : s.pickup
    // Hoy: solo los horarios que todavía no pasaron
    return timeSlots({ ...w, enabled: true }, s.timezone, 0, e.deliveryDate === fin.today ? new Date() : new Date(2000, 0, 1))
  }, [catalog, e.fulfillment, e.deliveryDate, fin.today])
  const slotLoad = (slot: string) => fin.encargos.filter((x) => x.id !== e.id && x.status !== 'cancelled' && x.deliveryDate === e.deliveryDate && slotTime(x.timeSlot) === slotTime(slot)).length
  const cap = slotRules(catalog!.settings).limit
  const tomorrow = addDays(fin.today, 1)
  const showOther = otherDay || ![fin.today, tomorrow].includes(e.deliveryDate)

  const errors = {
    name: !e.customerName.trim() ? 'Escribí el nombre del cliente.' : '',
    items: e.items.length === 0 ? 'Agregá al menos un plato.' : e.items.some((i) => !i.name.trim()) ? 'Escribí qué pidió en el pedido especial.' : '',
    // Solo en encargos nuevos (los viejos pueden no tenerla cargada y igual se tienen que poder editar)
    sides: !editing && e.items.some((i) => needsSide(i.menuId) && !i.side) ? 'Elegí la guarnición de los platos marcados.' : '',
    total: e.total <= 0 ? 'Escribí el total.' : '',
    deposit: !editing && e.payMode === 'deposit' && (deposit <= 0 || deposit >= e.total) ? 'La seña tiene que ser mayor a 0 y menor al total.' : '',
  }
  const bad = Object.values(errors).some(Boolean)
  const Err = ({ k }: { k: keyof typeof errors }) => (tried && errors[k] ? <span className="err-msg">{errors[k]}</span> : null)
  /** "Seguir": solo avanza si lo de este paso está completo */
  const STEP_CHECKS: Record<Step, (keyof typeof errors)[]> = { 1: ['name'], 2: ['items', 'sides'], 3: ['total', 'deposit'] }
  function next() {
    if (STEP_CHECKS[step].some((k) => errors[k])) return setTried(true)
    if (step < 3) go((step + 1) as Step)
  }

  async function save() {
    setTried(true)
    if (bad) return
    setSaving(true)
    try {
      // 1) Cliente: si ya existe se usa tal cual (sus datos guardados no se tocan).
      //    Si es nuevo, se agenda solo con el teléfono, la dirección y las etiquetas que se cargaron acá.
      let customerId = e.customerId
      const name = e.customerName.trim()
      if (match) {
        customerId = match.id
      } else {
        const c: Customer = { id: newId(), name, phone: e.phone.trim(), address: e.address.trim(), notes: '', tags: newTags }
        await db.finSave(FIN.customers, customerRow(c))
        customerId = c.id
      }
      const clean: Encargo = { ...e, customerId, customerName: name, phone: e.phone.trim(), address: e.address.trim(), notes: e.notes.trim() }
      // Queda debiendo: ya se lo llevó hoy → entregado hoy y sin pagar
      if (!editing && owes) { clean.status = 'delivered'; clean.deliveredAt = new Date().toISOString(); clean.payMode = 'pending'; clean.deliveryDate = fin.today }
      // Nuevo (o cambiado de día): va al final de la lista de entregas de ese día
      if (orderColumnsReady(fin.encargos) && (!editing || initial!.deliveryDate !== clean.deliveryDate)) {
        clean.position = nextPosition(fin.encargos.filter((x) => x.id !== clean.id), clean.deliveryDate)
      }
      await db.finSave<Encargo>(FIN.encargos, clean)
      fin.patchLocal('encargos', [clean]) // se ve al instante en el Inicio y en Encargos
      void fin.reload(['enc']) // y se confirma (cliente nuevo incluido) por detrás
      // 2) Si pagó por adelantado o dejó seña, entra como venta hoy
      if (!editing && (e.payMode === 'prepaid' || e.payMode === 'deposit')) {
        const amount = e.payMode === 'prepaid' ? e.total : deposit
        await fin.saveMovement({ id: newId(), date: payDate, kind: 'sale', amount, accountId: payAcc, encargoId: clean.id,
          items: e.payMode === 'prepaid' ? e.items.map((i) => ({ menuId: i.menuId, name: i.name, qty: i.qty, price: i.price })) : null,
          note: `${e.payMode === 'prepaid' ? 'Encargo pagado' : 'Seña'} · ${name}` }, 'Guardado')
      } else {
        notify(editing ? 'Pedido actualizado' : 'Pedido guardado')
      }
      onClose()
    } catch (err) { notify(friendly(err), 'error') } finally { setSaving(false) }
  }

  // ---------- Las partes del formulario (se arman en 3 pasos al cargar, o todas juntas al editar) ----------
  const custRow = (c: Customer) => {
    const debt = customerDebt(c.id, fin.encargos, fin.movs)
    return (
      <button key={c.id} role="option" aria-selected="false" onClick={() => tapCustomer(c)}>
        <Icon name="corazon" size={18} /><span className="grow"><b>{c.name}</b><small>{[c.phone, ...(c.tags ?? [])].filter(Boolean).join(' · ')}</small></span>
        {debt > 0 && <em className="debe">Debe {money(debt)}</em>}<Icon name="adelante" size={18} />
      </button>
    )
  }
  const customerPick = (
    <>
      {match ? (
        <div className="cust-picked">
          <span className="grow"><b>{match.name}</b><small>{[match.phone, ...addressesOf(match)].filter(Boolean).join(' · ') || 'Sin teléfono ni dirección'}</small>
            {(match.tags ?? []).length > 0 && <span className="tag-chips">{match.tags!.map((t) => <span key={t} className="tag-chip">{t}</span>)}</span>}</span>
          {!editing && <button className="btn ghost sm" onClick={clearCustomer}>Cambiar</button>}
        </div>
      ) : (
        <label className="field"><span>{wizard ? 'Buscá o escribí el nombre' : 'Nombre'}</span>
          <input className={`input ${tried && errors.name ? 'err' : ''}`} value={e.customerName} onChange={(ev) => typeName(ev.target.value)} placeholder="Escribí el nombre para buscarlo" autoComplete="off" />
          <Err k="name" />
        </label>
      )}
      {suggestions.length > 0 && <div className="cust-sugg" role="listbox" aria-label="Clientes guardados">{suggestions.map(custRow)}</div>}
      {wizard && !match && !e.customerName.trim() && frequent.list.length > 0 && (
        <>
          <p className="wz-h">{frequent.byOrders ? 'Los que más piden' : 'Clientes'}</p>
          <div className="cust-sugg" role="listbox" aria-label={frequent.byOrders ? 'Los que más piden' : 'Clientes'}>{frequent.list.map(custRow)}</div>
        </>
      )}
      {!match && e.customerName.trim() && <small className="muted">{suggestions.length ? 'Tocá el cliente si ya está agendado. Si no, sigue como ' : 'No está agendado: se agenda solo como '}<b>cliente nuevo</b> al guardar.</small>}
      {!match && e.customerName.trim() && <TagPicker value={newTags} onChange={setNewTags} options={allTags(fin.customers)} label="Etiquetas del cliente nuevo (opcional)" />}
    </>
  )
  const phoneField = (
    <label className="field"><span>Teléfono / WhatsApp{wizard && !match && <small> (opcional)</small>}</span><input className="input" inputMode="tel" value={e.phone} onChange={(ev) => set('phone', ev.target.value)} placeholder="3863 123456" />
      {phoneChanged && <small className="hint-only">Solo para este encargo · <button className="linkish" onClick={() => set('phone', match!.phone)}>volver al agendado</button></small>}</label>
  )
  const addressField = (
    <label className="field"><span>Dirección</span><input className="input" value={e.address} onChange={(ev) => set('address', ev.target.value)} placeholder="Calle y número" />
      {addressChanged && <small className="hint-only">Solo para este encargo · <button className="linkish" onClick={() => set('address', savedAddrs[0] ?? '')}>volver a la agendada</button></small>}
      {savedAddrs.length > 1 && (
        <span className="addr-pick" role="group" aria-label="Elegir dirección agendada">
          {savedAddrs.map((a) => <button key={a} type="button" className={e.address.trim() === a ? 'on' : ''} onClick={() => set('address', a)}>📍 {a}</button>)}
        </span>
      )}</label>
  )
  const deliveryFields = (
    <>
      <div className="field"><span>Día</span>
        <div className="pick-chips" role="group" aria-label="Día">
          <button type="button" className={e.deliveryDate === fin.today && !showOther ? 'on' : ''} onClick={() => { setOtherDay(false); set('deliveryDate', fin.today) }}>Hoy</button>
          <button type="button" className={e.deliveryDate === tomorrow && !showOther ? 'on' : ''} onClick={() => { setOtherDay(false); set('deliveryDate', tomorrow) }}>Mañana</button>
          <button type="button" className={showOther ? 'on' : ''} onClick={() => setOtherDay(true)}>{showOther ? dayLabel(e.deliveryDate) : 'Otro día'}</button>
        </div>
        {showOther && <input className="input" type="date" value={e.deliveryDate} onChange={(ev) => set('deliveryDate', ev.target.value || e.deliveryDate)} aria-label="Elegir fecha" />}
      </div>
      <div className="field"><span>Horario <small>(opcional)</small></span>
        <div className="pick-chips scroll" role="group" aria-label="Horario">
          <button type="button" className={/antes posible/i.test(e.timeSlot) ? 'on' : ''} onClick={() => set('timeSlot', 'Lo antes posible')}>Lo antes posible</button>
          {slotOptions.map((sl) => {
            const n = slotLoad(sl)
            return <button key={sl} type="button" className={`${slotTime(e.timeSlot) === slotTime(sl) ? 'on' : ''} ${n >= cap ? 'full' : ''}`} onClick={() => set('timeSlot', sl)}>{sl.replace(' h', '')}{n > 0 && <small>{n}/{cap}</small>}</button>
          })}
        </div>
        <input className="input" value={e.timeSlot} onChange={(ev) => set('timeSlot', ev.target.value)} placeholder="O escribí otro horario" aria-label="Escribir horario" />
      </div>
      <div className="pick-chips two" role="group" aria-label="Envío o retira">
        <button type="button" className={e.fulfillment === 'delivery' ? 'on' : ''} aria-pressed={e.fulfillment === 'delivery'} onClick={() => set('fulfillment', 'delivery')}><span><Icon name="moto" size={20} /> Envío</span></button>
        <button type="button" className={e.fulfillment === 'pickup' ? 'on' : ''} aria-pressed={e.fulfillment === 'pickup'} onClick={() => set('fulfillment', 'pickup')}><span><Icon name="casa" size={20} /> Retira</span></button>
      </div>
    </>
  )
  const itemsList = (
    <div className="sale-items">
      {e.items.map((it, i) => {
        // Guarnición con botones: primero las que más salen; "Otra…" muestra todas
        const sideList = allSides === i ? sides : it.side && !topSides.some((s) => s.name === it.side) ? [...topSides, ...sides.filter((s) => s.name === it.side)] : topSides
        return (
          <div key={it.menuId + i} className="sale-item enc-item">
            <b>{it.menuId === SPECIAL && '✍ '}{it.name}<small className="it-price"> · {money(it.price * it.qty)}</small></b>
            <div className="qty sm">
              <button onClick={() => setItems(it.qty <= 1 ? e.items.filter((_, j) => j !== i) : e.items.map((x, j) => (j === i ? { ...x, qty: x.qty - 1 } : x)))} aria-label="Uno menos"><Icon name={it.qty <= 1 ? 'basura' : 'menos'} size={18} /></button>
              <output>{it.qty}</output>
              <button onClick={() => setItems(e.items.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x)))} aria-label="Uno más"><Icon name="mas" size={18} /></button>
            </div>
            {needsSide(it.menuId) && (
              <div className={`field side-pick ${tried && !editing && !it.side ? 'need' : ''}`}><span>Guarnición{!it.side && <small> · tocá una</small>}</span>
                <div className="side-chips" role="group" aria-label={`Guarnición de ${it.name}`}>
                  {sideList.map((sd) => (
                    <button key={sd.id} type="button" className={it.side === sd.name ? 'on' : ''} aria-pressed={it.side === sd.name} onClick={() => { setSide(i, it.side === sd.name ? '' : sd.name); setAllSides(null) }}>{sd.name}{sd.price ? <small> + {money(sd.price)}</small> : null}</button>
                  ))}
                  {allSides !== i && sides.length > sideList.length && <button type="button" className="more" onClick={() => setAllSides(i)}>Otra…</button>}
                </div>
              </div>
            )}
            {openItem === i || (it.menuId === SPECIAL && !it.price) ? <>
            {it.menuId === SPECIAL && <input className="input" value={it.name} onChange={(ev) => setItems(e.items.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} placeholder="¿Qué pidió? (ej: tarta de jamón y queso)" aria-label="Qué pidió" />}
            {it.menuId === SPECIAL && !it.price && <small className="hint-only special-hint">Poné el precio de este pedido especial:</small>}
            <PriceInput label={`Precio de ${it.name}`} value={it.price} onChange={(n) => setItems(e.items.map((x, j) => (j === i ? { ...x, price: n } : x)))} />
            <input className="input" value={it.notes ?? ''} onChange={(ev) => setItems(e.items.map((x, j) => (j === i ? { ...x, notes: ev.target.value } : x)))} placeholder="Aclaración (ej: sin cebolla, bien cocido)" aria-label={`Aclaración de ${it.name}`} />
            </> : <button type="button" className="linkish it-edit" onClick={() => setOpenItem(i)}>✎ {it.notes ? `"${it.notes}" · ` : ''}cambiar precio o aclaración</button>}
          </div>
        )
      })}
      {e.items.length === 0 && <p className="muted small">Tocá <b>+</b> en los platos de abajo. Primero están los destacados (★) y los más pedidos.</p>}
    </div>
  )
  const dishPicker = (
    <div className="dish-pick">
      <label className="search adm-search"><Icon name="buscar" size={20} /><span className="sr-only">Buscar plato</span>
        <input type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Buscar plato o escribir un pedido especial" onKeyDown={(ev) => { if (ev.key === 'Enter' && q.trim() && shownDishes.length === 0) { ev.preventDefault(); addSpecial(q) } }} /></label>
      <ul className="dish-list">
        {shownDishes.map((d) => {
          const n = qtyOf(d)
          return (
            <li key={d.menuId + d.name} className={n ? 'on' : ''}>
              <span className="grow"><b>{featured.includes(d.menuId) && '★ '}{d.name}</b><small>{money(d.price)}{d.hasSide && sides.length ? ' · con guarnición' : ''}</small></span>
              {n > 0 && <span className="dish-n" aria-label={`${n} agregados`}>{n}</span>}
              <button className="add-btn" onClick={() => addDish(d)} aria-label={`Agregar ${d.name}`}><Icon name="mas" size={22} /></button>
            </li>
          )
        })}
        {shownDishes.length === 0 && <li className="muted">No hay platos con ese nombre: podés cargarlo como pedido especial.</li>}
      </ul>
      <button type="button" className="btn soft special-add" onClick={() => addSpecial(q)}>
        <Icon name="lapiz" size={18} />{q.trim() ? <>Agregar "{q.trim()}" como pedido especial</> : 'Pedido especial (escribir lo que pidió)'}
      </button>
      {!nq && !allDishes && matching.length > shownDishes.length && <button type="button" className="btn ghost" onClick={() => setAllDishes(true)}><Icon name="abajo" size={18} />Ver todos los platos ({matching.length})</button>}
      <Err k="items" />
      <Err k="sides" />
    </div>
  )
  const totalField = (
    <label className="field"><span>Total del {wizard ? 'pedido' : 'encargo'} {e.items.length > 0 && <small>(suma de platos: {money(itemsTotal)})</small>}</span>
      <PriceInput label="Total" value={e.total} onChange={(n) => { setExtra(n - itemsTotal); set('total', n) }} />
      <small>Podés cambiarlo si hay envío o descuento.</small>
      <Err k="total" />
    </label>
  )
  const payFields = (
    <fieldset className="group">
      <legend>¿Cómo paga?</legend>
      {/* Botones grandes: cómo está la plata */}
      <div className="paygrid">
        {PAY_OPTIONS.map((o) => {
          const on = o.key === 'debt' ? owes : !owes && e.payMode === o.key
          return (
            <button key={o.key} type="button" className={`po ${on ? 'on' : ''} ${o.key === 'debt' ? 'debe' : ''}`} aria-pressed={on}
              onClick={() => { if (o.key === 'debt') { setOwes(true); set('payMode', 'pending') } else { setOwes(false); set('payMode', o.key) } }}>
              <b>{o.title}</b><span>{o.sub}</span>
            </button>
          )
        })}
      </div>
      {!owes && e.payMode === 'deposit' && (
        <label className="field"><span>¿Cuánto dejó de seña?</span><PriceInput label="Seña" value={deposit} onChange={setDeposit} /><Err k="deposit" />
          {deposit > 0 && deposit < e.total && <small>Queda por cobrar {money(e.total - deposit)}.</small>}</label>
      )}
      {!owes && (e.payMode === 'prepaid' || e.payMode === 'deposit') && (
        <div className="field"><span>¿Dónde entró la plata?</span>
          <div className="paygrid acc">
            {fin.accounts.filter((a) => a.active).map((a) => (
              <button key={a.id} type="button" className={`po ${payAcc === a.id ? 'on' : ''}`} aria-pressed={payAcc === a.id} onClick={() => setPayAcc(a.id)}><b>{a.name}</b></button>
            ))}
          </div>
          <PayDate value={payDate} onChange={setPayDate} orderDate={e.deliveryDate} />
        </div>
      )}
      {owes && <small className="muted">Se guarda como <b>entregado</b> y sin pagar. Lo cobrás después desde el pedido o desde Clientes.</small>}
      {!owes && e.payMode === 'account' && <small className="muted">Se suma a lo que debe el cliente. Lo cobrás desde Clientes cuando pague.</small>}
    </fieldset>
  )
  const notesField = (
    <label className="field"><span>Notas <small>(opcional)</small></span>
      <input className="input" value={e.notes} onChange={(ev) => set('notes', ev.target.value)} placeholder="Ej: tocar timbre, dejar en portería" />
    </label>
  )
  const itemsText = e.items.map((i) => `${i.qty} ${itemLabel(i)}`).join(' · ')

  // ---------- Pedido nuevo: 3 pasos cortos ----------
  if (wizard) return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={sheetRef} className="sheet fin-form wz" role="dialog" aria-modal="true" aria-labelledby="ef-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head">
          <div className="wz-head">
            <small>Nuevo pedido · paso {step} de 3</small>
            <h2 id="ef-t">{STEP_TITLE[step]}</h2>
            <div className="wz-bar" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= step ? 'on' : ''} />)}</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button>
        </div>
        <div className="fin-form-body">
          {step > 1 && (
            <p className="wz-who"><Icon name="corazon" size={20} /><span><b>{e.customerName.trim()}</b>{step === 3 && <small>{itemsText}</small>}</span></p>
          )}
          {step === 1 && <>
            {customerPick}
            {(match || e.customerName.trim()) && phoneField}
            {match && <small className="muted">Si cambiás el teléfono acá, vale solo para este pedido. Los datos agendados se cambian en Clientes.</small>}
          </>}
          {step === 2 && <>
            {lastOfCustomer && e.items.length === 0 && (
              <div className="wz-usual">
                <p className="wz-h">Lo de siempre</p>
                <p>{lastOfCustomer.items.map((i) => `${i.qty} ${itemLabel(i)}`).join(' · ')}<small> · {money(lastOfCustomer.total)} · {dayLabel(lastOfCustomer.deliveryDate)}</small></p>
                <button className="btn" onClick={copyLast}><Icon name="lista" size={18} />Repetir este pedido</button>
              </div>
            )}
            {e.items.length > 0 && itemsList}
            {dishPicker}
          </>}
          {step === 3 && <>
            <fieldset className="group">
              <legend>Entrega</legend>
              {deliveryFields}
              {e.fulfillment === 'delivery' && addressField}
            </fieldset>
            {totalField}
            {payFields}
            {notesField}
          </>}
        </div>
        <div className="sheet-actions">
          {step === 1
            ? <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
            : <button className="btn ghost lg" onClick={() => go((step - 1) as 1 | 2)}><Icon name="volver" />Atrás</button>}
          {step < 3
            ? <button className="btn lg grow" onClick={next}>Seguir{step === 2 && e.total > 0 ? ` · ${money(e.total)}` : ''}<Icon name="adelante" /></button>
            : <button className="btn lg grow" onClick={() => void save()} disabled={saving}><Icon name="check" />{saving ? 'Guardando…' : `Guardar pedido${e.total > 0 ? ` · ${money(e.total)}` : ''}`}</button>}
        </div>
      </div>
    </div>
  )

  // ---------- Editar un pedido: todo junto, para ir directo a lo que hay que cambiar ----------
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="ef-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head"><h2 id="ef-t">Editar pedido</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
          <fieldset className="group">
            <legend>Cliente</legend>
            {customerPick}
            <div className="two-opts">
              {phoneField}
              {addressField}
            </div>
            {match && <small className="muted">Si cambiás el teléfono o la dirección acá, vale solo para este encargo. Los datos agendados se cambian en Clientes.</small>}
          </fieldset>

          <fieldset className="group">
            <legend>Entrega</legend>
            {deliveryFields}
          </fieldset>

          <fieldset className="group">
            <legend>Platos</legend>
            {itemsList}
            {dishPicker}
            {totalField}
          </fieldset>

          <p className="notice small"><span>{paidBefore <= 0 ? <>Para registrar pagos de este pedido usá el botón <b>Cobrar</b>.</>
            : e.total > paidBefore ? <>Ya pagó <b>{money(paidBefore)}</b>. Con este total queda debiendo <b>{money(e.total - paidBefore)}</b>: se cobra con <b>Cobrar</b>.</>
            : e.total < paidBefore ? <>Ya pagó <b>{money(paidBefore)}</b>: pagó <b>{money(paidBefore - e.total)}</b> de más.</>
            : <>Ya pagó <b>{money(paidBefore)}</b>: queda todo pagado.</>}</span></p>

          {notesField}
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" onClick={() => void save()} disabled={saving}><Icon name="check" />{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}

/** Cobrar un monto de un encargo (puede ser parcial) */
export function ChargeForm({ encargo, left, onClose }: { encargo: Encargo; left: number; onClose: () => void }) {
  const fin = useFin()
  const [amount, setAmount] = useState(left)
  const [acc, setAcc] = useState('efectivo')
  const [date, setDate] = useState(fin.today)
  const [saving, setSaving] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet fin-form" role="dialog" aria-modal="true" aria-labelledby="ch-t" onClick={(ev) => ev.stopPropagation()}>
        <div className="fin-form-head"><h2 id="ch-t">Cobrar encargo</h2><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
        <div className="fin-form-body">
          <p><b>{encargo.customerName}</b> · falta cobrar <b>{money(left)}</b></p>
          <label className="field"><span>¿Cuánto pagó?</span><PriceInput label="Monto cobrado" value={amount} onChange={setAmount} />
            {amount > 0 && amount < left && <small>Queda pendiente {money(left - amount)}.</small>}</label>
          <div className="acc-pick">
            {fin.accounts.filter((a) => a.active).map((a) => (
              <label key={a.id} className="choice big"><input type="radio" checked={acc === a.id} onChange={() => setAcc(a.id)} /><span className="grow">{a.name}</span></label>
            ))}
          </div>
          <PayDate value={date} onChange={setDate} orderDate={encargo.deliveryDate} />
          {date === fin.today && <p className="muted small">Entra como venta de hoy en Finanzas.</p>}
        </div>
        <div className="sheet-actions">
          <button className="btn ghost lg" onClick={onClose}>Cancelar</button>
          <button className="btn lg grow" disabled={saving || amount <= 0} onClick={async () => {
            setSaving(true)
            const ok = await fin.saveMovement({ id: newId(), date, kind: 'sale', amount: Math.min(amount, left), accountId: acc, encargoId: encargo.id, orderId: encargo.orderId ?? null,
              note: `Cobro de encargo · ${encargo.customerName}` }, 'Cobro registrado')
            setSaving(false)
            if (ok) onClose()
          }}><Icon name="check" />{saving ? 'Guardando…' : 'Registrar cobro'}</button>
        </div>
      </div>
    </div>
  )
}
