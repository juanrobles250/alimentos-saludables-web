// @ts-nocheck
// Plantillas para redes · generado desde maquetas-redes/index.html
// Arma el HTML de la pieza (historia o feed) con los platos que elige el admin.
// Para cambiar el diseño, editá las funciones designA/B/C (y designA3/B3/C3 para el Top 3)
// y sus estilos en posters.css.

const IMG = '/'
let DISHES = []
let LIST = []
let state = { format: 'story', mode: '3', prices: true, title: 'dia', badge: 'dia', showDate: true }
/* Títulos que elige el admin: parte manuscrita + parte en mayúsculas */
const TITLES = { dia: ['Menú', 'del día'], semana: ['Menú', 'de la semana'], recom: ['Nuestros', 'recomendados'], cong: ['Listos para', 'congelar'] }
/* Sello del primer plato (o ninguno) */
const BADGES = { dia: ['Plato', 'del día'], recom: ['Te', 'recomendamos'], nuevo: ['', '¡Nuevo!'], estrella: ['Estrella', 'de la semana'], none: null }
const T = () => TITLES[state.title]
/* Achica el título si es largo, para que no choque con la esquina */
const fitSize = (txt, base, chars) => Math.round(base * Math.min(1, chars / Math.max(1, txt.length)))
const hasBadge = () => !!BADGES[state.badge]
const badge = (cls = '') => {
  const b = BADGES[state.badge]; if (!b) return ''
  return `<div class="badge ${cls}"><div>${b[0] ? `<span class="script">${b[0]}</span>` : ''}<b>${b[1]}</b><i>★</i></div></div>`
}
const dateOr = (alt = 'Fresco · casero · saludable') => state.showDate ? today() : alt

const money = (n) => '$' + new Intl.NumberFormat('es-AR').format(n)
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const LEAF = (c = 'var(--leaf)', s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><path d="M8 92C8 46 36 12 92 6c-3 50-32 86-84 86Z" fill="${c}"/><path d="M14 86 62 38" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/></svg>`
const CHAT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke-width="3.2"/></svg>`
const pic = (d) => d.photo ? `<img class="photo" src="${d.photo}" alt="">` : `<div class="ph">${LEAF('#2F6B1E', 110)}</div>`
const ptag = (d) => state.prices ? `<span class="ptag">${d.priceText || money(d.price)}</span>` : ''
const SEAL = `<img class="seal" src="${IMG}marca/02-sello-plato-del-dia.svg" alt="">`
let DATE_TEXT = ''
const today = () => DATE_TEXT
/* verdura ilustrada del kit: 0 tomate · 1 zanahoria · 2 berenjena · 3 morrón · 4 manzana */
const VEG = (i, w, css) => `<div class="veg" style="width:${w}px;background-position:${i * 25}% 50%;${css}"></div>`
const MARQ = (txt, cls = '') => `<div class="marquee ${cls}">${Array.from({ length: 6 }, () => `<span>${txt}</span>`).join('')}</div>`
const SEP = `<svg width="0.8em" height="0.8em" viewBox="0 0 100 100" aria-hidden="true"><path d="M8 92C8 46 36 12 92 6c-3 50-32 86-84 86Z" fill="currentColor"/></svg>`
const leafField = (n, w, h, seed = 1) => `<svg class="layer leafpat" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
  const x = (i * 197 * seed) % w, y = (i * 331 + seed * 71) % h, r = (i * 53) % 360, s = .5 + ((i * 7) % 6) / 6
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M8 92C8 46 36 12 92 6c-3 50-32 86-84 86Z" fill="currentColor"/></g>`
}).join('')}</svg>`

function content() {
  if (state.mode === 'list') return { photos: DISHES.slice(0, 3), list: LIST.slice(0, 10) }
  return { photos: DISHES.slice(0, Number(state.mode)), list: [] }
}
function layout(n, feed, list) {
  if (list) return { cols: 'repeat(3, 1fr)', rows: '1fr', span: [] }
  if (feed) {
    if (n === 3) return { cols: '1.3fr 1fr', rows: '1fr 1fr', span: [{ r: 2 }] }
    if (n === 5) return { cols: '1.5fr 1fr 1fr', rows: '1fr 1fr', span: [{ r: 2 }] }
    return { cols: 'repeat(5, 1fr)', rows: '1fr 1fr', span: [] }
  }
  if (n === 3) return { cols: '1fr 1fr', rows: '1.4fr 1fr', span: [{ c: 2 }] }
  if (n === 5) return { cols: '1fr 1fr', rows: '1.35fr 1fr 1fr', span: [{ c: 2 }] }
  return { cols: '1fr 1fr', rows: 'repeat(5, 1fr)', span: [] }
}
const spanStyle = (s) => s ? `grid-column: span ${s.c || 1}; grid-row: span ${s.r || 1};` : ''
const listBox = (list, cols) => !list.length ? '' : `<div class="listbox"><span class="ribbon lt">También hoy</span>
  <div class="list" style="grid-template-columns:${cols}">${list.map((d) => `<div class="li">${LEAF('#009F24', 28)}<span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></span>${ptag(d)}</div>`).join('')}</div></div>`

/* ---------------- A ---------------- */
function designA() {
  const { photos, list } = content(), feed = state.format === 'feed', g = layout(photos.length, feed, list.length > 0), H = feed ? 1350 : 1920
  const vegs = feed
    ? VEG(0, 150, 'left:-40px;bottom:150px;transform:rotate(-18deg)') + VEG(1, 120, 'right:-30px;top:520px;transform:rotate(24deg)')
    : VEG(0, 190, 'left:-50px;bottom:300px;transform:rotate(-18deg)') + VEG(1, 160, 'right:-36px;top:760px;transform:rotate(24deg)') + VEG(2, 170, 'right:40px;bottom:190px;transform:rotate(-30deg)')
  return `
  <div class="layer huerta-bg"></div>
  ${document.body && ''}<div class="blob"></div><div class="blob2"></div>
  <div class="pedi"><span class="script">¡Pedí ya!</span><b>por mensaje privado</b></div>
  <div class="p-head">
    <div class="logo"><img src="${IMG}marca/logo-320.webp" alt=""></div>
    <div class="ttl"><span class="script">${T()[0]}</span><h2 class="h" style="font-size:calc(${fitSize(T()[1], 124, 8)}px * var(--k))">${T()[1]}</h2><span class="ribbon">${dateOr()}</span></div>
  </div>
  <div class="p-body">
    <div class="grid" style="grid-template-columns:${g.cols};grid-template-rows:${g.rows}">
      ${photos.map((d, i) => `<div class="card ${i === 0 && hasBadge() ? 'first' : ''}" style="${spanStyle(g.span[i])}">${i === 0 ? badge('on-card') : ''}
        <div class="pic">${pic(d)}</div>${ptag(d)}
        <div class="cap">${LEAF('#2F6B1E', 32)}<b>${esc(d.name)}</b></div></div>`).join('')}
    </div>
    ${listBox(list, feed ? '1fr 1fr' : '1fr')}
  </div>
  ${vegs}
  <div class="p-foot">
    <div class="more"><h3 class="h">+100 opciones</h3><span class="script">para todos los gustos y necesidades</span><span class="web">${WEB}</span></div>
    <div class="cta">${CHAT}<span>Pedí por<br>mensaje privado</span></div>
  </div>
  ${MARQ(`Fresco ${SEP} casero ${SEP} saludable ${SEP} ¡Elegí saludable, elegí sentirte bien! ${SEP}`)}`
}

/* ---------------- B ---------------- */
function designB() {
  const { photos, list } = content(), feed = state.format === 'feed', n = photos.length, isList = list.length > 0
  const g = layout(n, feed, isList), H = feed ? 1350 : 1920
  const capH = isList ? 70 : n === 10 ? (feed ? 44 : 64) : feed ? 70 : 90
  const vegs = feed
    ? VEG(0, 170, 'left:-50px;top:-30px;transform:rotate(-20deg)') + VEG(1, 150, 'right:-34px;top:-20px;transform:rotate(30deg)') + VEG(2, 190, 'left:-60px;bottom:-40px;transform:rotate(30deg)') + VEG(3, 160, 'right:-40px;bottom:-30px;transform:rotate(-16deg)')
    : VEG(0, 230, 'left:-60px;top:-40px;transform:rotate(-20deg)') + VEG(1, 190, 'right:-40px;top:-10px;transform:rotate(30deg)') + VEG(4, 190, 'left:-60px;top:640px;transform:rotate(14deg)') + VEG(3, 200, 'right:-60px;top:900px;transform:rotate(-18deg)') + VEG(2, 240, 'left:-70px;bottom:-60px;transform:rotate(30deg)') + VEG(0, 190, 'right:-40px;bottom:-30px;transform:rotate(16deg)')
  return `
  ${leafField(feed ? 26 : 38, 1080, H, 2)}
  <div class="ring" style="width:${feed ? 900 : 1300}px;height:${feed ? 900 : 1300}px;left:${feed ? 90 : -110}px;top:${feed ? 260 : 430}px"></div>
  ${vegs}
  <div class="p-head">
    <div class="logo"><img src="${IMG}marca/logo-320.webp" alt=""></div>
    <div><div class="kick">${T()[0]}<span>${T()[1]}</span></div><span class="date">${dateOr()}</span></div>
  </div>
  <div class="p-body">
    <div class="plates" style="grid-template-columns:${g.cols};grid-template-rows:${g.rows};--cap-h:${capH}px">
      ${photos.map((d, i) => `<div class="plate" style="${spanStyle(g.span[i])}">
        <div class="dish"><div class="rim">${pic(d)}</div>${i === 0 ? badge('on-plate') : ''}${ptag(d)}</div>
        <div class="name">${esc(d.name)}</div></div>`).join('')}
    </div>
    ${listBox(list, feed ? '1fr 1fr' : '1fr')}
  </div>
  <div class="p-foot">
    <div class="cta">${CHAT}Pedí por mensaje privado</div>
    <div class="frase">¡Elegí saludable, elegí sentirte bien!</div>
  </div>`
}

/* ---------------- C ---------------- */
function designC() {
  const { photos, list } = content(), feed = state.format === 'feed', [hero, ...rest] = photos, isList = list.length > 0
  const many = !isList && photos.length === 10
  const heroH = isList ? (feed ? 620 : 540) : many ? 700 : 860
  const body = many
    ? `<div class="rows">${rest.map((d) => `<div class="r"><div class="thumb">${pic(d)}</div><b>${esc(d.name)}</b>${ptag(d)}</div>`).join('')}</div>`
    : `<div class="cards">${rest.map((d, i) => `<div class="cd"><div class="pic">${pic(d)}</div><span class="num">0${i + 2}</span>
        <div class="cap"><span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></span>${ptag(d)}</div></div>`).join('')}</div>`
  return `
  <div class="layer dots"></div>
  <div class="hero">${pic(hero)}<div class="shade"></div>
    <div class="topbar"><div class="logo"><img src="${IMG}marca/logo-320.webp" alt=""></div>
      <div><span class="script">${T()[0]}</span><h2 class="h">${T()[1]}</h2><div class="date">${dateOr()}</div></div></div>
    <div class="hero-cap"><b>${esc(hero.name)}</b><div class="row">${ptag(hero)}<span class="desc">${esc(hero.desc)}</span></div></div>
  </div>
  ${badge('stk')}
  ${MARQ(`Fresco ${SEP} casero ${SEP} saludable ${SEP} hecho en casa ${SEP}`)}
  ${feed ? '' : VEG(1, 150, 'right:-30px;bottom:240px;transform:rotate(28deg);z-index:4')}
  <div class="p-body side">${body}${listBox(list, '1fr')}</div>
  <div class="p-foot"><div><span class="script">¡Elegí saludable!</span><span class="web">${WEB}</span></div>
    <div class="cta">${CHAT}Pedí por mensaje</div></div>`.replace('<div class="badge stk">', `<div class="badge stk" style="--hero-h:${heroH}px">`).replace('<div class="marquee ', `<div style="--hero-h:${heroH}px" class="marquee `)
}

const RENDER = { a: designA, b: designB, c: designC }

/* =========================================================
   TOP 3 · diseños propios
   ========================================================= */
const STARBURST = (() => { const pts = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 40 : 50; pts.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`) } return `polygon(${pts.join(',')})` })()
const burst = (d, cls = '') => state.prices ? `<div class="burst ${cls}" style="clip-path:${STARBURST}"><span>${d.priceText || money(d.price)}</span></div>` : ''
const FORK = `<svg viewBox="0 0 40 300" aria-hidden="true"><path d="M6 6v70c0 14 6 22 14 24v194h6V100c8-2 14-10 14-24V6h-5v66h-5V6h-5v66h-5V6h-5v66h-5V6Z" fill="currentColor"/></svg>`
const KNIFE = `<svg viewBox="0 0 40 300" aria-hidden="true"><path d="M16 6c14 8 20 50 20 110 0 8-4 12-10 12v166h-8V6Z" fill="currentColor"/></svg>`

function designA3() {
  const feed = state.format === 'feed', [a, b, c] = DISHES.slice(0, 3)
  const pol = (d, i, cls) => `<div class="pol ${cls}">${i === 0 ? badge('on-pol') : ''}<div class="pic">${pic(d)}</div>
    <div class="pcap"><span class="n">${i + 1}</span><span><b>${esc(d.name)}</b><small class="script">${esc(d.desc)}</small></span></div>${burst(d)}</div>`
  return `
  <div class="layer huerta-bg"></div>
  <div class="rays"></div><div class="sun"></div>
  <div class="blob"></div>
  <div class="pedi"><span class="script">¡Pedí ya!</span><b>por mensaje privado</b></div>
  <div class="p-head">
    <div class="logo"><img src="${IMG}marca/logo-320.webp" alt=""></div>
    <div class="ttl"><span class="script">${T()[0]}</span><h2 class="h" style="font-size:calc(${fitSize(T()[1], 124, 8)}px * var(--k))">${T()[1]}</h2><span class="ribbon">${dateOr()}</span></div>
  </div>
  <div class="p-body stage">
    ${pol(a, 0, 'p1')}${pol(b, 1, 'p2')}${pol(c, 2, 'p3')}
    ${feed ? VEG(0, 130, 'left:470px;bottom:-30px;transform:rotate(-14deg)') + VEG(4, 110, 'right:20px;top:-60px;transform:rotate(18deg)')
           : VEG(0, 170, 'left:-30px;top:560px;transform:rotate(-16deg)') + VEG(1, 150, 'right:-26px;top:120px;transform:rotate(26deg)') + VEG(4, 150, 'left:440px;bottom:-40px;transform:rotate(10deg)') + VEG(3, 140, 'right:30px;bottom:-60px;transform:rotate(-20deg)')}
  </div>
  <div class="p-foot">
    <div class="more"><h3 class="h">+100 opciones</h3><span class="script">para todos los gustos y necesidades</span><span class="web">${WEB}</span></div>
    <div class="cta">${CHAT}<span>Pedí por<br>mensaje privado</span></div>
  </div>
  ${MARQ(`Fresco ${SEP} casero ${SEP} saludable ${SEP} ¡Elegí saludable, elegí sentirte bien! ${SEP}`)}`
}

function designB3() {
  const feed = state.format === 'feed', [a, b, c] = DISHES.slice(0, 3)
  const R = feed ? 370 : 410, cx = feed ? 330 : 540, cy = feed ? 380 : 470, vw = feed ? 110 : 140
  const ring = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4].map((v, i) => {
    const ang = -90 + i * 36 + 18, x = cx + R * Math.cos(ang * Math.PI / 180), y = cy + R * Math.sin(ang * Math.PI / 180)
    return VEG(v, vw, `left:${x - vw / 2}px;top:${y - vw * .6}px;transform:rotate(${ang + 90}deg);z-index:1`)
  }).join('')
  return `
  <div class="layer cloth"></div>
  <div class="p-head">
    <div class="logo"><img src="${IMG}marca/logo-320.webp" alt=""></div>
    <div><div class="kick">${T()[0]}<span>${T()[1]}</span></div><span class="date">${dateOr()}</span></div>
  </div>
  <div class="p-body table">
    ${ring}
    <div class="cutlery fork">${FORK}</div><div class="cutlery knife">${KNIFE}</div>
    <div class="big-plate"><div class="rim">${pic(a)}</div>${badge('on-big')}${ptag(a)}<div class="name">${esc(a.name)}</div></div>
    <div class="sm-plate s2"><div class="rim">${pic(b)}</div>${ptag(b)}<div class="name">${esc(b.name)}</div></div>
    <div class="sm-plate s3"><div class="rim">${pic(c)}</div>${ptag(c)}<div class="name">${esc(c.name)}</div></div>
  </div>
  <div class="p-foot">
    <div class="cta">${CHAT}Pedí por mensaje privado</div>
    <div class="frase">¡Elegí saludable, elegí sentirte bien!</div>
  </div>`
}

function designC3() {
  const feed = state.format === 'feed', [a, b, c] = DISHES.slice(0, 3)
  const inset = (d, n) => `<div class="inset"><div class="ring">${pic(d)}</div><span class="num">${n}</span>
    <div class="icap"><b>${esc(d.name)}</b>${ptag(d)}</div></div>`
  return `
  <div class="cover">${pic(a)}<div class="shade"></div></div>
  <div class="mast">
    <div class="mast-row"><div class="mast-logo"><img src="${IMG}marca/logo-320.webp" alt=""></div><h2 class="masthead">Top 3</h2></div>
    <div class="issue"><span>${T()[0]} ${T()[1]}</span><span>${state.showDate ? 'Edición ' + today() : 'Fresco · casero · saludable'}</span></div>
  </div>
  <div class="lines">
    <span class="script">Hecho en casa</span>
    <b>Fresco</b><b>Casero</b><b>Saludable</b>
  </div>
  <div class="insets">${inset(b, 2)}${inset(c, 3)}</div>
  ${badge('on-cover')}
  <div class="lead-dish"><span class="num1">1</span><div><b>${esc(a.name)}</b><div class="row">${ptag(a)}<span class="desc">${esc(a.desc)}</span></div></div></div>
  <div class="cbar"><span class="script">¡Elegí saludable!</span><span class="web">${WEB}</span><span class="cta">${CHAT}Pedí por mensaje</span></div>
  ${VEG(1, feed ? 120 : 150, feed ? 'right:-20px;top:300px;transform:rotate(30deg);z-index:4' : 'right:-30px;top:420px;transform:rotate(30deg);z-index:4')}`
}
const RENDER3 = { a: designA3, b: designB3, c: designC3 }


let WEB = ''

/* ===================== API pública ===================== */
const PX = (cls) => cls.split(/\s+/).filter(Boolean).map((c) => (c.startsWith('${') ? c : 'px-' + c)).join(' ')
/** Agrega el prefijo px- a todas las clases del HTML generado */
const prefixClasses = (html) => html.replace(/class="([^"]*)"/g, (_, c) => `class="${PX(c)}"`)

/**
 * Devuelve { html, className, width, height } de la pieza lista para mostrar o exportar.
 * opts: design 'a'|'b'|'c', theme 'huerta'|'ciruela'|'noche', format 'story'|'feed',
 *       mode '3'|'5'|'10'|'list', prices, title, badge, showDate, dateText, web,
 *       dishes [{ name, desc, price, priceText, photo }], list [{ name, desc, price, priceText }]
 */
export function renderPoster(opts) {
  state = { format: opts.format, mode: opts.mode, prices: opts.prices, title: opts.title, badge: opts.badge, showDate: opts.showDate }
  DISHES = opts.dishes
  LIST = opts.list || []
  DATE_TEXT = opts.dateText
  WEB = opts.web
  const feed = opts.format === 'feed'
  const n = opts.mode === 'list' ? 'list' : 'n' + opts.mode
  const top3 = opts.mode === '3'
  const html = top3 ? RENDER3[opts.design]() : RENDER[opts.design]()
  const cls = `poster d-${opts.design} t-${opts.theme} ${feed ? 'feed' : 'story'} ${n} ${top3 ? 'top3 ' + opts.design + '3' : ''}`
  return { html: prefixClasses(html), className: PX(cls), width: 1080, height: feed ? 1350 : 1920 }
}

export const TITLE_OPTIONS = Object.keys(TITLES).map((id) => ({ id, label: TITLES[id].join(' ') }))
export const BADGE_OPTIONS = Object.keys(BADGES).map((id) => ({ id, label: BADGES[id] ? BADGES[id].filter(Boolean).join(' ') : 'Sin destacar' }))
