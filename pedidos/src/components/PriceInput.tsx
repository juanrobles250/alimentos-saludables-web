import { useEffect, useState } from 'react'

/** Acepta "9000", "9.000", "$ 9.000" */
const parsePrice = (s: string) => Number(String(s).replace(/[^\d]/g, '')) || 0

export function PriceInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const [txt, setTxt] = useState(value ? new Intl.NumberFormat('es-AR').format(value) : '')
  useEffect(() => { setTxt(value ? new Intl.NumberFormat('es-AR').format(value) : '') }, [value])
  return (
    <div className="money-input">
      <span>$</span>
      <input className="input" inputMode="numeric" aria-label={label} placeholder="0" value={txt}
        onChange={(e) => { setTxt(e.target.value); onChange(parsePrice(e.target.value)) }} />
    </div>
  )
}

