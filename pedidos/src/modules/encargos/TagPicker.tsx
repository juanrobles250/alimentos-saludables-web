// Elegir etiquetas de un cliente: tocar las que ya existen o escribir una nueva.
import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { normTag } from '../../lib/encargos'

export function TagPicker({ value, onChange, options, label = 'Etiquetas' }: {
  value: string[]; onChange: (tags: string[]) => void; options: string[]; label?: string
}) {
  const [text, setText] = useState('')
  const has = (t: string) => value.some((v) => v.toLowerCase() === t.toLowerCase())
  const add = (raw: string) => { const t = normTag(raw); if (t && !has(t)) onChange([...value, t]); setText('') }
  const remove = (t: string) => onChange(value.filter((v) => v !== t))
  const free = options.filter((o) => !has(o))
  return (
    <div className="field tag-picker">
      <span>{label}</span>
      {value.length > 0 && (
        <div className="tag-chips">
          {value.map((t) => (
            <button key={t} type="button" className="tag-chip on" onClick={() => remove(t)} aria-label={`Quitar ${t}`}>{t}<Icon name="cerrar" size={14} /></button>
          ))}
        </div>
      )}
      {free.length > 0 && (
        <div className="tag-chips">
          {free.map((t) => <button key={t} type="button" className="tag-chip add" onClick={() => add(t)}><Icon name="mas" size={14} />{t}</button>)}
        </div>
      )}
      <div className="row-inline">
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nueva etiqueta (ej: Tribunales, Hospital)"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }} aria-label="Escribir etiqueta nueva" />
        <button type="button" className="btn soft" disabled={!text.trim()} onClick={() => add(text)}><Icon name="mas" size={18} />Agregar</button>
      </div>
    </div>
  )
}
