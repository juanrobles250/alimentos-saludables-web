// Secciones del panel. Para sumar un módulo nuevo (Clientes, Stock, Análisis...):
// 1) creá su pantalla en src/modules/admin/ (o en su propia carpeta)
// 2) agregala acá con su ruta, nombre, ícono y una frase de ayuda
// 3) sumá la ruta en AdminApp.tsx
// El menú lateral y las tarjetas del Inicio se arman solos con esta lista.
import type { IconName } from '../../components/Icon'

export interface AdminSection {
  path: string
  label: string
  icon: IconName
  help: string
  /** Aparece como tarjeta grande en el Inicio */
  home?: boolean
  /** Lo del día a día: va primero en el menú, separado del resto */
  main?: boolean
}

export const sections: AdminSection[] = [
  { path: '', label: 'Pedidos de hoy', icon: 'casa', help: 'El recorrido de cada pedido: nuevo, cocina, en camino y entregado.', main: true },
  { path: 'caja', label: 'Caja de hoy', icon: 'billete', help: 'Lo que entró y salió hoy, y cerrar la caja.', main: true },
  { path: 'clientes', label: 'Clientes', icon: 'corazon', help: 'Clientes fijos, cuentas corrientes y quién debe cuánto.', home: true, main: true },
  { path: 'historial', label: 'Historial de pedidos', icon: 'lista', help: 'Todos los pedidos de cualquier día: qué se entregó, qué se canceló y quién debe.', home: true, main: true },
  { path: 'finanzas', label: 'Finanzas', icon: 'billete', help: 'Ventas, gastos, caja, proveedores, personal y resúmenes.', home: true },
  { path: 'menus', label: 'Menús', icon: 'plato', help: 'Platos (precios, fotos, pausar), etiquetas y guarniciones.', home: true },
  { path: 'destacados', label: 'Destacados de hoy', icon: 'estrella', help: 'Elegí los 3 platos que se muestran en grande arriba de todo.', home: true },
  { path: 'redes', label: 'Menú para redes', icon: 'foto', help: 'Armá la imagen del menú para Instagram, Facebook y WhatsApp, lista para descargar.', home: true },
  { path: 'categorias', label: 'Categorías', icon: 'caja', help: 'Los grupos del catálogo: Wraps, Ensaladas, Veggie…', home: true },
  { path: 'configuracion', label: 'Configuración', icon: 'ajustes', help: 'WhatsApp, horarios, formas de pago y mensajes.', home: true },
]
