const $ = selector => document.querySelector(selector)
const main = $('main')
const modal = $('dialog')
const money = n => (n<0?'−':'')+'$ '+Math.abs(n).toLocaleString('es-AR')
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clean = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
const icon = (name,size=19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
function photo(p) {
  const image=productImage(p.photo)
  const white=p.photo===1 && p.color==='Blanco'
  return image ? `<img src="${image}" class="${white?'whiteTee':''}" alt="">` : `<span class="placeholder">${icon('Shirt',38)}</span>`
}
const closeButton = '<button type="button" class="icon" data-action="close" aria-label="Cerrar">'+icon('X')+'</button>'
const sections = {
  vender:['Punto de venta','Store',renderSale],
  inventario:['Inventario','Package',renderStock],
  ventas:['Ventas','ReceiptText',renderHistory],
  caja:['Caja','Wallet',renderCash],
  deudas:['Deudas','BookUser',renderDebts],
  analisis:['Análisis','ChartNoAxesCombined',renderStats]
}
let page, timer, modalSubmit
function notify(message) {
  clearTimeout(timer)
  $('#notice').textContent = message
  timer = setTimeout(()=>$('#notice').textContent='',3200)
}
function popup(title,content,submit) {
  if (modal.open) modal.close()
  modalSubmit = submit
  modal.oninput = null
  modal.innerHTML = `<form><div class="row"><h2 id="title">${title}</h2>${closeButton}</div>
    ${content}<div class="error" role="alert"></div></form>`
  modal.showModal()
  modal.scrollTop=0
}
function confirmAction(title,copy,label,action) {
  popup(title,`<p>${copy}</p><button class="primary">${label}</button>`,action)
}
function render() {
  chartObserver?.disconnect()
  page = Object.hasOwn(sections,location.hash.slice(1)) ? location.hash.slice(1) : 'vender'
  document.title = 'Luma · '+sections[page][0]+' | Mi Negocio Web'
  $('nav').innerHTML = Object.entries(sections).map(([id,[label,symbol]]) =>
    `<a href="#${id}" ${id===page?'aria-current="page"':''}>${icon(symbol)}${id==='vender'?'<span class="desktopName">Punto de venta</span><span class="shortName">Vender</span>':label}</a>`).join('')
  const shop=location.protocol==='file:' && location.pathname.includes('/luma-pos/')?'../ropa-luma-demo/dist/index.html':'../index.html'
  $('#account').innerHTML = `<a href="${shop}#coleccion" target="_blank" rel="noopener" class="shopLink" aria-label="Ver tienda Luma en otra pestaña">${icon('Store',18)}<span>Ver tienda ↗</span></a>
    <button data-action="${isOpen()?'count':'open'}" title="${isOpen()?'Cerrar':'Abrir'} caja de hoy" class="status ${isOpen()?'':'closed'}">Caja ${isOpen()?'abierta':'cerrada'} ${icon('ChevronDown',14)}</button>
    <button class="profile" data-action="profile" aria-label="Luma, opciones de la demo">LM</button>`
  main.className = page
  sections[page][2]()
  $('#mobile').hidden = page!=='vender'
}
function openInfo() {
  popup('Luma Indumentaria',`<p>Demo de Mi Negocio Web con datos ficticios. En GitHub Pages la tienda se actualiza al editar inventario o registrar ventas en este navegador. Abrí una sola caja a la vez.</p>
    <p>Los cobros son simulados. Los comprobantes no tienen validez fiscal.</p>
    <button type="button" class="secondary" data-action="reset">${icon('RotateCcw')} Restablecer demo</button>`)
}
const actions = {
  close:()=>modal.close(),
  profile:openInfo,
  reset:()=>confirmAction('¿Restablecer demo?', 'Se reemplazarán tus ventas, prendas, deudas y movimientos de caja por los ejemplos iniciales.', 'Restablecer demo',()=>{
    persist(sample())
    resetCart()
    day = today()
    category = 'Todos'
    query = stockQuery = ''
    lowOnly = false
    showArchived = false
    resetReports()
    render()
    notify('Demo restablecida')
  }),
  ...saleActions,...reportActions,...creditActions,...statsActions
}
function reportError(error) {
  const message = error.name==='Error' ? error.message : 'No se pudo guardar el cambio en el navegador.'
  if (modal.open) $('.error').textContent=message
  else notify(message)
}
document.addEventListener('click', event=>{
  const button = event.target.closest('[data-action]')
  if (button && !button.disabled) {
    try { actions[button.dataset.action](button.dataset.id,button) }
    catch (error) { reportError(error) }
  }
})
modal.addEventListener('submit',event=>{
  event.preventDefault()
  try {
    const submit = modalSubmit
    if (!submit) return
    submit(Object.fromEntries(new FormData(event.target)))
    if (submit===modalSubmit) modal.close()
  } catch(error) { reportError(error) }
})
modal.addEventListener('click',e=>{
  if (e.target===modal) {
    const r = modal.getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) modal.close()
  }
})
window.addEventListener('hashchange',()=>{
  modal.close()
  day=today()
  render()
  window.scrollTo(0,0)
})
let currentDay=today()
setInterval(()=>{
  if (today()!==currentDay) {
    currentDay=day=today()
    modal.close()
    render()
    notify('Comenzó un nuevo día. Abrí la caja para vender.')
  }
},30000)
document.body.insertAdjacentHTML('beforeend','<button id="mobile" data-action="cart"></button>')
render()
