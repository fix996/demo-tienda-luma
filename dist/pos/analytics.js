const costOf = sale=>sum(sale.items,i=>i.cost*i.qty)
const initialBalance = sale=>sale.credit?sale.amount-(sale.credit.payments.find(p=>p.initial)?.amount||0):0
const pct = n=>n.toLocaleString('es-AR',{maximumFractionDigits:1})+' %'
const periods = {day:'Día',week:'Semana',month:'Mes'}
const ranks = {top:'Más vendidos',slow:'Menos vendidos',revenue:'Mayor facturación',profit:'Mayor ganancia'}
const series = {revenue:'Ventas',profit:'Ganancia bruta',cost:'Costo',collected:'Cobros'}
const colors = ['#7050ef','#16af91','#ffac51','#5893f6']
let period='day', ranking='top', pageIndex=0
const visibleSeries=new Set(['revenue','profit'])
function resetReports() {
  period='day'
  ranking='top'
  pageIndex=0
  debtQuery=''
  debtFilter='Pendientes'
  visibleSeries.clear()
  visibleSeries.add('revenue')
  visibleSeries.add('profit')
}
function shiftDate(value,delta) {
  const date=new Date(value+'T12:00:00')
  date.setDate(date.getDate()+delta)
  return dateKey(date)
}
function rangeFor(date,type) {
  if (type==='week') {
    const start=shiftDate(date,-((new Date(date+'T12:00:00').getDay()+6)%7))
    return {start,end:shiftDate(start,6)}
  }
  if (type==='month') {
    const start=date.slice(0,7)+'-01'
    return {start,end:shiftDate(monthAfter(start,1),-1)}
  }
  return {start:date,end:date}
}
function rangeLabel(range) {
  return range.start===range.end?shortDate(range.start):shortDate(range.start).slice(0,5)+' – '+shortDate(range.end)
}
function reportData({start,end}) {
  const sales=[],receipts=[]
  const inside=date=>date>=start && date<=end
  for (const sale of db.sales) {
    if (sale.voided) continue
    if (inside(sale.date)) {
      sales.push(sale)
      if (!sale.credit) receipts.push(sale)
    }
    for (const payment of sale.credit?.payments||[]) {
      if (!payment.voided && inside(payment.date)) receipts.push(payment)
    }
  }
  const revenue=sum(sales,s=>s.amount)
  const cost=sum(sales,costOf)
  return {sales,receipts,revenue,cost,profit:revenue-cost,collected:sum(receipts,r=>r.amount),
    quantity:sum(sales,s=>units(s.items)),onCredit:sum(sales,initialBalance)}
}

// Se distribuye el descuento real entre renglones sin perder pesos por redondeo.
function productTotals(sales) {
  const products=new Map(db.products.map(p=>[p.id,{...p,quantity:0,revenue:0,costTotal:0,profit:0}]))
  for (const sale of sales) {
    let gross=0,allocated=0
    const base=subtotal(sale.items)
    for (const item of sale.items) {
      const p=products.get(item.id)
      gross+=item.price*item.qty
      const throughHere=gross===base?sale.amount:Math.round((gross/base)*sale.amount)
      p.quantity+=item.qty
      p.revenue+=throughHere-allocated
      p.costTotal+=item.qty*item.cost
      p.profit=p.revenue-p.costTotal
      allocated=throughHere
    }
  }
  return [...products.values()]
}
function groupedSales(report) {
  const daily=period==='day'
  const buckets=[]
  if (daily) {
    const hours=[...report.sales,...report.receipts].map(s=>Number(s.time.split(':')[0]))
    const first=Math.min(8,...hours,day===today()?new Date().getHours():8)
    const last=day===today()?Math.max(first+1,new Date().getHours(),...hours):Math.max(20,...hours)
    for(let h=first;h<=last;h++) {
      buckets.push({label:String(h).padStart(2,'0')+':00',start:h})
    }
  } else {
    const {start,end}=rangeFor(day,period)
    for(let date=start;date<=end;date=shiftDate(date,1)) {
      const weekday=new Date(date+'T12:00:00').toLocaleDateString('es-AR',{weekday:'short'}).replace('.','')
      buckets.push({label:period==='week'?weekday+' '+date.slice(8):date.slice(8),start:date})
    }
  }
  const byKey=new Map(buckets.map(row=>[row.start,{...row,revenue:0,profit:0,cost:0,collected:0}]))
  const bucketFor=r=>byKey.get(daily?Number(r.time.split(':')[0]):r.date)
  for (const payment of report.receipts) bucketFor(payment).collected+=payment.amount
  for (const sale of report.sales) {
    const bucket=bucketFor(sale)
    bucket.revenue+=sale.amount
    bucket.cost+=costOf(sale)
    bucket.profit=bucket.revenue-bucket.cost
  }
  if (daily) {
    // La vista del día es acumulada. Cada hora incluye las ventas de las anteriores.
    let previous
    for (const row of byKey.values()) {
      if (previous) for (const k of Object.keys(series)) row[k]+=previous[k]
      previous=row
    }
  }
  return [...byKey.values()]
}
function metric(label,value,previous,symbol,tone,format=money) {
  const delta=value-previous
  const trend=previous>0 ? pct(Math.abs(delta)*100/previous) : format(Math.abs(delta))
  return `<div class="panel figure ${tone}">
    <div class="row"><span>${label}</span><i>${icon(symbol,20)}</i></div>
    <strong>${format(value)}</strong>
    <div><b class="${delta>0?'green':delta<0?'late':''}">${delta?icon(delta>0?'ArrowUpRight':'ArrowDownRight',15)+trend:'Sin cambios'}</b>
    <small>vs. ${{day:'día anterior',week:'semana anterior',month:'mes anterior'}[period]}${rangeFor(day,period).end>today()?" (parcial)":""}</small></div></div>`
}
function paymentChart(data) {
  let from=0
  const rows=methods.map((method,i)=>{
    const amount=paid(data.receipts,method)
    const share=data.collected?amount*100/data.collected:0
    const arc=`<circle cx="60" cy="60" r="50" pathLength="100" stroke="${colors[i]}" stroke-dasharray="${share} 100" stroke-dashoffset="-${from}"/>`
    from+=share
    return {method,amount,share,arc:share?arc:''}
  })
  return `<section class="panel dashboardPanel mix">
    <h2>Medios de cobro</h2>
    <div class="donut"><svg aria-hidden="true" viewBox="0 0 120 120" stroke-width="14" fill="none">
    <circle cx="60" cy="60" r="50" stroke="#f2f1f7"/>${rows.map(r=>r.arc).join('')}</svg>
    <div><small>Total cobrado</small><strong>${money(data.collected)}</strong></div></div>
    <div class="mixRows">${rows.map(({method,amount,share},i)=>`<div><i style="background:${colors[i]}"></i>${method}<small>${pct(share)}</small><b>${money(amount)}</b></div>`).join('')}</div>
    <small>Incluye abonos y anticipos registrados en el período.</small></section>`
}
function periodTools(bounds) {
  return `<div class="periodTools"><div class="segments">${Object.entries(periods).map(([key,title])=>`
    <button data-action="period" data-id="${key}" aria-pressed="${period===key}">${title}</button>`).join('')}</div>
    <div class="dateNav">
      <button data-action="shift" data-id="-1" class="icon" aria-label="Período anterior">${icon('ChevronLeft',17)}</button>
      <label>${icon('CalendarDays',17)}${rangeLabel(bounds)}<input type="date" aria-label="Fecha de análisis" min="2000-01-01" max="${today()}" value="${day}"></label>
      <button data-action="shift" data-id="1" class="icon" aria-label="Período siguiente" ${bounds.end>=today()?'disabled':''}>${icon('ChevronRight',17)}</button>
    </div>
    <button class="secondary" data-action="export" title="Descargar informe CSV" aria-label="Descargar informe CSV">${icon('Download',17)}<span>Exportar</span></button></div>`
}
function renderStats() {
  const bounds=rangeFor(day,period)
  const data=reportData(bounds)
  const comparison=rangeFor(shiftDate(bounds.start,-1),period)
  if (bounds.end>today()) {
    comparison.end=period==='month'?monthAfter(today(),-1):shiftDate(today(),-7)
  }
  const prev=reportData(comparison)
  const items=productTotals(data.sales)
  const margin=data.revenue?pct(data.profit*100/data.revenue):'—'
  const ticket=data.sales.length?money(Math.round(data.revenue/data.sales.length)):'—'
  main.innerHTML=`<div class="row heading"><h1>Análisis</h1>${periodTools(bounds)}</div>
    <div class="figures">
      ${metric('Total vendido',data.revenue,prev.revenue,'BadgeDollarSign','violet')}
      ${metric('Costo de prendas',data.cost,prev.cost,'Package','orange')}
      ${metric('Ganancia bruta',data.profit,prev.profit,'TrendingUp','mint')}
      ${metric('Unidades vendidas',data.quantity,prev.quantity,'ShoppingBag','blue',n=>n.toLocaleString('es-AR'))}
    </div>
    <div class="overview">
      <section class="panel dashboardPanel trend">
        <div class="row wrap"><h2>Ventas y ganancia</h2>
        <div class="legend">${Object.entries(series).map(([k,name])=>`<button data-action="series" data-id="${k}" class="${k}" aria-pressed="${visibleSeries.has(k)}"><i></i>${name}</button>`).join('')}</div></div>
        <small>${period==='day'?'Acumulado por hora': 'Importes por día'} · ${rangeLabel(bounds)}</small>
        <div id="trend"></div>
        <div class="insights">${[['Ventas',data.sales.length],['Promedio por venta',ticket],['Margen bruto',margin],['Vendido a cuenta¹',money(data.onCredit)]].map(([label,v])=>`<div><small>${label}</small><b>${v}</b></div>`).join('')}</div>
      </section>
      ${paymentChart(data)}
    </div>
    <div class="overview">
      <section class="panel dashboardPanel ranking"><div class="row wrap"><h2>Rendimiento por producto</h2>
        <select aria-label="Ordenar productos" id="rank">${Object.entries(ranks).map(([id,name])=>`<option value="${id}" ${id===ranking?'selected':''}>${name}</option>`).join('')}</select></div>
        <div id="leaders"></div></section>
      ${weeklyPanel()}
    </div>
    <div class="panel dashboardPanel explanation">
      <h3>Cómo leer los importes</h3>
      <p>La ganancia bruta es lo vendido después de descuentos menos el costo de las prendas al venderlas. Faltan gastos, comisiones e impuestos.</p>
      ${bounds.end>today()?'<p>El período actual se compara con los mismos días transcurridos del período anterior.</p>':''}
      <p>¹ El fiado suma a las ventas al entregar la prenda. El saldo financiado excluye el anticipo. Cada abono suma a los cobros en su fecha. Los cobros con tarjeta se registran por el total al vender.</p></div>`
  bindDate()
  drawChart(groupedSales(data))
  $('#rank').onchange=e=>{ranking=e.target.value; pageIndex=0; showRanking(items)}
  showRanking(items)
}
function sortedProducts(items) {
  const field={top:'quantity',slow:'quantity',revenue:'revenue',profit:'profit'}[ranking]
  return items.filter(p=>p.quantity || (ranking==='slow' && !p.archived)).sort((a,b)=>
    (ranking==='slow'?1:-1)*(a[field]-b[field]) || b.revenue-a.revenue || a.id-b.id)
}
function showRanking(items) {
  const products=sortedProducts(items)
  const pages=Math.ceil(products.length/5)
  pageIndex=Math.max(0,Math.min(pageIndex,pages-1))
  const rows=products.slice(pageIndex*5,pageIndex*5+5)
  const showMoney=ranking==='profit'||ranking==='revenue'
  $('#leaders').innerHTML=rows.map((p,i)=>`<button class="leader" data-id="${p.id}" data-action="productReport">
    <small>${pageIndex*5+i+1}</small>${photo(p)}
    <span><b>${esc(p.name)}</b><small>${p.quantity} un. · ${money(p.revenue)} vendidos</small></span>
    <span>${showMoney?money(p[ranking]):p.quantity+' un.'}<small>${showMoney?(ranking==='profit'?'Ganancia bruta':'Facturación'):money(p.profit)+' de ganancia'}</small></span>${icon('ArrowRight',16)}</button>`).join('')||'<p>No se registraron ventas en este período.</p>'
  if (pages>1) {
    $('#leaders').insertAdjacentHTML('beforeend',`<div class="row pager"><small>${products.length} productos</small>
      <div class="tools"><button class="icon" aria-label="Anterior" ${pageIndex?'':'disabled'}>${icon('ChevronLeft')}</button>
      ${pageIndex+1} / ${pages}<button class="icon" aria-label="Siguiente" ${pageIndex+1>=pages?'disabled':''}>${icon('ChevronRight')}</button></div></div>`)
    $All('.pager button').forEach((btn,i)=>btn.onclick=()=>{pageIndex+=i?1:-1;showRanking(items)})
  }
}
function productReport(id) {
  const {sales}=reportData(rangeFor(day,period))
  const p=productTotals(sales).find(p=>p.id===+id)
  const price=offerPrice(p)
  const variants=new Map()
  for (const sale of sales) {
    for (const item of sale.items.filter(i=>i.id===p.id)) {
      const key=item.color+' · '+item.size
      variants.set(key,(variants.get(key)||0)+item.qty)
    }
  }
  popup('Resultado por prenda',`<div class="item">${photo(p)}<div><b>${esc(p.name)}</b><small>${rangeLabel(rangeFor(day,period))}</small></div></div>
    <div>${amounts([['Ventas con descuentos',p.revenue],['Costo de '+p.quantity+' unidades',p.costTotal]])}
    <div class="row grand">Ganancia bruta <strong>${money(p.profit)}</strong></div></div>
    <div class="profitPreview"><h4>Por unidad a precio actual</h4>
    ${amounts([['Precio de venta',price],['Costo',p.cost],['Ganancia por unidad',price-p.cost]])}
    ${marginBar(price,p.cost)}</div>
    <section><h3>Unidades por color y talle</h3>
    ${[...variants].map(([key,n])=>`<div class="row amount">${esc(key)}<b>${n} un.</b></div>`).join('')||'<p>Sin ventas en el período.</p>'}</section>`)
}
function weeklyPanel() {
  const weeks=Array.from({length:5},(_,index)=>{
    const range=rangeFor(shiftDate(day,-index*7),'week')
    return {...range,...reportData(range)}
  })
  const peak=Math.max(1,...weeks.map(w=>Math.abs(w.profit)))
  return `<section class="panel dashboardPanel weeks"><h2>Ganancia semanal</h2><small>Elegí una semana para ver la ganancia de cada día.</small>
    ${weeks.map(w=>`<button data-action="week" data-id="${w.start}">
      <span class="row">${rangeLabel(w)}<strong class="${w.profit<0?'late':''}">${money(w.profit)}</strong></span>
      <span class="track"><span style="width:${Math.abs(w.profit)/peak*100}%;background:${w.profit<0?'#c34b32':'var(--purple)'}"></span></span></button>`).join('')}</section>`
}
function selectStats(date,type) {
  day=date>today()?today():date
  period=type
  pageIndex=0
  renderStats()
}
const statsActions={
  week:date=>{selectStats(date,'week');window.scrollTo(0,0)},
  period:type=>selectStats(day,type),
  shift:offset=>{
    const {start,end}=rangeFor(day,period)
    selectStats(shiftDate(offset==='1'?end:start,+offset),period)
  },
  series:(key,button)=>{
    if (visibleSeries.has(key) && visibleSeries.size===1) return notify('Dejá al menos una serie visible.')
    if (visibleSeries.has(key)) visibleSeries.delete(key)
    else visibleSeries.add(key)
    button.setAttribute('aria-pressed',visibleSeries.has(key))
    drawChart(groupedSales(reportData(rangeFor(day,period))))
  },
  productReport,
  export:exportStats
}
