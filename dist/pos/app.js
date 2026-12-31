const $ = selector => document.querySelector(selector)
const integrated=Boolean($('#storefront'))
const main = $('#register main') || $('main')
const modal = $('#register dialog') || $('dialog')
const money = n => (n<0?'−':'')+'$ '+Math.abs(n).toLocaleString('es-AR')
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clean = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
const icon = (name,size=19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
function photo(p) {
  const image=productImage(p.photo,integrated?'pos/':'')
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
const sectionHash = id=>integrated && id==='vender'?'pos':id
let lastShopPosition = 0
function changeView(atRegister) {
  const view=atRegister?'business':'shop'
  if(document.body.dataset.mode!==view) {
    if(document.body.dataset.mode==='shop') lastShopPosition=window.scrollY
    for (const link of document.querySelectorAll('[data-theme]')) {
      link.media=link.dataset.theme===view?'all':'not all'
    }
    document.body.dataset.mode=view
    for(const selector of ['#account','#registerNav','#register']) $(selector).hidden=!atRegister
    for(const selector of ['#shopActions','#storefront']) $(selector).hidden=atRegister
    for(const link of document.querySelectorAll('.luma-switch a')) {
      if (link.hash===(atRegister?'#pos':'#tienda')) link.setAttribute('aria-current','page')
      else link.removeAttribute('aria-current')
    }
  }
  $('[name="theme-color"]').content=atRegister?'#6944ec':'#f7f5f0'
}
function render() {
  chartObserver?.disconnect()
  const route=location.hash.slice(1)
  page=Object.hasOwn(sections,route)?route:'vender'
  if (integrated) {
    const atRegister=route==='pos' || Object.hasOwn(sections,route)
    changeView(atRegister)
    if (!atRegister) {
      document.title="Luma · Ropa para todos los días (demo)"
      $('#mobile').hidden=true
      shopView.refresh()
      return
    }
    shopView.close()
  }
  document.title = 'Luma · '+sections[page][0]+' | Mi Negocio Web'
  const navigation=$('#registerNav') || $('nav')
  navigation.innerHTML = Object.entries(sections).map(([id,[label,symbol]]) =>
    `<a href="#${sectionHash(id)}" ${id===page?'aria-current="page"':''}>${icon(symbol)}${id==='vender'?'<span class="desktopName">Punto de venta</span><span class="shortName">Vender</span>':label}</a>`).join('')
  $('#account').innerHTML = `<button data-action="${isOpen()?'count':'open'}" title="${isOpen()?'Cerrar':'Abrir'} caja de hoy" class="status ${isOpen()?'':'closed'}">Caja ${isOpen()?'abierta':'cerrada'} ${icon('ChevronDown',14)}</button>
    <button class="profile" data-action="profile" aria-label="Luma, opciones de la demo">LM</button>`
  main.className = page
  sections[page][2]()
  $('#mobile').hidden = page!=='vender'
}
function openInfo() {
  popup('Luma Indumentaria',`<p>Demo de Mi Negocio Web con datos ficticios. En GitHub Pages la tienda se actualiza al editar inventario o registrar ventas en este navegador. Usá los botones Tienda web y Panel POS de la cabecera para cambiar de vista. Abrí una sola caja a la vez.</p>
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
function navigate() {
  modal.close()
  day=today()
  render()
  const target=document.getElementById(location.hash.slice(1))
  if (integrated && $('#register').hidden && target && $('#storefront').contains(target)) target.scrollIntoView({behavior:'instant'})
  else window.scrollTo({top:integrated && $('#register').hidden?lastShopPosition:0,behavior:'instant'})
}
window.addEventListener('hashchange',navigate)
window.addEventListener('storage',event=>{
  if (event.key!==key && event.key!==null) return
  if (modal.open || cart.length) return notify('Hubo cambios en otra pestaña. Recargá para verlos.')
  restore()
  render()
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
navigate()
