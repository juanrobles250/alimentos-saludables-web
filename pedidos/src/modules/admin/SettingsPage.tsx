import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { db, newId } from '../../data'
import { digits } from '../../lib/format'
import { DAY_NAMES, timeSlots } from '../../lib/schedule'
import type { Settings, TimeWindow } from '../../lib/types'
import { useAdmin } from './context'

const ORDER = [1, 2, 3, 4, 5, 6, 0] // lunes primero

function Window({ label, w, onChange }: { label: string; w: TimeWindow; onChange: (w: TimeWindow) => void }) {
  return (
    <div className="win">
      <label className="choice big"><input type="checkbox" checked={w.enabled} onChange={(e) => onChange({ ...w, enabled: e.target.checked })} /><span className="grow">{label}</span></label>
      {w.enabled && (
        <div className="times">
          <label className="field"><span>Desde</span><input className="input" type="time" value={w.start} onChange={(e) => onChange({ ...w, start: e.target.value })} /></label>
          <label className="field"><span>Hasta</span><input className="input" type="time" value={w.end} onChange={(e) => onChange({ ...w, end: e.target.value })} /></label>
          <label className="field"><span>Cada</span>
            <select className="select" value={w.step} onChange={(e) => onChange({ ...w, step: Number(e.target.value) })}>
              {[5, 10, 15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} minutos</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}

export function SettingsPage() {
  const { catalog, run, confirm } = useAdmin()
  const [s, setS] = useState<Settings>(() => structuredClone(catalog!.settings))
  const changed = JSON.stringify(s) !== JSON.stringify(catalog!.settings)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }))
  const phone = digits(s.whatsapp)
  const phoneOk = phone.length >= 11 && phone.length <= 15
  const preview = timeSlots({ ...s.delivery, enabled: true }, s.timezone, 0, new Date(2000, 0, 1, 0, 0))

  async function save() {
    if (!phoneOk) { document.getElementById('wa')?.focus(); return }
    await run(() => db.saveSettings({ ...s, whatsapp: phone, paymentMethods: s.paymentMethods.filter((p) => p.name.trim()) }), 'Configuración guardada')
  }
  async function loadExample() {
    const ok = await confirm({
      title: '¿Cargar el menú de ejemplo?',
      body: catalog!.menus.length ? 'Se van a sumar los platos de ejemplo a los que ya tenés (no se borra nada).' : 'Se cargan unos 40 platos de ejemplo para arrancar.',
      yes: 'Sí, cargar',
    })
    if (ok) await run(() => db.importSeed(), 'Menú de ejemplo cargado')
  }

  return (
    <div className="page">
      <h1 className="page-title">Configuración</h1>
      <p className="page-help">Cambiá lo que necesites y tocá <b>Guardar configuración</b> abajo de todo.</p>

      <section className="card step">
        <h2><Icon name="chat" />WhatsApp de pedidos</h2>
        <label className="field"><span>Número que recibe los pedidos</span>
          <input id="wa" className={`input big ${phoneOk ? '' : 'err'}`} inputMode="tel" value={s.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
          <small>Con 54 9 adelante y el código de área, sin 0 ni 15. Ejemplo: 54 9 3863 576865</small>
          {!phoneOk && <span className="err-msg">El número parece incompleto.</span>}
        </label>
        {phoneOk && <a className="btn soft" href={`https://wa.me/${phone}?text=${encodeURIComponent('Prueba desde el panel ✅')}`} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />Probar el número</a>}
      </section>

      <section className="card step">
        <h2><Icon name="reloj" />Pedidos y días de entrega</h2>
        <label className="choice big"><input type="checkbox" checked={s.ordersEnabled} onChange={(e) => set('ordersEnabled', e.target.checked)} /><span className="grow"><b>Tomar pedidos por la web</b><br /><small className="muted">Los pedidos se toman a toda hora. Si lo apagás, la tienda muestra el menú pero no deja enviar pedidos.</small></span></label>
        <div className="field"><span>Días que hay entregas</span>
          <div className="days">
            {ORDER.map((d) => {
              const on = s.days.includes(d)
              return <button key={d} className={`day ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set('days', on ? s.days.filter((x) => x !== d) : [...s.days, d])}>{on && <Icon name="check" size={16} />}{DAY_NAMES[d]}</button>
            })}
          </div>
        </div>
        <p className="muted small">Los horarios de entrega (envío y retiro) se eligen abajo, en <b>Envío y retiro</b>. Si alguien pide de noche o un día sin entregas, elige horario del próximo día de entregas.</p>
      </section>

      <section className="card step">
        <h2><Icon name="moto" />Envío y retiro</h2>
        <Window label="Hacemos envíos a domicilio" w={s.delivery} onChange={(w) => set('delivery', w)} />
        {s.delivery.enabled && preview.length > 0 && <p className="muted small">El cliente va a ver horarios como: {preview.slice(0, 3).join(' · ')}{preview.length > 3 ? '…' : ''}</p>}
        {s.delivery.enabled && (
          <label className="field"><span>Aviso sobre el envío</span>
            <input className="input" value={s.deliveryNote} onChange={(e) => set('deliveryNote', e.target.value)} />
            <small>Se muestra al cliente y va en el mensaje. Ej: El costo del envío se coordina por WhatsApp.</small></label>
        )}
        <Window label="Se puede retirar en el local" w={s.pickup} onChange={(w) => set('pickup', w)} />
        {s.pickup.enabled && (
          <label className="field"><span>Dirección para retirar <small>(opcional)</small></span>
            <input className="input" value={s.pickupAddress} onChange={(e) => set('pickupAddress', e.target.value)} placeholder="Ej: San Martín 123, Monteros" /></label>
        )}
        {!s.delivery.enabled && !s.pickup.enabled && <p className="err-msg">Activá al menos envío o retiro.</p>}
      </section>

      <section className="card step">
        <h2><Icon name="reloj" />Franjas de entrega</h2>
        <p className="muted small">Las entregas se agrupan en franjas del tamaño de <b>Cada</b> (arriba, en Envío y retiro). Si el cliente elige una franja completa, le sale un aviso para que espere la confirmación por WhatsApp (igual puede enviarlo). Al confirmar, el pedido entra en esa franja o en la siguiente con lugar.</p>
        <div className="times">
          <label className="field"><span>Pedidos por franja</span>
            <select className="select" value={s.slotLimit ?? 3} onChange={(e) => set('slotLimit', Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>hasta {n} {n === 1 ? 'pedido' : 'pedidos'}</option>)}
            </select></label>
          <label className="field"><span>"Lo antes posible" =</span>
            <select className="select" value={s.asapMinutes ?? 40} onChange={(e) => set('asapMinutes', Number(e.target.value))}>
              {[20, 30, 40, 45, 50, 60, 90].map((n) => <option key={n} value={n}>{n} min después de recibido</option>)}
            </select></label>
        </div>
        <small className="muted">Los pedidos "lo antes posible" entran en la franja de esa hora o en la siguiente con lugar. En el Inicio, con <b>Ordenar</b>, los podés arrastrar a otra franja.</small>
      </section>

      <section className="card step">
        <h2><Icon name="billete" />Formas de pago</h2>
        <p className="muted">Solo se informa en el mensaje: la web no cobra.</p>
        <div className="rows-edit">
          {s.paymentMethods.map((p, i) => (
            <div key={p.id} className="pay-row">
              <label className="field"><span>Nombre</span><input className="input" value={p.name} onChange={(e) => set('paymentMethods', s.paymentMethods.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Ej: Mercado Pago" /></label>
              <label className="field"><span>Dato para el cliente <small>(opcional)</small></span><input className="input" value={p.details} onChange={(e) => set('paymentMethods', s.paymentMethods.map((x, j) => (j === i ? { ...x, details: e.target.value } : x)))} placeholder="Ej: Alias: saludables.mp" /></label>
              <button className="btn ghost" onClick={() => set('paymentMethods', s.paymentMethods.filter((_, j) => j !== i))}><Icon name="basura" size={18} />Quitar</button>
            </div>
          ))}
          <button className="btn soft" onClick={() => set('paymentMethods', [...s.paymentMethods, { id: newId(), name: '', details: '' }])}><Icon name="mas" />Agregar forma de pago</button>
        </div>
      </section>

      <section className="card step">
        <h2><Icon name="estrella" />Pedido especial</h2>
        <p className="muted">Es la tarjeta verde que aparece debajo de los 3 destacados. El cliente escribe lo que quiere y el precio se lo confirmás por WhatsApp.</p>
        <label className="choice big"><input type="checkbox" checked={s.special.enabled} onChange={(e) => set('special', { ...s.special, enabled: e.target.checked })} /><span className="grow">Mostrar la tarjeta de pedido especial</span></label>
        {s.special.enabled && <>
          <label className="field"><span>Título</span><input className="input" value={s.special.title} onChange={(e) => set('special', { ...s.special, title: e.target.value })} placeholder="Pedido especial" /></label>
          <label className="field"><span>Explicación para el cliente</span><textarea className="textarea" value={s.special.description} onChange={(e) => set('special', { ...s.special, description: e.target.value })} /></label>
          <label className="field"><span>Ejemplo que aparece en el cuadro de texto</span><input className="input" value={s.special.placeholder} onChange={(e) => set('special', { ...s.special, placeholder: e.target.value })} /></label>
        </>}
      </section>

      <section className="card step">
        <h2><Icon name="lapiz" />Textos</h2>
        <label className="field"><span>Nombre del negocio</span><input className="input" value={s.businessName} onChange={(e) => set('businessName', e.target.value)} /></label>
        <label className="field"><span>Primera línea del mensaje de WhatsApp</span><input className="input" value={s.greeting} onChange={(e) => set('greeting', e.target.value)} /></label>
        <label className="field"><span>Aviso sobre los precios</span>
          <textarea className="textarea" value={s.priceNote} onChange={(e) => set('priceNote', e.target.value)} />
          <small>Se muestra en el pedido y va en el mensaje, debajo del subtotal.</small></label>
        <label className="field"><span>Cartel cuando no se toman pedidos</span><textarea className="textarea" value={s.closedMessage} onChange={(e) => set('closedMessage', e.target.value)} /></label>
      </section>

      <section className="card step">
        <h2><Icon name="corazon" />Quiénes usan el panel</h2>
        <p className="muted">El nombre que aparece en cada movimiento de Finanzas ("Cargó: Isabel"). Cada persona lo pone la primera vez que entra; acá se puede corregir.</p>
        {(s.panelUsers ?? []).length === 0 && <p className="muted small">Todavía nadie cargó su nombre.</p>}
        <div className="rows-edit">
          {(s.panelUsers ?? []).map((u, i) => (
            <div key={u.email} className="pay-row">
              <label className="field"><span>Correo</span><input className="input" value={u.email} readOnly /></label>
              <label className="field"><span>Nombre</span><input className="input" value={u.name} onChange={(e) => set('panelUsers', (s.panelUsers ?? []).map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <button className="btn ghost" onClick={() => set('panelUsers', (s.panelUsers ?? []).filter((_, j) => j !== i))}><Icon name="basura" size={18} />Quitar</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card step">
        <h2><Icon name="caja" />Menú de ejemplo</h2>
        <p className="muted">Carga los platos del menú del 06/11 para no empezar de cero. Después los podés cambiar o borrar.</p>
        <button className="btn soft" onClick={() => void loadExample()}><Icon name="plato" size={18} />Cargar menú de ejemplo</button>
      </section>

      <div className="save-bar">
        <button className="btn lg block" onClick={() => void save()} disabled={!changed}><Icon name="check" />{changed ? 'Guardar configuración' : 'Sin cambios'}</button>
      </div>
    </div>
  )
}
