// SVG local con una zona de foco por intervalo. La escala incluye pérdidas y el cero.
let chartObserver
function marginBar(price,cost) {
  const share=Math.min(100,100*cost/price)
  const loss=cost>price
  return `<div class="priceBar"><span style="width:${loss?100*price/cost:share}%"></span>
    <span style="background:${loss?'#dc613f':'#0dae88'}"></span></div>
    <div class="row splitLabels"><small>Costo ${money(cost)}</small><small class="${loss?'late':'green'}">${loss?'Pérdida':'Ganancia'} ${money(Math.abs(price-cost))}</small></div>`
}
function drawChart(rows) {
  const root=$('#trend')
  chartObserver?.disconnect()
  const active=Object.keys(series).filter(k=>visibleSeries.has(k))
  const measured=rows.filter(r=>period==='day' ? day<today() || r.start<=new Date().getHours() : r.start<=today())
  const values=measured.flatMap(r=>active.map(k=>r[k]))
  const maximum=Math.max(1,...values), minimum=Math.min(0,...values)
  const size=10**Math.floor(Math.log10((maximum-minimum)/4))
  const interval=[1,2,2.5,5,10].find(i=>i*size>=(maximum-minimum)/4)*size
  const bottom=Math.floor(minimum/interval)*interval
  const top=Math.ceil(maximum/interval)*interval
  const compact=n=>n===0?'$ 0':'$ '+Intl.NumberFormat('es-AR',{notation:'compact',maximumFractionDigits:1}).format(n)
  const dataLabel=r=>r.label+' · '+active.map(k=>series[k]+' '+money(r[k])).join(' · ')
  function plot() {
    const width=root.clientWidth
    if (!width || !root.isConnected) return
    const small=width<550
    const height=small?220:252
    const left=small?62:78,right=width-14
    const x=i=>left+(right-left)*i/(rows.length-1)
    const y=value=>height-14-(height-30)*(value-bottom)/(top-bottom)
    let guides=''
    for (let n=bottom;n<=top;n+=interval) {
      guides+=`<text x="${left-10}" y="${y(n)+4}" text-anchor="end">${compact(n)}</text>
        <path d="M${left},${y(n)} H${right}" stroke="#e5e5ee" stroke-dasharray="${n?'4 4':'0'}"/>`
    }
    const skip=Math.ceil(rows.length/(small?5:9))
    const labels=rows.map((r,i)=>{
      if (i%skip && i!==rows.length-1 || i!==rows.length-1 && rows.length-1-i<skip && i>0) return ''
      return `<text x="${x(i)}" y="${height+12}" text-anchor="${i===rows.length-1?'end':'middle'}">${r.label}</text>`
    }).join('')
    const curves=active.map(key=>{
      const path=measured.map((row,i)=>(i?'L':'M')+x(i)+' '+y(row[key])).join(' ')
      return `<g class="${key}" fill="currentColor">
        <defs><linearGradient id="${key}Fill" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="currentColor" stop-opacity=".18"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/>
        </linearGradient></defs>
        <path d="${path} V${y(0)} H${left} Z" fill="url(#${key}Fill)"/>
        <path d="${path}" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
        ${measured.map((row,i)=>`<circle cx="${x(i)}" cy="${y(row[key])}" r="${rows.length>16?2.7:4.25}" stroke="white" stroke-width="1.6"/>`).join('')}</g>`
    }).join('')
    root.innerHTML=`<svg width="${width}" height="${height+20}" aria-hidden="true">${guides}${labels}${curves}</svg>
      <div class="hotspots" style="left:${left}px;width:${right-left}px">
      ${measured.map((r,i)=>`<button style="left:${Math.max(0,i-.5)*100/(rows.length-1)}%;width:${(i && i<rows.length-1?1:.5)*100/(rows.length-1)}%" data-index="${i}" aria-label="${dataLabel(r)}"></button>`).join('')}</div>
      <div class="chartHint" hidden></div>`
    const hint=$('.chartHint')
    function inspect(e) {
      const i=+e.target.dataset.index
      const row=rows[i]
      hint.innerHTML=`<b>${row.label}</b>`+active.map(k=>`<div class="row">${series[k]} <b>${money(row[k])}</b></div>`).join('')
      hint.hidden=false
      hint.style.left=Math.max(0,Math.min(width-hint.offsetWidth,x(i)-hint.offsetWidth/2))+'px'
    }
    $All('.hotspots button').forEach(b=>{
      b.onfocus=b.onpointerenter=b.onclick=inspect
      b.onblur=b.onpointerleave=()=>hint.hidden=true
    })
  }
  chartObserver=new ResizeObserver(plot)
  chartObserver.observe(root)
  plot()
}
function exportStats() {
  const bounds=rangeFor(day,period)
  const data=reportData(bounds)
  const rows=[
    ['Desde','Hasta','Venta','Costo','Ganancia bruta','Cobros','Fiado sin anticipo'],
    [bounds.start,bounds.end,data.revenue,data.cost,data.profit,data.collected,data.onCredit],
    [],['Fecha','Venta','Costo','Ganancia bruta','Cobros']
  ]
  for (let date=bounds.start;date<=bounds.end && date<=today();date=shiftDate(date,1)) {
    const r=reportData({start:date,end:date})
    rows.push([date,r.revenue,r.cost,r.profit,r.collected])
  }
  rows.push([],['Código','Producto','Unidades','Venta','Costo','Ganancia bruta'])
  for (const p of productTotals(data.sales)) rows.push([sku(p),p.name,p.quantity,p.revenue,p.costTotal,p.profit])
  const field=value=>{
    if (typeof value==='number') return value
    const text=/^[\s]*[=+@-]/.test(value)?"'"+value:value
    return '"'+text.replaceAll('"','""')+'"'
  }
  const csv=rows.map(row=>row.map(field).join(';')).join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
  link.download='Luma-'+bounds.start+'-'+bounds.end+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
