// Piezas visuales chicas que comparten tienda y panel.
import { useEffect, useState, type CSSProperties } from 'react'
import { inkOn } from '../lib/format'
import type { Tag } from '../lib/types'
import { Icon } from './Icon'

export function TagChip({ tag, compact = false }: { tag: Tag; compact?: boolean }) {
  const style: CSSProperties = { background: tag.color, color: inkOn(tag.color) }
  if (compact) {
    return (
      <span className="tag-dot" style={style} title={tag.name}>
        <Icon name={tag.icon} size={14} stroke={2.2} title={tag.name} />
      </span>
    )
  }
  return (
    <span className="tag-chip" style={style}>
      <Icon name={tag.icon} size={14} stroke={2.2} />
      {tag.name}
    </span>
  )
}

/** Foto del plato o, si no tiene, el patrón de la huerta con la hoja de la marca */
export function MenuPhoto({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (!src || failed) {
    return (
      <div className={`photo-ph ${className ?? ''}`} role="img" aria-label={alt}>
        <img src="/marca/01-hoja.svg" alt="" />
      </div>
    )
  }
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
}

export function Toast({ msg, kind = 'ok', onDone }: { msg: string; kind?: 'ok' | 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, kind === 'error' ? 5000 : 2600)
    return () => clearTimeout(t)
  }, [msg, kind, onDone])
  return (
    <div className={`toast ${kind === 'error' ? 'error' : ''}`} role="status">
      <Icon name={kind === 'error' ? 'info' : 'check'} size={20} />
      {msg}
    </div>
  )
}

export function Loading({ text = 'Cargando…' }: { text?: string }) {
  return (
    <div className="center-screen">
      <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
        <div className="spinner" />
        <p className="muted">{text}</p>
      </div>
    </div>
  )
}
