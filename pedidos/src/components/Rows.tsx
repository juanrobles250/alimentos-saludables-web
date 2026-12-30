// Listas del panel: "renglones que se abren".
// Cerrado: un renglón con lo justo (dato de la izquierda, nombre, una línea de detalle y un cartel a la derecha).
// Al tocarlo se abre debajo con el detalle y los botones. Así 50 elementos entran en la pantalla sin tanto scroll.
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import './rows.css'

export type ChipKind = 'ok' | 'debe' | 'sena' | 'cuenta' | 'muted' | 'warn'

export function RowList({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`lrows ${className}`}>{children}</ul>
}

export function Row({ open, onToggle, lead, title, sub, chip, chipKind = 'muted', tags, children, className = '' }: {
  open: boolean
  onToggle: () => void
  /** Lo que va a la izquierda: hora, iniciales, fecha… */
  lead?: ReactNode
  title: ReactNode
  /** Una sola línea (se corta con "…") */
  sub?: ReactNode
  /** Cartel de la derecha: "Debe $X", "Pagado", "Entregado"… */
  chip?: ReactNode
  chipKind?: ChipKind
  /** Etiquetas chiquitas al lado del nombre */
  tags?: string[]
  /** Lo que se ve al abrir */
  children?: ReactNode
  className?: string
}) {
  return (
    <li className={`lrow ${open ? 'open' : ''} ${className}`}>
      <button className="lrow-head" onClick={onToggle} aria-expanded={open}>
        {lead != null && <span className="lrow-lead">{lead}</span>}
        <span className="lrow-main">
          <span className="lrow-title"><b>{title}</b>{tags?.map((t) => <span key={t} className="lrow-tag">{t}</span>)}</span>
          {sub && <span className="lrow-sub">{sub}</span>}
        </span>
        {chip != null && <span className={`lrow-chip ${chipKind}`}>{chip}</span>}
        <Icon name={open ? 'arriba' : 'abajo'} size={18} className="lrow-chev" />
      </button>
      {open && children && <div className="lrow-body">{children}</div>}
    </li>
  )
}

/** Fila de botones dentro de un renglón abierto */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="lrow-acts">{children}</div>
}

/** Iniciales para el círculo de la izquierda: "Graciela Paz" → "GP" */
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')
