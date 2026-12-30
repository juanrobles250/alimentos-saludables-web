// Datos de ejemplo tomados del menú real (viernes 06/11/26).
// Se usan en el modo demo y con el botón "Cargar menú de ejemplo" del panel.
import type { Catalog, Category, Menu, PriceOption, Settings, Side, Tag } from '../lib/types'

const c = (id: string, name: string, sort: number): Category => ({ id, name, sort })
export const seedCategories: Category[] = [
  c('cat-platos', 'Platos con guarnición', 1),
  c('cat-veggie', 'Línea veggie', 2),
  c('cat-wraps', 'Wraps', 3),
  c('cat-ensaladas', 'Ensaladas', 4),
  c('cat-pastas', 'Pastas y horno', 5),
  c('cat-sopas', 'Sopas gourmet', 6),
  c('cat-bebidas', 'Limonadas detox', 7),
]

export const seedTags: Tag[] = [
  { id: 'tag-dia', name: 'Opción del día', color: '#EE5C00', icon: 'sol', showFilter: true, sort: 1 },
  { id: 'tag-estrella', name: 'Estrella de la semana', color: '#F4D500', icon: 'estrella', showFilter: true, sort: 2 },
  { id: 'tag-nuevo', name: 'Plato nuevo', color: '#E3001B', icon: 'nuevo', showFilter: true, sort: 3 },
  { id: 'tag-veggie', name: 'Veggie', color: '#460052', icon: 'hoja', showFilter: true, sort: 4 },
  { id: 'tag-vegano', name: 'Apto vegano', color: '#009F24', icon: 'hoja', showFilter: true, sort: 5 },
  { id: 'tag-sintacc', name: 'Sin TACC', color: '#2F6B1E', icon: 'sin-tacc', showFilter: true, sort: 6 },
  { id: 'tag-aptocong', name: 'Apto congelar', color: '#2E6E8E', icon: 'copo', showFilter: true, sort: 7 },
  { id: 'tag-congelado', name: 'Congelado', color: '#1F4E66', icon: 'copo', showFilter: true, sort: 8 },
]

const sideNames = [
  'Arroz a la valenciana (sin TACC)', 'Arroz blanco (sin TACC)', 'Arroz primavera (sin TACC)',
  'Fideos spaghetti a la manteca', 'Fideos spaghetti a la provenzal', 'Papas a la provenzal', 'Puré de papa',
  'Puré rosa (papa y remolacha)', 'Puré tricolor (papa, remolacha y calabaza)', 'Tabulé de lentejas con huevo',
  'Tabulé de porotos de soja con huevo', 'Ensalada roja', 'Ensalada rusa con huevo', 'Ensalada mixta',
  'Ensalada campera', 'Ensalada coleslaw', 'Remolacha, chauchas y zapallitos al vapor con huevo',
  'Ensalada de zanahoria, remolacha y huevo', 'Ensalada de pepino, tomate, cebolla morada y perejil',
  'Ensalada de pepino, repollo y cebolla', 'Ensalada de lechuga y tomate', 'Ensalada de lechuga y huevo',
  'Verduras al vapor con huevo',
]
export const seedSides: Side[] = sideNames.map((name, i) => ({ id: `side-${i + 1}`, name, price: 0, active: true, sort: i + 1 }))

let n = 0
const v = (name: string, price: number): PriceOption => ({ id: `v${++n}`, name, price })
const same = (price: number, names: string[]) => names.map((x) => v(x, price))
const integral = (): PriceOption[] => [v('Con masa integral', 0)]
const estilos = (a: number, b: number, c3: number) => [v('Clásicas', a), v('Gratinadas', b), v('Napolitanas', c3)]

type M = Partial<Menu> & Pick<Menu, 'id' | 'name' | 'categoryId'>
const m = (x: M, sort: number): Menu => ({
  description: '', ingredients: [], price: 0, variants: [], options: [], hasSide: false,
  photoUrl: null, thumbUrl: null, tagIds: [], status: 'active', sort, ...x,
})
const photo = (f: string) => ({ photoUrl: `/demo/${f}.jpg`, thumbUrl: `/demo/${f}.jpg` })

const list: M[] = [
  // Platos con guarnición
  { id: 'm-patamuslo', name: 'Pata muslo al horno', categoryId: 'cat-platos', price: 9000, hasSide: true, ...photo('pollo'),
    description: 'Pata muslo de pollo al horno, jugosa y dorada.', ingredients: ['Pollo', 'Especias', 'Aceite de oliva'], tagIds: ['tag-dia'] },
  { id: 'm-bifes', name: 'Bifes de pollo', categoryId: 'cat-platos', hasSide: true,
    variants: same(9000, ['Al limón', 'A la mostaza', 'A la portuguesa']), description: 'Bifes de pollo en tres salsas caseras.', ingredients: ['Pollo'] },
  { id: 'm-teriyaki', name: 'Pollo teriyaki', categoryId: 'cat-platos', variants: same(9000, ['Con arroz blanco (sin TACC)', 'Con fideos spaghetti']),
    ingredients: ['Pollo', 'Salsa de soja', 'Ajo', 'Aceite de oliva', 'Jengibre', 'Ajonjolí', 'Cebollín'] },
  { id: 'm-paquetitos', name: 'Paquetitos de pollo y vegetales', categoryId: 'cat-platos', price: 9000, hasSide: true, options: integral(), ...photo('paquetitos'),
    ingredients: ['Pollo', 'Cebolla', 'Zanahoria', 'Zucchini'] },
  { id: 'm-paq-light', name: 'Paquetitos light', categoryId: 'cat-platos', price: 8000, hasSide: true, options: integral(), tagIds: ['tag-veggie'],
    description: 'Opción sin pollo.', ingredients: ['Col blanca', 'Zanahoria', 'Cebolla', 'Zucchini'] },
  { id: 'm-paq-caprese', name: 'Paquetitos caprese', categoryId: 'cat-platos', price: 8500, hasSide: true, options: integral(), tagIds: ['tag-veggie'],
    description: 'Opción sin pollo.', ingredients: ['Tomate', 'Queso', 'Albahaca'] },
  { id: 'm-tartin', name: 'Tartín', categoryId: 'cat-platos', hasSide: true, options: integral(), tagIds: ['tag-aptocong'], ...photo('tartin'),
    variants: same(9000, ['De pollo y vegetales', 'De pollo y puerros', 'De pollo y espinaca', 'De acelga y ricotta', 'De choclo y cebolla', 'De espinaca', 'De zapallitos verdes', 'De jamón y queso']) },
  { id: 'm-tortillas', name: 'Tortillas sin harina de trigo', categoryId: 'cat-platos', hasSide: true,
    variants: same(8000, ['De papas', 'De acelga y zapallitos verdes', 'De choclo, arvejas, zanahoria y zapallitos']) },
  { id: 'm-gramajo', name: 'Revuelto gramajo', categoryId: 'cat-platos', price: 8500,
    ingredients: ['Jamón cocido', 'Papa', 'Huevos', 'Cebolla', 'Pimiento', 'Arvejas', 'Ajo'] },
  { id: 'm-budin', name: 'Budín light de zucchini', categoryId: 'cat-platos', price: 8000, hasSide: true, tagIds: ['tag-veggie'],
    description: 'Con avena y queso parmesano. Sin harina de trigo.', ingredients: ['Zucchini', 'Vegetales', 'Avena', 'Queso parmesano'] },
  { id: 'm-croquetas', name: 'Croquetas de verdura', categoryId: 'cat-platos', hasSide: true, tagIds: ['tag-veggie'],
    variants: same(8000, ['De zanahoria y zapallitos', 'De acelga', 'De espinaca con queso light']) },
  { id: 'm-muffins', name: 'Muffins salados', categoryId: 'cat-platos', hasSide: true, tagIds: ['tag-veggie'],
    description: 'Con queso light. Sin harina de trigo.',
    variants: same(7500, ['Zapallitos y choclo', 'Acelga y choclo', 'Zanahoria y zucchini con semillas', 'Brócoli y avena con semillas']) },
  { id: 'm-roll', name: 'Roll de acelga y ricotta', categoryId: 'cat-platos', price: 7500, hasSide: true, tagIds: ['tag-veggie'] },
  { id: 'm-nuggets', name: 'Nuggets de zapallitos verdes', categoryId: 'cat-platos', price: 7500, hasSide: true, tagIds: ['tag-veggie'],
    description: 'Rebozados con avena.' },

  // Veggie
  { id: 'm-mila-berenjena', name: 'Milanesas de berenjena', categoryId: 'cat-veggie', hasSide: true, variants: estilos(7500, 8500, 9000),
    tagIds: ['tag-veggie', 'tag-aptocong'], ...photo('berenjena') },
  { id: 'm-mila-soja-rellena', name: 'Milanesas de soja rellenas', categoryId: 'cat-veggie', hasSide: true, variants: estilos(9000, 10000, 11000),
    tagIds: ['tag-veggie', 'tag-aptocong'] },
  { id: 'm-mila-soja', name: 'Milanesas de soja', categoryId: 'cat-veggie', hasSide: true, variants: estilos(7500, 8500, 9000),
    tagIds: ['tag-veggie', 'tag-aptocong'], description: 'Nuestro origen: más de 20 años haciendo milanesas de soja caseras.' },
  { id: 'm-hamburguesas', name: 'Hamburguesas veggies', categoryId: 'cat-veggie', hasSide: true, variants: estilos(7000, 8000, 9000),
    tagIds: ['tag-veggie', 'tag-aptocong'],
    description: 'Sabores: soja y calabaza, quinoa primavera, quinoa y espinaca, lentejas, lentejas y remolacha, garbanzos, zanahoria y garbanzo, arroz y acelga. Contanos cuál en el comentario.' },
  { id: 'm-empanadas', name: 'Empanadas de soja x 6', categoryId: 'cat-veggie', price: 5000, ...photo('empanadas'),
    tagIds: ['tag-veggie', 'tag-aptocong'], description: 'Al horno, por 6 unidades.' },
  { id: 'm-milhojas', name: 'Milhojas de berenjena', categoryId: 'cat-veggie', price: 8500, tagIds: ['tag-veggie'], ingredients: ['Berenjenas', 'Tomate', 'Queso'] },
  { id: 'm-pocket', name: 'Pizza pocket vegetariana napolitana', categoryId: 'cat-veggie', price: 8000, tagIds: ['tag-veggie', 'tag-nuevo'],
    description: 'Sin harina y sin avena. Tamaño individual, con salsa de tomate y queso light gratinado.',
    ingredients: ['Arroz', 'Zapallito verde', 'Espinaca', 'Zanahoria', 'Acelga', 'Calabaza', 'Berenjena', 'Zucchini'] },
  { id: 'm-keto', name: 'Pizza keto napolitana', categoryId: 'cat-veggie', price: 8000, tagIds: ['tag-veggie'],
    ingredients: ['Huevos', 'Mozzarella', 'Salsa de tomate', 'Orégano', 'Aceitunas'] },

  // Wraps
  { id: 'm-wraps', name: 'Wraps', categoryId: 'cat-wraps', options: integral(), tagIds: ['tag-estrella'], ...photo('wraps'),
    description: 'Si querés combinados, elegí uno y aclarale el segundo en el comentario (máximo dos variedades).',
    variants: same(12000, ['De pollo y vegetales asados', 'De pollo, cebolla, pimiento y tomate', 'De pollo con verduras rehogadas, choclo y arvejas',
      'De pollo, jamón y queso', 'Waldorf', 'De atún', 'Mediterráneo', 'Veggie de garbanzos o lentejas', 'Cabbage', 'Umami']) },

  // Ensaladas
  { id: 'm-ensaladas', name: 'Ensaladas frescas', categoryId: 'cat-ensaladas', description: 'Podés elegir arroz integral o arroz blanco sin TACC.',
    variants: [v('1 · Arroz integral, zanahoria, cherry, huevo y palta', 6000), v('2 · Pollo, arroz integral, zanahoria, cherry, huevo y palta', 8000),
      v('3 · Pollo, repollo, arvejas y calabaza', 6500), v('4 · Arroz integral, lechuga, cherry y atún', 6000),
      v('5 · Spaghetti, zanahoria, calabaza, jamón y palta', 6000), v('6 · Repollo morado, apio, cherry, choclo y jamón', 6000),
      v('7 · Atún, cherry, pepino, garbanzos, palta y cebolla morada', 8000), v('8 · Zanahoria, remolacha, garbanzos, cherry y huevo', 5000)] },
  { id: 'm-premium', name: 'Ensalada premium rúcula y atún', categoryId: 'cat-ensaladas', price: 12000,
    ingredients: ['Lomo de atún', 'Rúcula', 'Tomates cherry', 'Palta', 'Queso parmesano', 'Huevo'] },
  { id: 'm-pasta-med', name: 'Ensalada de pasta mediterránea', categoryId: 'cat-ensaladas', variants: same(7500, ['Fría', 'Caliente']),
    ingredients: ['Fusilli', 'Queso', 'Zucchini', 'Berenjena', 'Zanahoria', 'Tomate', 'Albahaca', 'Orégano', 'Aceto'] },
  { id: 'm-pasta-caprese', name: 'Ensalada de pasta caprese', categoryId: 'cat-ensaladas', variants: same(7500, ['Fría', 'Caliente']),
    ingredients: ['Farfalle', 'Queso', 'Tomate', 'Albahaca', 'Aceto', 'Aceite de oliva'] },
  { id: 'm-pasta-atun', name: 'Ensalada de pasta con atún', categoryId: 'cat-ensaladas', variants: same(7500, ['Fría', 'Caliente']),
    ingredients: ['Fusilli', 'Atún', 'Tomate', 'Remolacha', 'Chaucha', 'Huevo', 'Aceto'] },
  { id: 'm-waldorf', name: 'Ensalada Waldorf', categoryId: 'cat-ensaladas', price: 9000,
    ingredients: ['Pollo', 'Manzana', 'Apio', 'Nueces', 'Huevo', 'Aceitunas', 'Lechuga', 'Aderezo'] },
  { id: 'm-primavera', name: 'Bandeja primavera', categoryId: 'cat-ensaladas', price: 9000, description: 'Consultanos si querés cambiar algún ingrediente.',
    ingredients: ['Pollo al vapor', 'Jamón', 'Queso', 'Choclo', 'Arvejas', 'Tomate', 'Zanahoria', 'Lechuga', 'Arroz', 'Huevo'] },

  // Pastas y horno
  { id: 'm-ravioles', name: 'Ravioles con bolognesa', categoryId: 'cat-pastas', price: 9000, ...photo('ravioles') },
  { id: 'm-canelones', name: 'Canelones sin harina de trigo', categoryId: 'cat-pastas', tagIds: ['tag-aptocong'],
    description: 'Con queso light gratinado. Salsa blanca, fileto o mixta: aclaralo en el comentario.',
    variants: same(8000, ['De pollo y vegetales', 'De acelga y ricotta', 'De choclo']) },
  { id: 'm-crepes-espinaca', name: 'Crepés de espinaca con pollo y vegetales', categoryId: 'cat-pastas', price: 8000,
    description: 'Con salsa fileto y queso light. Sin harina de trigo.' },
  { id: 'm-crepes-remolacha', name: 'Crepés de remolacha, espinaca y ricotta', categoryId: 'cat-pastas', price: 8000, tagIds: ['tag-veggie'], ...photo('crepes'),
    description: 'Con salsa fileto y queso light. Sin harina de trigo.' },
  { id: 'm-wok', name: 'Wok de pollo y vegetales', categoryId: 'cat-pastas', price: 9000, description: 'Con fideos tirabuzón.' },

  // Sopas
  { id: 'm-sopas', name: 'Sopas gourmet 300 ml', categoryId: 'cat-sopas', tagIds: ['tag-veggie'],
    variants: same(3000, ['Crema de arvejas', 'Crema de calabaza y zanahoria', 'Crema de choclo y cebolla', 'Vegetales y avena']) },

  // Bebidas
  { id: 'm-limonada', name: 'Limonada detox', categoryId: 'cat-bebidas', tagIds: ['tag-vegano'],
    variants: same(2500, ['Maracuyá y limón', 'Menta y limón', 'Kiwi y limón', 'Manzana, apio, jengibre y limón', 'Zanahoria, jengibre y limón',
      'Frutilla, menta y limón', 'Naranja, remolacha, apio y limón', 'Naranja, zanahoria y jengibre', 'Sandía, limón y jengibre']) },
]
export const seedMenus: Menu[] = list.map((x, i) => m(x, i + 1))

export const defaultSettings: Settings = {
  businessName: 'Alimentos Saludables',
  whatsapp: '5493863576865',
  ordersEnabled: true,
  days: [1, 2, 3, 4, 5, 6],
  ordersOpen: '08:00',
  kitchenClose: '14:00',
  delivery: { enabled: true, start: '12:00', end: '14:30', step: 30 },
  pickup: { enabled: true, start: '11:30', end: '14:30', step: 30 },
  deliveryNote: 'El costo del envío se coordina por WhatsApp.',
  pickupAddress: '',
  paymentMethods: [
    { id: 'pay-efectivo', name: 'Efectivo', details: '' },
    { id: 'pay-transferencia', name: 'Transferencia', details: 'Te pasamos el alias por WhatsApp.' },
  ],
  featured: ['m-patamuslo', 'm-wraps', 'm-crepes-remolacha'],
  greeting: '¡Hola Alimentos Saludables! 🌿 Quiero hacer este pedido:',
  closedMessage: 'En este momento no estamos tomando pedidos. ¡Te esperamos en el próximo horario!',
  priceNote: 'Los precios son un subtotal: el precio final te lo confirmamos por WhatsApp.',
  special: {
    enabled: true,
    title: 'Pedido especial',
    description: '¿Querés algo que no está en el menú, una porción distinta o un menú para una dieta? Escribinos y te pasamos el precio por WhatsApp.',
    placeholder: 'Ej: 4 porciones de tartín de acelga sin cebolla para el sábado',
  },
  timezone: 'America/Argentina/Tucuman',
}

export const seedCatalog = (): Catalog => ({
  menus: structuredClone(seedMenus),
  categories: structuredClone(seedCategories),
  tags: structuredClone(seedTags),
  sides: structuredClone(seedSides),
  settings: structuredClone(defaultSettings),
})
