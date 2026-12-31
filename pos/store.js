const methods = ['Efectivo', 'Transferencia', 'Tarjeta', 'QR']
function dateKey(d) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
const today = (offset = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return dateKey(d)
}
const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0)
const subtotal = items => sum(items, item => item.price * item.qty)
const total = (items, discount) => Math.round(subtotal(items) * (100 - discount) / 100)
const units = items => sum(items, item => item.qty)
const stock = p => sum(p.variants, v => v.stock)
const maxMoney = 999999999
const maxUnits = 99999

function sample(archive=false) {
  const products = initialProducts()
  const sales = []
  const sessions = {}
  const reference=archive?'2026-12-31':today()
  const clock=new Date()
  const minuteNow=clock.getHours()*60+clock.getMinutes()
  // Dos meses de movimientos ficticios para comparar semanas y meses.
  const rotation=[0,1,2,0,3,5,4,1,6,7,11,0,10,14,11,12,13,2,9,15,8]
  for (let day = -62; day <= 0; day++) {
    const d = new Date(reference+'T12:00:00')
    d.setDate(d.getDate()+day)
    const date = dateKey(d)
    const live = date===today()
    const holidayRush = date>='2026-12-20' && date<='2026-12-24'
    const count = live ? 9 : date==='2026-12-25' ? 2 : 4 + (day+63)*5%9 + (holidayRush?6:0)
    for (let i = 0; i < count; i++) {
      const product = products[rotation[((day+63)*5+i*4)%rotation.length]]
      const variant = product.variants[i%product.variants.length]
      const items = [line(product, variant, 1 + Number(i%5 === 3))]
      const start=Math.min(8*60,Math.floor(minuteNow/2))
      const minutes=live?start+Math.floor((minuteNow-start)*(i+1)/count):9*60+Math.floor(690*(i+1)/(count+1))
      const time=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
      const discount = !live && i%5===2 ? 10 : 0
      const sale = {id:1001+sales.length,date,time,
        items,discount,method:methods[i%4],amount:total(items,discount)}
      if (i===1 && !archive && [-11,-4,0].includes(day)) {
        sale.method='Fiado'
        sale.credit={alias:day===-4?'Cliente B':'Cliente A',firstDue:today(day+7),count:2,payments:[]}
        if (day===-11) sale.credit.payments.push({date:today(-3),time:'12:30',amount:5000,method:'Transferencia'})
      }
      if (sale.method==='Tarjeta') sale.installments=3
      sales.unshift(sale)
    }
    const cash = sum(sales.filter(s => s.date===date && s.method==='Efectivo'),s=>s.amount)
    sessions[date] = {opening:20000, moves:[], counted:live ? null : 20000+cash}
  }
  return {products, sales, sessions, lumaSeason:true, decemberDemo:true}
}

// Las primeras demos solo traían dos semanas. Un día con caja, incluso sin ventas,
// ya forma parte del historial del local y no debe recibir movimientos de ejemplo.
function completeDecember(data) {
  if (data.decemberDemo || today()<='2026-12-01') return data
  const occupied=new Set([...Object.keys(data.sessions),...data.sales.map(s=>s.date)])
  const history=sample(true)
  const missing=Object.keys(history.sessions).filter(date=>
    date.startsWith('2026-12-') && date<today() && !occupied.has(date))
  const sessions={...data.sessions}
  const simulated=history.sales.filter(s=>missing.includes(s.date))
  let id=data.sales.reduce((min,s)=>Math.min(s.id,min),1001)
  for (const s of simulated) s.id=--id
  for (const date of missing) sessions[date]=history.sessions[date]
  const sales=[...data.sales,...simulated].sort((a,b)=>b.date.localeCompare(a.date))
  return {...data,sales,sessions,decemberDemo:true}
}

function line(p,v,qty) {
  return {id:p.id,name:p.name,price:offerPrice(p),cost:p.cost,photo:Number.isInteger(p.photo)?p.photo:null,color:v.color,size:v.size,qty}
}
const same = (a,b) => a.color===b.color && a.size===b.size
const visibleProducts = () => db.products.filter(p=>!p.archived)
const findProduct = id => db.products.find(p => p.id===id)
const session = () => db.sessions[today()]
const isOpen = () => session()?.counted === null
const salesOn = date => db.sales.filter(s => s.date===date && !s.voided)
const paid = (sales, method) => sum(sales.filter(s => s.method===method),s=>s.amount)
function cashSummary(date) {
  const box = db.sessions[date]
  const sales=salesOn(date)
  const payments=paymentsOn(date)
  const direct=sales.filter(s=>!s.credit)
  const receipts=[...direct,...payments]
  const saleReceipts=[...direct,...payments.filter(p=>p.initial)]
  const cashSales=paid(sales,'Efectivo')
  const cashPayments=paid(payments,'Efectivo')
  const moves=box?sum(box.moves,m=>m.amount):0
  const cash=cashSales+cashPayments
  return {sales,receipts,saleReceipts,cashSales,cashPayments,cash,moves,
    target:(box?.opening||0)+cash+moves}
}
const expected = date=>cashSummary(date).target

let db, stored, storageAvailable = true
function restore() {
  try {
    stored = localStorage.getItem(key)
    db = stored ? JSON.parse(stored) : sample()
    if (!Array.isArray(db.products) || !Array.isArray(db.sales) || !db.sessions) throw Error()
    if (!stored) persist(db)
  } catch {
    storageAvailable = false
    db = sample()
    document.querySelector('#warning').textContent = 'No se pudo leer el almacenamiento. Modo temporal, los cambios se pierden al recargar.'
    return
  }
  const completed=addSeason(completeDecember(db))
  if (completed!==db) {
    try {
      persist(completed)
    } catch {
      document.querySelector('#warning').textContent = 'No se pudo actualizar el catálogo de ejemplo. Recargá la demo con una sola pestaña abierta.'
    }
  }
}
function persist(next) {
  if (storageAvailable) {
    if (localStorage.getItem(key) !== stored) throw Error('Los datos cambiaron en otra pestaña. Recargá la página.')
    const json = JSON.stringify(next)
    try {
      localStorage.setItem(key,json)
    } catch (error) {
      if (error.name==="QuotaExceededError") throw Error("Se llenó el espacio de la demo. Quitá una foto o usá una más chica.")
      throw error
    }
    stored = json
  }
  db = next
}

function saveSale(items,discount,method,options={}) {
  if (!isOpen()) throw Error('Abrí la caja para vender.')
  if (!items.length || ![...methods,'Fiado'].includes(method) || !Number.isInteger(discount) || discount<0 || discount>99)
    throw Error('Revisá los datos de la venta.')
  const next = structuredClone(db)
  for (const item of items) {
    const p = next.products.find(p=>p.id===item.id)
    const v = p?.variants.find(v=>same(v,item))
    if (!v || p.archived || offerPrice(p) !== item.price || p.cost!==item.cost || !Number.isInteger(item.qty) || item.qty<1 || v.stock<item.qty)
      throw Error('Revisá el precio y el stock de la venta.')
    v.stock -= item.qty
  }
  const id=next.sales.reduce((largest,s)=>Math.max(largest,s.id),1000)+1
  const sale = {id,date:today(),time:now(),items,discount,method,amount:total(items,discount)}
  if (!Number.isSafeInteger(sale.amount) || sale.amount<1) throw Error('Revisá el total de la venta.')
  if (method==='Fiado') sale.credit = makeCredit(sale,options)
  if (method==='Tarjeta') sale.installments = checkCount(+options.installments,sale.amount)
  next.sales.unshift(sale)
  persist(next)
  return sale
}
function voidSale(id) {
  const next = structuredClone(db)
  const sale = next.sales.find(s=>s.id===id)
  if (!sale || sale.voided || !isOpen() || sale.date!==today()) throw Error('Solo se puede anular una venta de hoy con caja abierta.')
  for (const item of sale.items) {
    const p = next.products.find(p=>p.id===item.id)
    p.variants.find(v=>same(v,item)).stock += item.qty
  }
  sale.voided = true
  persist(next)
}
const now = () => new Date().toTimeString().slice(0,5)
restore()
