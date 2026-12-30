import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { deliversToday, nextOrderDay } from '../../lib/schedule'
import { useAdmin } from './context'
import { Board } from '../board/Board'
import { InstallApp } from './InstallApp'
import { OwnerStrip } from '../board/OwnerStrip'
import { DayStrip } from '../board/DayStrip'
import { useFin } from '../finance/store'

export function Dashboard({ onLogout }: { onLogout: () => void }) {
  const { catalog, run, me } = useAdmin()
  const [myName, setMyName] = useState('')
  const fin = useFin()
  const [picked, setPicked] = useState<string | null>(null) // null = hoy (sigue al cambiar el día)
  const day = picked ?? fin.today
  const s = catalog!.settings

  const toggle = () => run(() => db.saveSettings({ ...s, ordersEnabled: !s.ordersEnabled }),
    s.ordersEnabled ? 'Listo: la web dejó de tomar pedidos' : 'Listo: la web ya toma pedidos')

  return (
    <div className="page">
      {/* Arriba: pedidos abiertos, días y lo vendido (en la computadora, en dos columnas) */}
      <div className="dash-top">
      {/* Pedidos por la web: chico, arriba de todo */}
      <div className={`kitchen-bar ${s.ordersEnabled ? 'on' : 'off'}`} role="status">
        <span className="dot" aria-hidden="true" />
        <span className="grow">
          <b>{s.ordersEnabled ? 'Pedidos abiertos' : 'Pedidos cerrados'}</b>
          <small>{!s.ordersEnabled ? 'La web no toma pedidos'
            : deliversToday(s) ? 'A toda hora · hoy hay entregas'
              : `A toda hora · próximas entregas: ${nextOrderDay(s.days, s.timezone)?.long ?? 'sin días de entrega'}`}</small>
        </span>
        <button className={`btn sm ${s.ordersEnabled ? 'danger' : ''}`} onClick={() => void toggle()}>
          {s.ordersEnabled ? 'Cerrar' : 'Abrir'}
        </button>
      </div>
      <h1 className="sr-only">Pedidos de hoy</h1>
      <DayStrip day={day} onPick={(d) => setPicked(d === fin.today ? null : d)} />
      <OwnerStrip day={day} />
      </div>
      <Board day={day} onToday={() => setPicked(null)} />

      {me && !s.panelUsers?.some((u) => u.email.toLowerCase() === me) && (
        <section className="card step name-ask">
          <h2><Icon name="corazon" />¿Cómo te llamás?</h2>
          <p className="muted">Se usa para saber quién cargó cada venta o gasto. Se pregunta una sola vez ({me}).</p>
          <div className="row-inline">
            <input className="input big" value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Ej: Isabel" aria-label="Tu nombre" />
            <button className="btn lg" disabled={!myName.trim()} onClick={() => void run(
              () => db.saveSettings({ ...s, panelUsers: [...(s.panelUsers ?? []).filter((u) => u.email.toLowerCase() !== me), { email: me, name: myName.trim() }] }),
              `¡Gracias, ${myName.trim()}!`)}><Icon name="check" />Guardar</button>
          </div>
        </section>
      )}


      <InstallApp className="btn soft block install-m" />
      <button className="btn ghost block logout-m" onClick={onLogout}><Icon name="salir" />Salir del panel</button>
    </div>
  )
}
