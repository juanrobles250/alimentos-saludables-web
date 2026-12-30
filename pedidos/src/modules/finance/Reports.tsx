// Ajustes del módulo de finanzas (solo dueño). Los resúmenes están en Summary.tsx.
import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { newId } from '../../data'
import { monthOf, monthRange, movementsCSV, prevMonth, type Account } from '../../lib/finance'
import { useAdmin } from '../admin/context'
import { useFin } from './store'

/* ---------------- Ajustes ---------------- */
export function SettingsTab() {
  const fin = useFin()
  const { confirm, nameOf } = useAdmin()
  const [newCat, setNewCat] = useState('')
  const [range, setRange] = useState<'mes' | 'anterior' | 'todo'>('mes')

  function exportCSV() {
    const cur = monthOf(fin.today)
    const r = range === 'mes' ? monthRange(cur) : range === 'anterior' ? monthRange(prevMonth(cur)) : null
    const list = r ? fin.movs.filter((m) => m.date >= r.from && m.date <= r.to) : fin.movs
    const csv = movementsCSV(list, { accounts: fin.accounts, cats: fin.cats, people: fin.people, suppliers: fin.suppliers, nameOf })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = `finanzas-${range === 'todo' ? 'completo' : r!.from.slice(0, 7)}.csv`
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000)
  }

  return (
    <div className="fin-tab">
      <section className="card step">
        <h2><Icon name="billete" />Cajas y comisiones</h2>
        <p className="muted">Si un medio cobra comisión (por ejemplo Mercado Pago), poné el porcentaje: en cada venta que entre por ahí se descuenta sola como gasto "Comisiones".</p>
        {fin.accounts.map((a) => <AccountRow key={a.id} a={a} />)}
      </section>

      <section className="card step">
        <h2><Icon name="etiqueta" />Categorías de gastos</h2>
        <div className="add-line">
          <label className="field grow"><span>Categoría nueva</span><input className="input" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Ej: Panadería" /></label>
          <button className="btn lg" disabled={!newCat.trim()} onClick={async () => {
            if (await fin.saveRow('fin_categories', { id: newId(), name: newCat.trim(), sort: fin.cats.length + 1, active: true }, 'Categoría agregada')) setNewCat('')
          }}><Icon name="mas" />Agregar</button>
        </div>
        <ul className="cat-list">
          {fin.cats.map((c) => (
            <li key={c.id} className={c.active ? '' : 'off'}>
              <span>{c.name}</span>
              <button className="btn ghost" onClick={() => void fin.saveRow('fin_categories', { ...c, active: !c.active }, c.active ? 'Categoría pausada' : 'Categoría activa')}>
                <Icon name={c.active ? 'ojo-no' : 'ojo'} size={18} />{c.active ? 'Pausar' : 'Mostrar'}
              </button>
              <button className="btn ghost" aria-label={`Borrar ${c.name}`} onClick={async () => {
                const used = fin.movs.some((m) => m.categoryId === c.id)
                if (await confirm({ title: `¿Borrar "${c.name}"?`, body: used ? 'Tiene gastos cargados: van a quedar "Sin categoría". Si solo no la usás más, mejor tocá Pausar.' : undefined, yes: 'Sí, borrar', danger: true })) void fin.deleteRow('fin_categories', c.id)
              }}><Icon name="basura" size={18} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card step">
        <h2><Icon name="caja" />Copias de seguridad</h2>
        <p className="muted">Bajate una copia en Excel cuando quieras (por ejemplo, a fin de mes para el contador). Además, cada semana se guarda una copia automática completa en tu GitHub privado.</p>
        <div className="two-opts">
          {([['mes', 'Este mes'], ['anterior', 'Mes anterior'], ['todo', 'Todo']] as const).map(([id, l]) => (
            <label key={id} className="choice"><input type="radio" checked={range === id} onChange={() => setRange(id)} /><span className="grow">{l}</span></label>
          ))}
        </div>
        <button className="btn lg block" onClick={exportCSV}><Icon name="abajo" />Descargar en Excel</button>
      </section>
    </div>
  )
}

function AccountRow({ a }: { a: Account }) {
  const fin = useFin()
  const [v, setV] = useState(a)
  const [txt, setTxt] = useState(String(a.commissionPct).replace('.', ','))
  const dirty = v.name !== a.name || v.commissionPct !== a.commissionPct
  return (
    <div className="acc-row">
      <label className="field grow"><span>Nombre</span><input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      <label className="field pctf"><span>Comisión %</span>
        <input className="input" inputMode="decimal" value={txt}
          onChange={(e) => { setTxt(e.target.value); setV({ ...v, commissionPct: Math.max(0, Math.min(50, Number(e.target.value.replace(',', '.')) || 0)) }) }} />
      </label>
      <button className="btn" disabled={!dirty || !v.name.trim()} onClick={() => void fin.saveRow('fin_accounts', { ...v, name: v.name.trim() }, 'Caja guardada')}><Icon name="check" size={18} />Guardar</button>
    </div>
  )
}
