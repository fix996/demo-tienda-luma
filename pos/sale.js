let cart = [], discount = 0, category = 'Todos', query = '', layout = 'grid'
const reserved = (p,v) => cart.find(i=>i.id===p.id && same(i,v))?.qty || 0
const available = (p,v) => v.stock - reserved(p,v)
const left = p => sum(p.variants,v=>available(p,v))
const sku = p => 'LU-'+String(p.id).padStart(3,'0')
const matches = (p,q) => clean([sku(p),p.name,p.category,...p.variants.map(v=>v.color+' '+v.size)].join(' ')).includes(clean(q))
function resetCart() {
  cart = []
  discount = 0
}
function searchField(placeholder,value) {
  return `<div class="search">${icon('Search',21)}
    <input type="search" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(value)}">
    <button class="icon" data-action="scan" aria-label="Ingresar código de producto" title="Ingresar código de producto">${icon('ScanBarcode',23)}</button>
  </div>`
}
function renderSale() {
  const categories = ['Todos', ...new Set(visibleProducts().map(p=>p.category))]
  main.innerHTML = `<section class="catalog">
    <div class="row"><h1>Productos</h1>
      <div class="switch">${['grid','list'].map((type,i)=>`
        <button data-action="layout" data-id="${type}" aria-label="Ver en ${i?'lista':'cuadrícula'}" aria-pressed="${layout===type}">${icon(i?'List':'LayoutGrid')}</button>`).join('')}
      </div>
    </div>
    ${searchField('Buscar por nombre o código...',query)}
    <div class="chips" aria-label="Categorías">${categories.map(c=>`<button data-action="filter" data-id="${esc(c)}" aria-pressed="${c===category}">${esc(c)}</button>`).join('')}</div>
    <div id="products"></div></section>
    <aside aria-label="Venta actual" class="panel"></aside>`
  $('.search input').oninput = event=>{
    query=event.target.value
    drawProducts()
  }
  $('.search input').onkeydown = event=>{
    if (event.key==='Enter' && $All('.product').length===1) $('.product').click()
  }
  drawProducts()
  drawCart()
}
function drawProducts() {
  const rows = visibleProducts().filter(p=>(category==='Todos'||p.category===category) && matches(p,query))
  $('#products').className = layout
  $('#products').innerHTML = rows.map(p=>`
    <button data-action="choose" data-id="${p.id}" class="product" ${left(p)?'':'disabled'}>
      ${photo(p)}
      <span class="caption"><span><strong>${esc(p.name)}</strong><b>${money(offerPrice(p))}</b></span>
        ${left(p)?icon('Plus',17):'<small>Agotado</small>'}
      </span>
    </button>`).join('') || `<div class="empty">No encontramos productos.<button data-action="clearFilters">Ver todos</button></div>`
}
const $All = selector => [...document.querySelectorAll(selector)]
function choose(id) {
  const p = findProduct(+id)
  const colors = [...new Set(p.variants.map(v=>v.color))]
  const first = p.variants.find(v=>available(p,v)>0)
  if (!first) return notify('Sin stock disponible')
  let selected = first
  let color = first.color
  let qty = 1
  popup('Agregar producto',`<div class="item">${photo(p)}<div><h3>${esc(p.name)}</h3>${money(offerPrice(p))} · ${sku(p)}</div></div>
    <section id="variants"></section><div id="quantity"></div>
    <button class="primary" id="add"></button>`,()=>{
      if (qty>available(p,selected)) throw Error('Stock insuficiente')
      const existing = cart.find(i=>i.id===p.id && same(i,selected))
      if (existing) existing.qty+=qty
      else cart.push(line(p,selected,qty))
      drawProducts()
      drawCart()
      notify('Producto agregado')
    })
  function options() {
    const preview = $('dialog .item img')
    if (preview) preview.classList.toggle('whiteTee',p.id===1 && color==='Blanco')
    $('#variants').innerHTML = `<h4>Color</h4><div class="choices">${colors.map(c=>`
      <button type="button" aria-pressed="${color===c}" data-color="${esc(c)}" ${p.variants.some(v=>v.color===c&&available(p,v))?'':'disabled'}>${esc(c)}</button>`).join('')}</div>
      <h4>Talle</h4><div class="choices">${p.variants.map((v,i)=>v.color!==color?'':`
      <button type="button" aria-pressed="${v===selected}" data-size="${i}" ${available(p,v)?'':'disabled'}>${esc(v.size)}</button>`).join('')}</div>`
    quantity()
  }
  function quantity() {
    const limit = available(p,selected)
    $('#quantity').innerHTML=`<div class="row">${stepper(qty,limit)}<small>${limit===1?'Última unidad':limit+' disponibles'}</small></div>
      <div aria-live="polite">${stockNotice(p,selected,limit-qty)}</div>`
    $('#add').textContent='Agregar · '+money(qty*offerPrice(p))
  }
  $('#variants').onclick = event=>{
    const option = event.target.closest('button')
    if (!option) return
    const {size,color:choice} = option.dataset
    if (choice) {
      color=choice
      selected=p.variants.find(v=>v.color===color && available(p,v))
    } else selected=p.variants[+size]
    qty=1
    options()
    $('#variants button[aria-pressed=true]'+(choice?'[data-color]':'[data-size]')).focus()
  }
  $('#quantity').onclick = event=>{
    const direction = event.target.closest('button')?.dataset.step
    if (direction) {
      qty+=Number(direction)
      quantity()
      $('#quantity button[data-step="'+direction+'"]').focus()
    }
  }
  options()
}
function stepper(qty,max,index) {
  return `<div class="stepper">${[-1,1].map((direction,i)=>`
    ${i?'<b>'+qty+'</b>':''}<button type="button" data-step="${direction}" ${index===undefined?'':`data-action="change" data-id="${index}"`}
    aria-label="${i?'Aumentar':'Disminuir'} cantidad" ${(i?qty>=max:qty<=1)?'disabled':''}>${icon(i?'Plus':'Minus',15)}</button>`).join('')}</div>`
}
function cartStock(item,i) {
  const p=findProduct(item.id)
  const v=p.variants.find(v=>same(v,item))
  const remaining=available(p,v)
  return stepper(item.qty,v.stock,i)+(remaining<=1?
    `<small class="stockFlag ${remaining?'low':'partial'}">${remaining?'Queda 1 tras vender':'Se agota al vender'}</small>`:'')
}
function drawCart() {
  const count = units(cart)
  const content = `<div class="cartTop row"><h2>${icon('ShoppingBag',22)}Venta actual <span class="badge">${count}</span></h2>
    <button class="icon" type="button" data-action="clear" aria-label="Vaciar venta" ${count?'':'disabled'}>${icon('Trash2')}</button></div>
    <div class="lines">${count ? cart.map((item,i)=>`<div class="item">
      ${photo(item)}<div><b>${esc(item.name)}</b><small>${esc(item.color)} · ${esc(item.size)}</small>
      ${cartStock(item,i)}</div>
      <div><button class="icon" aria-label="Quitar ${esc(item.name)}" type="button" data-action="remove" data-id="${i}">${icon('X',16)}</button>
      <b>${money(item.price*item.qty)}</b></div></div>`).join(''):`
      <div class="cartEmpty"><img src="${integrated?'pos/':''}assets/bolsa.svg" width="140" height="116" alt="">
        <h3>Tu venta está vacía</h3><p>Seleccioná productos para empezar</p></div>`}</div>
    <div class="summary">
      <div class="row">Subtotal <b>${money(subtotal(cart))}</b></div>
      <div class="row"><button type="button" data-action="discount" ${count?'':'disabled'}>${icon('Tag',16)} ${discount?'Descuento ('+discount+'%)':'Agregar descuento'}</button>
      <b>${discount?'−':''}${money(subtotal(cart)-total(cart,discount))}</b></div>
      <div class="row grand">Total <strong>${money(total(cart,discount))}</strong></div>
      <button type="button" class="primary" data-action="${isOpen()?'checkout':'open'}" ${count||!isOpen()?'':'disabled'}>${icon('CreditCard',21)} ${isOpen()?'Cobrar':'Abrir caja'}</button>
    </div>`
  $('aside').innerHTML=content
  if ($('#cartDialog')) $('#cartDialog').innerHTML=content
  $('#mobile').innerHTML=icon('ShoppingBag')+' Ver venta ('+count+') <b>'+money(total(cart,discount))+'</b>'
}
const saleActions = {
  layout:type=>{
    layout=type
    $All('.switch button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===type))
    drawProducts()
  },
  filter:(name,b)=>{
    category=name
    $All('.chips button').forEach(btn=>btn.setAttribute('aria-pressed',b===btn))
    drawProducts()
  },
  clearFilters:()=>{category='Todos'; query=''; renderSale()},
  choose,
  scan:()=>{
    popup('Buscar por código',`<label>Código de producto<input name="code" placeholder="LU-001" maxlength="20" required autofocus></label>
      <p>Ingresá el código de inventario a mano o con un lector que funcione como teclado.</p>
      <button class="primary">Buscar</button>`,({code})=>{
        const product=visibleProducts().find(p=>clean(sku(p))===clean(code))
        if (!product) throw Error('Código inexistente.')
        if (page==='inventario') return editProduct(product.id)
        if (!left(product)) throw Error('Producto sin stock.')
        choose(product.id)
      })
  },
  change:(i,button)=>{
    cart[i].qty+=Number(button.dataset.step)
    drawProducts()
    drawCart()
  },
  remove:i=>{
    cart.splice(+i,1)
    if (!cart.length) discount=0
    drawProducts()
    drawCart()
  },
  clear:()=>confirmAction('¿Vaciar venta?','Se quitarán todas las prendas de esta venta.','Vaciar venta',()=>{
    resetCart()
    drawProducts()
    drawCart()
  }),
  cart:()=>{
    popup('Detalle', '<div id="cartDialog"></div>')
    drawCart()
  },
  discount:()=>popup('Descuento',`<label>Porcentaje sobre el subtotal<input type="number" name="percent" min="0" max="99" required value="${discount}" autofocus></label>
    <p>Ingresá 0 para quitar el descuento.</p><button class="primary">Aplicar descuento</button>`,({percent})=>{
      discount=Number(percent)
      drawCart()
      if (matchMedia('(max-width: 800px)').matches) saleActions.cart()
    }),
  checkout
}
