// Íconos propios (sin librerías externas), trazo redondeado como el kit gráfico de la marca.
import type { TagIcon } from '../lib/types'

const P: Record<string, string> = {
  // etiquetas
  hoja: 'M5 19C5 11 10 5 20 4c-1 9-6 15-15 15ZM5 19l8-8',
  trigo: 'M12 21V8M12 8c-2-1-3-3-3-5 2 0 3 2 3 5Zm0 0c2-1 3-3 3-5-2 0-3 2-3 5Zm0 5c-2-1-4-2-4-5 2 0 4 2 4 5Zm0 0c2-1 4-2 4-5-2 0-4 2-4 5Zm0 5c-2-1-4-2-4-5 2 0 4 2 4 5Zm0 0c2-1 4-2 4-5-2 0-4 2-4 5Z',
  'sin-tacc': 'M12 21V9M12 9c-2-1-3-3-3-5 2 0 3 2 3 5Zm0 0c2-1 3-3 3-5-2 0-3 2-3 5Zm0 5c-2-1-4-2-4-5 2 0 4 2 4 5Zm0 0c2-1 4-2 4-5-2 0-4 2-4 5ZM4 20 20 4',
  estrella: 'm12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7Z',
  copo: 'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2',
  nuevo: 'M12 2l2.4 3.3 4-.9.4 4 3.6 1.9-2 3.5 1.2 3.9-4 .6-1.8 3.7-3.8-1.7L8.2 22l-1.8-3.7-4-.6 1.2-3.9-2-3.5L5.2 8.4l.4-4 4 .9Z',
  sol: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  corazon: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z',
  fuego: 'M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7Z',
  olla: 'M3 10h18M5 10v7a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7M1 10h2M21 10h2M9 6c0-1 1-2 1-3M14 6c0-1 1-2 1-3',
  'sin-lactosa': 'M9 2h6v3l2.5 3.5V21h-11V8.5L9 5ZM6.5 9h11M8 14h8M3 21 21 3',
  'sin-azucar': 'M12 3l7.5 4v8.5L12 20l-7.5-4.5V7ZM4.5 7 12 11.5 19.5 7M12 11.5V20M3 21 21 3',
  pescado: 'M2.5 12c3-5 9.5-6.5 13.5-2.5L21 6v12l-5-3.5c-4 4-10.5 2.5-13.5-2.5ZM8 11h.01M11 9.5c.7 1.6.7 3.4 0 5',
  pollo: 'M14 2a7 7 0 0 1 5 12c-2 2-4.8 2.4-7 1.6L9 18.6l.4 1.8a1.7 1.7 0 1 1-2.8 1.3 1.7 1.7 0 1 1-1.9-2.7l1.8.4 3-3c-.8-2.2-.4-5 1.6-7A7 7 0 0 1 14 2ZM14.5 6.5c1.4.3 2.4 1.3 2.7 2.7',
  proteico: 'M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  manzana: 'M12 8c-2.5-2-8-1.5-8 4.5S8 21 10 21c1 0 1.5-.6 2-.6s1 .6 2 .6c2 0 6-3.5 6-8.5S14.5 6 12 8ZM12 8c0-2 .8-3.5 2-5M13.5 5.5c1.5-1.5 4-1.5 5-.5-1 1.6-3.4 2.2-5 .5',
  // interfaz
  bolsa: 'M5 8h14l-1 12H6ZM9 8V6a3 3 0 0 1 6 0v2',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  cerrar: 'M6 6l12 12M18 6 6 18',
  chat: 'M4 5h16v11H9l-5 4Z M8 10.5h.01M12 10.5h.01M16 10.5h.01',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM21 21l-5-5',
  lapiz: 'M4 20h4L19 9l-4-4L4 16Zm10-14 4 4',
  basura: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  'ojo-no': 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.3 4M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  caja: 'M3 7h18v4H3ZM5 11v9h14v-9M10 15h4',
  volver: 'M15 18l-6-6 6-6',
  adelante: 'M9 18l6-6-6-6',
  check: 'M5 12.5l4.5 4.5L19 7',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  moto: 'M5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 15h6l3-6h-4M14 9l-2-3H9M5 12l3-3h4',
  casa: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  billete: 'M2 6h20v12H2ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 9v.01M18 15v.01',
  foto: 'M3 7h4l2-3h6l2 3h4v13H3ZM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  ajustes: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M16 16v4',
  lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  etiqueta: 'M3 12V3h9l9 9-9 9ZM7.5 7.5h.01',
  plato: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  arriba: 'M6 15l6-6 6 6',
  abajo: 'M6 9l6 6 6-6',
  salir: 'M15 4h4v16h-4M10 16l-4-4 4-4M6 12h10',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v6M12 7.5v.01',
  ayuda: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.01',
  tienda: 'M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6',
}

export type IconName = keyof typeof P | TagIcon

export function Icon({ name, size = 22, stroke = 2, className, title }: { name: IconName; size?: number; stroke?: number; className?: string; title?: string }) {
  const filled = name === 'estrella' || name === 'nuevo'
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={P[name] ?? P.hoja} />
    </svg>
  )
}

export const TAG_ICONS: { id: TagIcon; label: string }[] = [
  { id: 'hoja', label: 'Hoja' }, { id: 'sin-tacc', label: 'Sin TACC' }, { id: 'trigo', label: 'Trigo' },
  { id: 'estrella', label: 'Estrella' }, { id: 'sol', label: 'Sol' }, { id: 'nuevo', label: 'Nuevo' },
  { id: 'copo', label: 'Frío' }, { id: 'corazon', label: 'Corazón' }, { id: 'fuego', label: 'Picante' }, { id: 'olla', label: 'Olla' },
  { id: 'sin-lactosa', label: 'Sin lactosa' }, { id: 'sin-azucar', label: 'Sin azúcar' }, { id: 'pescado', label: 'Pescado' },
  { id: 'pollo', label: 'Pollo' }, { id: 'proteico', label: 'Proteico' }, { id: 'manzana', label: 'Fruta' },
]
