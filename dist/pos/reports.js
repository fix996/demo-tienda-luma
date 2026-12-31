let day = today(), lowOnly = false, stockQuery = '', showArchived = false
const shortDate = date=>date.split('-').reverse().join('/')
const dateField = () => `<input type="date" aria-label="Fecha" min="2000-01-01" max="${today()}" value="${day}">`
const heading = (title,action) => `<div class="row heading"><h1>${title}</h1>${action}</div>`
const summary = entries => `<div class="metrics">${entries.map(([label,value])=>`
  <div class="panel"><small>${label}</small><h2>${value}</h2></div>`).join('')}</div>`
const amounts = entries => entries.map(([key,value])=>`<div class="row amount"><span>${esc(key)}</span><b>${money(value)}</b></div>`).join('')
const breakdown = sales => amounts(methods.map(method=>[method,paid(sales,method)]))
const nothing = '<p>Sin movimientos para esta fecha.</p>'
const amountInput = (name,value='',min=0,max=maxMoney)=>`<input name="${name}" type="number" min="${min}" max="${max}" required value="${value}">`
function bindDate() {
  $('input[type=date]').onchange = e=>{
    if (e.target.value && e.target.validity.valid) {
      day=e.target.value
      render()
    }
  }
}

function stockState(p) {
  const empty=p.variants.filter(v=>v.stock===0)
  const low=p.variants.filter(v=>v.stock>0 && v.stock<=2)
  const status=empty.length===p.variants.length?'out':empty.length?'partial':low.length?'low':'ok'
  return {empty,low,status}
}
function stockLabels({empty,low,status}) {
  if (status==='out') return '<span class="stockFlag out">Sin stock en todos los talles</span>'
  if (status==='ok') return '<span class="stockOk">En stock</span>'
  const byColor=new Map()
  for (const v of empty) {
    if (!byColor.has(v.color)) byColor.set(v.color,[])
    byColor.get(v.color).push(v.size)
  }
  const missing=[...byColor].map(([color,sizes])=>
    `<span class="stockFlag partial">Sin stock: ${sizes.map(esc).join(', ')} · ${esc(color)}</span>`).join('')
  return missing+low.map(v=>`<span class="stockFlag low">${v.stock===1?'Última unidad':'Quedan 2'}: ${esc(v.size)} · ${esc(v.color)}</span>`).join('')
}
function renderStock() {
  const active=visibleProducts()
  const states=active.map(stockState)
  const removed=db.products.length-active.length
  main.innerHTML = heading('Inventario',`<div class="tools">
    ${removed?`<button class="secondary" data-action="archived" aria-pressed="${showArchived}">${showArchived?'Ver activos':'Eliminados ('+removed+')'}</button>`:''}
    <button class="primary" data-action="newProduct">${icon('Plus')} Nuevo producto</button></div>`)+
    summary([['Productos',active.length],['Unidades en stock',sum(active,stock)],
      ['Productos agotados',states.filter(s=>s.status==='out').length],
      ['Variantes sin stock',sum(states,s=>s.empty.length)],['Variantes con 1 o 2',sum(states,s=>s.low.length)]])+
    `<section class="panel report"><div class="tools">${searchField('Buscar por prenda, código, talle o color',stockQuery)}
      ${showArchived?'<b>Eliminados</b>':`<button class="secondary" data-action="low" aria-pressed="${lowOnly}">${icon('CircleAlert')} Alertas de stock</button>`}</div>
    <div id="rows"></div></section>`
  $('.search input').oninput = event=>{
    stockQuery=event.target.value
    stockRows()
  }
  stockRows()
}
function stockRows() {
  const rows=db.products.filter(p=>!!p.archived===showArchived && matches(p,stockQuery)).map(p=>({p,state:stockState(p)}))
  const priority={out:0,partial:1,low:2}
  const filtered=lowOnly ? rows.filter(r=>r.state.status!=='ok').sort((a,b)=>priority[a.state.status]-priority[b.state.status]) : rows
  $('#rows').innerHTML = filtered.map(({p,state})=>{
    return `<button class="record" data-action="${showArchived?'recover':'edit'}" data-id="${p.id}">
      ${photo(p)}<span><b>${esc(p.name)}</b><small>${sku(p)} · ${esc(p.category)}</small></span>
      <span>Venta ${money(offerPrice(p))}${p.promotion?` · −${p.promotion}%`:""}<small>Costo ${money(p.cost)}</small></span>
      <span class="${offerPrice(p)<p.cost?'late':'green'}">${money(offerPrice(p)-p.cost)}<small>Ganancia por unidad</small></span>
      <span class="unitCount">${stock(p)} un.</span>
      <span class="stockLabels">${showArchived?'Restaurar producto':stockLabels(state)}</span>${icon(showArchived?'RotateCcw':'Pencil',17)}</button>`
  }).join('') || '<p>No hay prendas con esos filtros.</p>'
}
function retireProduct(p,archived) {
  if (cart.some(i=>i.id===p.id)) throw Error('Quitá esta prenda de la venta actual antes de eliminarla.')
  const title=archived?'¿Eliminar producto?':'¿Restaurar producto?'
  const copy=archived?'Saldrá de la tienda, el inventario activo y el punto de venta. Conservás las ventas anteriores y podés restaurarlo en Eliminados.':
    'Volverá a la tienda y al punto de venta con sus precios y existencias anteriores.'
  popup(title,`<div class="item">${photo(p)}<div><b>${esc(p.name)}</b><small>${sku(p)} · ${stock(p)} unidades</small></div></div>
    <p>${copy}</p>
    <div class="pair"><button type="button" class="secondary" data-action="close">Cancelar</button>
    <button class="primary ${archived?'removeProduct':''}">${archived?'Eliminar producto':'Restaurar'}</button></div>`,()=>{
      const products=db.products.map(row=>row===p?{...row,archived}:row)
      persist({...db,products})
      showArchived=lowOnly=false
      stockQuery=''
      categoryReset()
      render()
      notify(archived?'Producto eliminado':'Producto restaurado')
    })
}
function editProduct(id) {
  const p = findProduct(+id)
  const variants = p ? structuredClone(p.variants) : []
  const categories = [...new Set(db.products.map(p=>p.category))]
  popup(p?'Editar producto':'Nuevo producto',`
    <div class="photoField">
      <div id="photoPreview"></div>
      <div><b>Foto del producto</b><small>JPG, PNG o WebP · Hasta 10 MB</small>
        <div class="photoButtons"><button type="button" id="pickPhoto">Elegir foto</button>
          <button type="button" id="clearPhoto">Quitar foto</button></div>
        <input hidden type="file" id="photoInput" aria-label="Foto del producto" accept="image/jpeg,image/png,image/webp">
        <small id="photoFeedback" role="status"></small>
      </div>
    </div>
    <label>Nombre<input name="name" maxlength="48" required pattern=".*\\S.*" value="${esc(p?.name||'')}"></label>
    <label>Categoría<input name="category" list="categories" maxlength="24" required value="${esc(p?.category||'')}"></label>
    <datalist id="categories">${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</datalist>
    <div class="pair"><label>Precio de lista ($)${amountInput('price',p?.price,1)}</label><label>Costo unitario ($)${amountInput('cost',p?.cost)}</label></div>
    <div class="pair">
      <label>Oferta en tienda y POS<select name="promotion">${[0,15,20,30].map(n=>`<option value="${n}" ${p?.promotion===n?'selected':''}>${n?n+' %':'Sin oferta'}</option>`).join('')}</select></label>
      <label>Precio final<output id="promoPrice"></output></label>
    </div>
    <div class="profitPreview"><div class="row">Ganancia por unidad <strong id="unitProfit"></strong></div>
      <div id="split"></div>
      <small id="unitMargin"></small></div>
    <h4>Color, talle y stock</h4><div id="variantRows"></div>
    <button type="button" class="secondary" id="extra">${icon('Plus')} Agregar variante</button>
    <button class="primary">Guardar producto</button>
    ${p?`<button type="button" class="deleteProduct" id="deleteProduct">${icon('Trash2',16)} Eliminar producto</button>`:''}`,values=>{
      const {name,category,cost,price} = values
      if (!name.trim() || !category.trim() || clean(category)==='todos') throw Error('Ingresá un nombre y una categoría válida.')
      const updated = $All('#variantRows .variant').map(row=>{
        const [color,size,count] = [...row.querySelectorAll('input')].map(input=>input.value.trim())
        if (!color || !size) throw Error('Completá cada color y talle.')
        return {color,size,stock:+count}
      })
      if (updated.some((v,i)=>updated.slice(0,i).some(u=>clean(u.color)===clean(v.color)&&clean(u.size)===clean(v.size))))
        throw Error('Hay un color y talle repetidos.')
      if (p && cart.some(i=>i.id===p.id)) throw Error('Quitá esta prenda de la venta actual para editarla.')
      const product = {id:p?.id??db.products.length+1,photo:selectedPhoto(),name:name.trim(),category:category.trim(),cost:+cost,price:+price,promotion:+values.promotion,variants:updated}
      const products = p ? db.products.map(row=>row===p?product:row) : [product,...db.products]
      persist({...db,products})
      stockQuery=''
      showArchived=lowOnly=false
      categoryReset()
      render()
      notify('Producto guardado')
    })
  const selectedPhoto=setupPhoto(p)
  if (p) $('#deleteProduct').onclick=()=>{
    try { retireProduct(p,true) } catch(error) { reportError(error) }
  }
  function previewMargin() {
    const base = $('[name=price]').valueAsNumber
    const price = offerPrice({price:base,promotion:+$('[name=promotion]').value})
    $('#promoPrice').textContent=base>0?money(price):'—'
    const cost = $('[name=cost]').valueAsNumber
    const valid = price>0 && cost>=0
    $('#unitProfit').textContent=valid?money(price-cost):'—'
    $('#split').innerHTML=valid?marginBar(price,cost):''
    $('#unitProfit').className=price<cost?'late':'green'
    $('#unitMargin').textContent=valid?'Margen bruto del '+pct(100*(price-cost)/price)+' al precio final.':'Completá el precio y el costo.'
  }
  $('[name=promotion]').onchange = $('[name=price]').oninput = $('[name=cost]').oninput = previewMargin
  previewMargin()
  function append(v) {
    const row=document.createElement('div')
    row.className='variant'
    row.innerHTML = `<input aria-label="Color" placeholder="Color" maxlength="24" required value="${esc(v?.color||'')}" ${v?'readonly':''}>
      <input aria-label="Talle" placeholder="Talle" maxlength="12" required value="${esc(v?.size||'')}" ${v?'readonly':''}>
      <input type="number" aria-label="Unidades" min="0" max="${maxUnits}" value="${v?.stock??0}" required>
      ${v || !$('#variantRows').children.length?'':'<button type="button" class="icon" aria-label="Quitar variante">'+icon('X',16)+'</button>'}`
    if (row.querySelector('button')) row.querySelector('button').onclick=()=>row.remove()
    $('#variantRows').append(row)
  }
  if (p) variants.forEach(append)
  else append()
  $('#extra').onclick=()=>{
    append()
    $('.variant:last-child input').focus()
  }
}
function categoryReset() {
  category='Todos'
  query=''
}

function renderHistory() {
  const sales = salesOn(day)
  main.innerHTML = heading('Ventas',dateField())+
    summary([['Total vendido',money(sum(sales,s=>s.amount))],['Ventas',sales.length],['Prendas y accesorios',sum(sales,s=>units(s.items))]])+
    `<section class="panel report"><h2>Historial del día</h2>`+
    (db.sales.filter(s=>s.date===day).map(s=>`<button class="record" data-action="detail" data-id="${s.id}">
    ${icon('ReceiptText',22)}<span><b>Venta #${s.id}</b><small>${s.time} · ${s.method}</small></span>
    <span>${s.voided?'Anulada':units(s.items)+' un.'}</span>
    <b class="${s.voided?'voided':''}">${money(s.amount)}</b>${icon('ArrowRight',17)}</button>`).join('') || nothing)+'</section>'
  bindDate()
}
function stockNotice(product,variant,remaining,confirmed=false) {
  if (remaining>1) return ''
  const text=remaining?'Queda la última unidad':confirmed?'Se agotó':'Se agota con esta venta'
  return `<small class="stockFlag ${remaining?'low':'partial'}">${text} · ${esc(product.name)} · ${esc(variant.color)} · ${esc(variant.size)}</small>`
}
function receipt(sale,success=false,change=0) {
  popup(success?'Venta registrada':'Venta #'+sale.id,`
    <p>${sale.voided?'Anulada · ':''}${success?'#'+sale.id+' · ':''}${shortDate(sale.date)} · ${sale.time} · ${sale.method}${sale.installments>1?' · '+sale.installments+' cuotas':''}</p>
    ${sale.items.map(i=>`<div class="item">${photo(i)}<div>${i.qty} × ${esc(i.name)}<small>${esc(i.color)} · ${esc(i.size)}</small></div><b>${money(i.price*i.qty)}</b></div>`).join('')}
    ${success?sale.items.map(item=>{
      const p=findProduct(item.id)
      const v=p.variants.find(v=>same(v,item))
      return stockNotice(p,v,v.stock,true)
    }).join(''):''}
    ${sale.discount?amounts([['Descuento ('+sale.discount+'%)',sale.amount-subtotal(sale.items)]]):''}
    <div class="row grand">Total <strong>${money(sale.amount)}</strong></div>
    ${sale.credit && !sale.voided?`<button type="button" class="secondary" data-action="debt" data-id="${sale.id}">${esc(sale.credit.alias)} · Saldo ${money(outstanding(sale))} ${icon('ArrowRight',16)}</button>`:''}
    ${!success && !sale.voided?amounts([['Costo de las prendas',costOf(sale)],['Ganancia bruta',sale.amount-costOf(sale)]]):''}
    ${change?amounts([['Vuelto',change]]):''}<p>Comprobante de demo sin validez fiscal.</p>
    ${success?'<button type="button" class="primary" data-action="close">Nueva venta</button>':
      !sale.voided && sale.date===today() && isOpen()?`<button type="button" class="secondary" data-action="void" data-id="${sale.id}">Anular venta</button>`:''}`)
}
function renderCash() {
  const box = db.sessions[day]
  const {sales,receipts,cashSales,cashPayments,moves,target}=cashSummary(day)
  const live = day===today()
  const active = live && isOpen()
  const buttons = active?`<button data-action="move" class="secondary">Movimiento</button><button class="primary" data-action="count">Cerrar caja</button>`:
    live?'<button class="primary" data-action="open">Abrir caja</button>':''
  main.innerHTML = heading('Caja',dateField())+
    `<div class="panel report"><div class="row wrap"><h2>${!box?'Sin apertura':box.counted===null?'Caja abierta':'Caja cerrada'}</h2>
      <div class="tools">${buttons}</div></div>
      ${box?amounts([['Fondo inicial',box.opening],['Ventas en efectivo',cashSales],['Anticipos y abonos en efectivo',cashPayments],['Otros movimientos',moves]])+
        `<div class="row grand">Efectivo esperado <strong>${money(target)}</strong></div>`+
        (box.counted===null?'':amounts([['Efectivo contado',box.counted],['Diferencia',box.counted-target]])):nothing}</div>
      <div class="columns"><section class="panel report"><h2>Cobros del día</h2>${breakdown(receipts)}
      ${amounts([['Total cobrado',sum(receipts,p=>p.amount)],['Vendido a cuenta sin anticipo',sum(sales,initialBalance)]])}</section>
      <section class="panel report"><h2>Ingresos y retiros de caja</h2>
      ${box?.moves.length?amounts(box.moves.map(m=>[m.time+' · '+m.reason,m.amount])):nothing}</section></div>`
  bindDate()
}
function updateBox(box) {
  persist({...db,sessions:{...db.sessions,[today()]:box}})
  day=today()
  render()
}
function openBox() {
  const previous=session()
  const date=today()
  const field=previous?'<p>Se retomará la caja de hoy con sus ventas y movimientos.</p>':
    `<label>Efectivo inicial ($)${amountInput('opening',0)}</label>`
  popup('Abrir caja',field+'<div class="pair"><button type="button" class="secondary" data-action="close">Cancelar</button><button class="primary">Abrir caja</button></div>',({opening})=>{
    if (date!==today() || isOpen()) throw Error('Revisá la fecha y la caja.')
    updateBox(previous?{...previous,counted:null}:{opening:+opening,moves:[],counted:null})
  })
}
function move() {
  popup('Movimiento de efectivo',`<label>Tipo<select name="type"><option>Retiro</option><option>Ingreso</option></select></label>
    <label>Importe ($)${amountInput('amount','',1)}</label><label>Motivo<input name="reason" required maxlength="65"></label>
    <button class="primary">Guardar movimiento</button>`,({type,reason,amount})=>{
      if (!isOpen() || !reason.trim()) throw Error('Verificá la caja y el motivo.')
      if (type==='Retiro' && amount>expected(today())) throw Error('El retiro supera el efectivo esperado.')
      const movement={amount:type==='Retiro'?-amount:+amount,reason:reason.trim(),time:now()}
      updateBox({...session(),moves:[movement,...session().moves]})
    })
}
function closeBox() {
  if (!isOpen()) throw Error('La caja ya está cerrada.')
  const date=today()
  const {sales,saleReceipts,cash,moves,target} = cashSummary(date)
  const cashAbonos = cash-paid(saleReceipts,'Efectivo')
  const initial = session().opening
  popup('¿Cerrar la caja de hoy?',`<div class="alertBox">${icon('CircleAlert',22)}<p>Estás por cerrar la caja del ${shortDate(date)}. Para vender o registrar abonos después del cierre, tendrás que volver a abrirla.</p></div>
    <section class="closingBreakdown">
      <div class="row"><h3>Ventas de hoy</h3><b>${money(sum(sales,s=>s.amount))}</b></div>
      ${breakdown(saleReceipts)}
      ${sales.some(s=>s.credit)?amounts([['Fiado sin anticipo',sum(sales,initialBalance)]]):''}
    </section>
    <div class="cashSuggestion">
      <div class="row">Efectivo esperado <strong>${money(target)}</strong></div>
      <small>${money(cash)} cobrados en efectivo${cashAbonos?' (incluye '+money(cashAbonos)+' de abonos)':''}${initial?' + '+money(initial)+' de fondo inicial':''}${moves?(moves<0?' − ':' + ')+money(Math.abs(moves))+' de movimientos':''}.</small>
    </div>
    <label>Efectivo contado ($)<input name="counted" type="number" min="0" max="${maxMoney*maxUnits}" placeholder="Sugerido: ${money(target)}" required></label>
    ${target>=0?`<button type="button" id="useExpected">Usar ${money(target)} si coincide con el conteo</button>`:'<small class="late">Revisá los retiros y las anulaciones. El efectivo esperado es negativo.</small>'}
    <div class="row">Diferencia <strong id="difference">—</strong></div>
    <div class="pair"><button type="button" class="secondary" data-action="close">Cancelar</button>
    <button class="primary">Confirmar cierre</button></div>`,({counted})=>{
      if (!isOpen() || date!==today()) throw Error('Volvé a revisar la caja de hoy.')
      updateBox({...session(),counted:+counted})
      notify('Caja cerrada · Diferencia '+money(+counted-target))
    })
  const counted=$('[name=counted]')
  counted.oninput = ()=>$('#difference').textContent=counted.validity.valid?money(counted.valueAsNumber-target):'—'
  $('#useExpected')?.addEventListener('click',()=>{
    counted.value=target
    counted.oninput()
    counted.focus()
  })
}
const reportActions={
  archived:()=>{showArchived=!showArchived; stockQuery=''; lowOnly=false; renderStock()},
  recover:id=>retireProduct(findProduct(+id),false),
  edit:editProduct,
  newProduct:()=>editProduct(),
  low:()=>{lowOnly=!lowOnly; renderStock()},
  detail:id=>receipt(db.sales.find(s=>s.id===+id)),
  void:id=>confirmAction('¿Anular venta #'+id+'?', 'Las prendas volverán al inventario y el importe se descontará del cierre. La devolución del pago es simulada.', 'Confirmar anulación',()=>{
    voidSale(+id)
    render()
    notify('Venta anulada')
  }),
  open:openBox,
  move,
  count:closeBox
}
