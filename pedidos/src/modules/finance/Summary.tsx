// Resúmenes (solo dueño), pensado primero para el celular:
// arriba alertas y tarjetas grandes; abajo secciones que se abren tocando el título.
import { useMemo, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { money } from '../../lib/format'
import {
  alerts as buildAlerts, analyze, dailySales, expensesByCategory, monthName, monthOf, monthRange, prevMonth, topDishes, totals, weekRange,
} from '../../lib/finance'
import { useAdmin } from '../admin/context'
import { useFin } from './store'

type Period = 'hoy' | 'semana' | 'mes' | 'elegir'

const pct = (cur: number, prev: number) => {
  if (!prev) return cur ? 'nuevo' : '—'
  const v = ((cur - prev) / Math.abs(prev)) * 100
  return `${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(0)}%`
}
/** $1,2 M · $350 mil: montos cortos para gráficos chicos */
const short = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(1).replace('.', ',')} M` : Math.abs(n) >= 1e3 ? `$${Math.round(n / 1e3)} mil` : money(n))

function Section({ title, icon, open, children }: { title: string; icon: Parameters<typeof Icon>[0]['name']; open?: boolean; children: ReactNode }) {
  return (
    <details className="card fold" open={open}>
      <summary><Icon name={icon} size={20} /><span>{title}</span><Icon name="abajo" size={20} className="chev" /></summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}

export function ReportsTab() {
  const fin = useFin()
  const { catalog } = useAdmin()
  const days = catalog!.settings.days
  const [period, setPeriod] = useState<Period>('mes')
  const [ym, setYm] = useState(monthOf(fin.today))
  const cur = monthOf(fin.today)
  const range = period === 'hoy' ? { from: fin.today, to: fin.today } : period === 'semana' ? weekRange(fin.today) : monthRange(period === 'mes' ? cur : ym)
  const isCurrentMonth = period === 'mes' || (period === 'elegir' && ym === cur)
  const list = useMemo(() => fin.movs.filter((m) => m.date >= range.from && m.date <= range.to), [fin.movs, range.from, range.to])
  const t = totals(list)
  const an = useMemo(() => analyze({ movs: list, all: fin.movs, cats: fin.cats, fixed: fin.fixed, from: range.from, to: range.to, today: fin.today, days, isCurrentMonth }),
    [list, fin.movs, fin.cats, fin.fixed, range.from, range.to, fin.today, days, isCurrentMonth])
  const warn = useMemo(() => buildAlerts({ movs: list, all: fin.movs, cats: fin.cats, fixed: fin.fixed, suppliers: fin.suppliers, cashDays: fin.cashDays, from: range.from, to: range.to, today: fin.today, analysis: an }),
    [list, fin, range.from, range.to, an])
  const cats = expensesByCategory(list, fin.cats)
  const top = topDishes(list).slice(0, 10)
  const maxCat = Math.max(1, ...cats.map((c) => c.amount))
  const maxTop = Math.max(1, ...top.map((d) => d.qty))
  const allMonths = useMemo(() => [...new Set([cur, ...fin.movs.map((m) => monthOf(m.date))])].sort().reverse(), [fin.movs, cur])

  // Comparación de meses
  const months = useMemo(() => {
    const out: string[] = []; let m = cur
    for (let i = 0; i < 6; i++) { out.unshift(m); m = prevMonth(m) }
    return out.map((mo) => { const r = monthRange(mo); return { mo, ...totals(fin.movs.filter((x) => x.date >= r.from && x.date <= r.to)) } })
  }, [fin.movs, cur])
  const thisM = months[5], lastM = months[4]
  const maxBar = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]))

  const foodState = an.foodPct == null ? '' : an.foodPct <= 0.35 ? 'ok' : an.foodPct <= 0.4 ? 'warn' : 'bad'
  const beState = !an.breakEvenDaily ? '' : an.avgDaily >= an.breakEvenDaily ? 'ok' : 'bad'

  return (
    <div className="fin-tab summary">
      <div className="seg fin-seg" role="tablist">
        {([['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Este mes'], ['elegir', 'Otro mes']] as [Period, string][]).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={period === id} className={period === id ? 'on' : ''} onClick={() => setPeriod(id)}>{l}</button>
        ))}
      </div>
      {period === 'elegir' && (
        <label className="field"><span>Mes</span>
          <select className="select" value={ym} onChange={(e) => setYm(e.target.value)}>{allMonths.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select>
        </label>
      )}

      {warn.length > 0 && (
        <ul className="alerts" aria-label="Alertas">
          {warn.map((a, i) => <li key={i} className={a.level}><Icon name={a.level === 'bad' ? 'info' : 'reloj'} size={20} /><span>{a.text}</span></li>)}
        </ul>
      )}

      <div className="fin-cards">
        <div className="in"><span>Ingresos</span><b>{money(t.income)}</b></div>
        <div className="out"><span>Egresos</span><b>{money(t.expense)}</b></div>
        <div className={t.profit >= 0 ? 'pos' : 'neg'}><span>Ganancia</span><b>{money(t.profit)}</b></div>
      </div>

      <div className="kpis">
        <div className={`kpi ${foodState}`}>
          <span className="kpi-t">Costo de mercadería</span>
          <b>{an.foodPct == null ? '—' : `${Math.round(an.foodPct * 100)}%`}</b>
          <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (an.foodPct ?? 0) * 100 / 0.6 * 100 / 100)}%` }} /><em style={{ left: `${35 / 0.6}%` }} /></div>
          <small>De cada $100 vendidos, {an.foodPct == null ? '—' : `$${Math.round(an.foodPct * 100)}`} se van en verdura, carne, almacén, lácteos y soja. Lo sano: hasta 35%.</small>
        </div>
        <div className={`kpi ${beState}`}>
          <span className="kpi-t">Punto de equilibrio</span>
          <b>{an.breakEvenDaily ? `${money(an.breakEvenDaily)}` : '—'}<small> por día</small></b>
          <small>{an.breakEvenDaily
            ? <>Es lo que hay que vender por día para cubrir todos los gastos. Se viene vendiendo <b>{money(an.avgDaily)}</b> por día {an.avgDaily >= an.breakEvenDaily ? '✓ alcanza' : '✗ no alcanza'}.</>
            : 'Aparece cuando haya ventas y gastos cargados.'}</small>
        </div>
        {an.projection ? (
          <div className={`kpi ${an.projection.profit >= 0 ? 'ok' : 'bad'}`}>
            <span className="kpi-t">Proyección de {monthName(cur).split(' ')[0]}</span>
            <b>{money(an.projection.profit)}<small> de ganancia</small></b>
            <small>A este ritmo el mes cierra con <b>{money(an.projection.income)}</b> de ventas. {an.projection.daysLeft > 0 ? `Faltan ${an.projection.daysLeft} días de trabajo.` : 'Es el último día del mes.'}</small>
          </div>
        ) : (
          <div className="kpi">
            <span className="kpi-t">Venta promedio por día</span>
            <b>{money(an.avgDaily)}</b>
            <small>En {an.workedDays} {an.workedDays === 1 ? 'día' : 'días'} de trabajo del período.</small>
          </div>
        )}
      </div>

      {period !== 'hoy' && <Section title="Ventas día por día" icon="estrella" open><DailyChart from={range.from} to={range.to < fin.today ? range.to : fin.today} breakEven={an.breakEvenDaily} /></Section>}

      <Section title="¿En qué se va la plata?" icon="bolsa" open={period === 'hoy'}>
        {cats.length === 0 ? <p className="muted">No hay gastos en este período.</p> : (
          <>
            <div className="split-bar" role="img" aria-label="Reparto de los gastos">
              {(['food', 'variable', 'fixed'] as const).map((k) => (an[k] > 0 ? <i key={k} className={k} style={{ flex: an[k] }} /> : null))}
            </div>
            <p className="legend"><i className="food" />Mercadería {money(an.food)} <i className="variable" />Envases, delivery y comisiones {money(an.variable)} <i className="fixed" />Fijos {money(an.fixed)}</p>
            <ul className="bars">
              {cats.map((c) => (
                <li key={c.id}>
                  <span className="bl">{c.name}</span>
                  <span className="bt"><i style={{ width: `${(c.amount / maxCat) * 100}%` }} /></span>
                  <b>{money(c.amount)}</b>
                  <small>{t.expense ? Math.round((c.amount / t.expense) * 100) : 0}%</small>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section title="Platos más vendidos" icon="plato">
        {top.length === 0 ? <p className="muted">Aparecen cuando confirmás pedidos web o cargás ventas con los platos.</p> : (
          <ul className="bars green">
            {top.map((d, i) => (
              <li key={d.name + i}>
                <span className="bl">{i + 1}. {d.name}</span>
                <span className="bt"><i style={{ width: `${(d.qty / maxTop) * 100}%` }} /></span>
                <b>{d.qty} u.</b>
                <small>{short(d.amount)}</small>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Este mes contra el anterior" icon="lista">
        <div className="compare">
          {([['Ingresos', 'income'], ['Egresos', 'expense'], ['Ganancia', 'profit']] as const).map(([label, k]) => (
            <div key={k}>
              <span>{label}</span>
              <b>{money(thisM[k])}</b>
              <small>{monthName(lastM.mo)}: {money(lastM[k])} · <em className={(k === 'expense' ? thisM[k] <= lastM[k] : thisM[k] >= lastM[k]) ? 'up' : 'down'}>{pct(thisM[k], lastM[k])}</em></small>
            </div>
          ))}
        </div>
        <div className="months-chart" role="img" aria-label="Ingresos y egresos de los últimos 6 meses">
          {months.map((m) => (
            <div key={m.mo} className="mc">
              <div className="mc-bars">
                <i className="in" style={{ height: `${(m.income / maxBar) * 100}%` }} />
                <i className="out" style={{ height: `${(m.expense / maxBar) * 100}%` }} />
              </div>
              <span>{monthName(m.mo).slice(0, 3)}</span>
            </div>
          ))}
        </div>
        <p className="legend"><i className="in" />Ingresos <i className="out" />Egresos</p>
      </Section>
    </div>
  )
}

/** Gráfico de ventas por día: barras finas, línea del promedio y del punto de equilibrio. Toca una barra para ver el día. */
function DailyChart({ from, to, breakEven }: { from: string; to: string; breakEven: number | null }) {
  const fin = useFin()
  const { catalog } = useAdmin()
  const days = catalog!.settings.days
  const data = useMemo(() => dailySales(fin.movs, from, to).filter((d) => days.includes(new Date(d.date + 'T12:00:00Z').getUTCDay()) || d.amount > 0), [fin.movs, from, to, days])
  const [sel, setSel] = useState<number | null>(null)
  if (!data.length) return <p className="muted">Todavía no hay días en este período.</p>
  const worked = data.filter((d) => d.amount > 0)
  const avg = worked.length ? worked.reduce((a, d) => a + d.amount, 0) / worked.length : 0
  const max = Math.max(1, breakEven ?? 0, ...data.map((d) => d.amount)) * 1.08
  const best = data.reduce((a, d) => (d.amount > a.amount ? d : a), data[0])
  const worst = worked.length ? worked.reduce((a, d) => (d.amount < a.amount ? d : a), worked[0]) : null
  const W = 320, H = 150, gap = data.length > 20 ? 2 : 4, bw = (W - gap * (data.length - 1)) / data.length
  const y = (v: number) => H - (v / max) * H
  const label = (iso: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'))
  const s = sel != null ? data[sel] : null
  return (
    <div className="daily">
      <p className="daily-sel" aria-live="polite">{s ? <><b>{label(s.date)}</b>: {money(s.amount)}</> : 'Tocá una barra para ver el día.'}</p>
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="daily-svg" role="img" aria-label="Ventas por día">
        {data.map((d, i) => (
          <rect key={d.date} x={i * (bw + gap)} y={y(d.amount)} width={bw} height={Math.max(0, H - y(d.amount))} rx={Math.min(3, bw / 2)}
            className={`dbar ${d.amount === 0 ? 'zero' : d.date === best.date ? 'best' : worst && d.date === worst.date ? 'worst' : ''} ${sel === i ? 'sel' : ''}`}
            onClick={() => setSel(sel === i ? null : i)} />
        ))}
        {avg > 0 && <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} className="avg-line" />}
        {breakEven ? <line x1={0} x2={W} y1={y(breakEven)} y2={y(breakEven)} className="be-line" /> : null}
      </svg>
      <div className="daily-axis"><span>{label(data[0].date)}</span><span>{label(data[data.length - 1].date)}</span></div>
      <ul className="daily-facts">
        <li><i className="avg" />Promedio por día: <b>{money(avg)}</b></li>
        {breakEven ? <li><i className="be" />Equilibrio: <b>{money(breakEven)}</b></li> : null}
        <li><i className="best" />Mejor día: <b>{label(best.date)}</b> ({money(best.amount)})</li>
        {worst && <li><i className="worst" />Día más flojo: <b>{label(worst.date)}</b> ({money(worst.amount)})</li>}
      </ul>
    </div>
  )
}
