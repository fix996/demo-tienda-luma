// El saldo pertenece a una venta. Los abonos tienen su propia fecha de caja.
function checkCount(n, amount) {
  if (!Number.isInteger(n) || n<1 || n>Math.min(amount,12)) throw Error('Verificá la cantidad de cuotas.')
  return n
}
function monthAfter(date,offset) {
  const d = new Date(date+'T12:00:00')
  const end = new Date(d.getFullYear(),d.getMonth()+offset+1,0)
  end.setDate(Math.min(d.getDate(),end.getDate()))
  return dateKey(end)
}
function makeCredit(sale,values) {
  const {alias,firstDue,advance,advanceMethod,parts} = values
  const initial = +advance
  if (!alias?.trim() || alias.length>40 || !Number.isSafeInteger(initial) || initial<0 || initial>=sale.amount ||
    !methods.includes(advanceMethod) || !firstDue || firstDue<sale.date || firstDue>today(3650))
    throw Error('Revisá el alias, el anticipo y el primer vencimiento.')
  const payments = initial ? [{date:sale.date,time:sale.time,amount:initial,method:advanceMethod,initial:true}] : []
  return {alias:alias.trim(),firstDue,count:checkCount(+parts,sale.amount-initial),payments}
}
function paymentsOn(date) {
  return salesWithCredit().flatMap(s=>s.credit.payments.filter(p=>!p.voided && p.date===date))
}
const salesWithCredit = () => db.sales.filter(s=>s.credit && !s.voided)
const outstanding = s=>s.amount-sum(s.credit.payments,p=>p.voided?0:p.amount)
function schedule(sale) {
  const {count,firstDue,payments}=sale.credit
  const principal=sale.amount-(payments.find(p=>p.initial)?.amount||0)
  const balance=outstanding(sale)
  // Diferencias entre acumulados redondeados para que las cuotas sumen el importe exacto.
  const cumulative=i=>Math.round(principal*i/count)
  return Array.from({length:count},(_,i)=>{
    const amount=cumulative(i+1)-cumulative(i)
    const pending=Math.max(0,Math.min(amount,cumulative(i+1)-(principal-balance)))
    return {amount,pending,due:monthAfter(firstDue,i)}
  })
}
function debtEntry(sale) {
  const plan=schedule(sale)
  return {sale,remaining:outstanding(sale),due:plan.find(r=>r.pending)?.due,
    overdue:sum(plan.filter(row=>row.due<today()),row=>row.pending)}
}
function changePayment(id,change) {
  if (!isOpen()) throw Error('Abrí la caja de hoy para registrar el cobro.')
  const next=structuredClone(db)
  const sale=next.sales.find(s=>s.id===+id)
  if (!sale?.credit || sale.voided) throw Error('Venta inexistente o anulada.')
  change(sale)
  persist(next)
  render()
  showDebt(id)
}
function collect(id) {
  const sale=db.sales.find(s=>s.id===+id)
  const due=schedule(sale).find(row=>row.pending)
  popup('Registrar abono',`<p>${esc(sale.credit.alias)} · Venta #${sale.id}</p>
    ${amounts([['Saldo pendiente',outstanding(sale)]])}
    <label>Importe a cobrar ($)${amountInput('payment',due.pending,1,outstanding(sale))}</label>
    <label>Medio de pago${methodField('via')}</label>
    <div class="row">Saldo restante <b id="afterPay"></b></div>
    <button class="primary">Confirmar abono</button>`,({payment,via})=>{
      changePayment(id,current=>{
        if (!Number.isSafeInteger(+payment) || +payment<1 || +payment>outstanding(current) || !methods.includes(via))
          throw Error('Revisá el pago y el saldo.')
        current.credit.payments.push({date:today(),time:now(),method:via,amount:+payment})
      })
    })
  const input=$('[name=payment]')
  input.oninput=()=>$('#afterPay').textContent=input.validity.valid?money(outstanding(sale)-input.value):'—'
  input.oninput()
}
function reversePayment(id,button) {
  const index=+button.dataset.index
  confirmAction('¿Anular el abono?', 'El importe volverá al saldo pendiente y se descontará de los cobros de hoy.', 'Anular abono',()=>{
    changePayment(id,s=>{
      const payment=s.credit.payments[index]
      if (!payment || payment.initial || payment.voided || payment.date!==today())
        throw Error('Solo podés anular abonos de hoy. El anticipo se anula junto con la venta.')
      payment.voided=true
    })
  })
}
function showDebt(id) {
  const sale=db.sales.find(s=>s.id===+id)
  const {alias,payments}=sale.credit
  const balance=outstanding(sale)
  popup('Cuenta de '+esc(alias),`<p>Venta #${id} · ${shortDate(sale.date)} · ${sale.items.map(i=>i.qty+' × '+esc(i.name)).join(', ')}</p>
    <div class="highlight">${amounts([['Total de la venta',sale.amount],['Pagado',sale.amount-balance],['Saldo pendiente',balance]])}</div>
    ${balance?isOpen()?`<button class="primary" type="button" data-action="collect" data-id="${id}">Registrar abono</button>`:
      '<button class="primary" type="button" data-action="open">Abrir caja para cobrar</button>':'<b class="green">Cuenta saldada</b>'}
    <section><h3>Cuotas del local</h3>
    ${schedule(sale).map((r,i)=>`<div class="row amount">
      <span>Cuota ${i+1} · ${shortDate(r.due)}<small>Importe ${money(r.amount)}</small></span>
      <b class="${!r.pending?'green':r.due<today()?'late':''}">${r.pending?money(r.pending)+' pendiente':'Pagada'}</b></div>`).join('')}</section>
    <section><h3>Historial de pagos</h3>${payments.map((p,i)=>`<div class="row amount">
      <span>${p.initial?'Anticipo':p.method} · ${shortDate(p.date)}<small>${p.time} · ${p.initial?p.method:'Abono'}${p.voided?' anulado':''}</small></span>
      <b class="${p.voided?'voided':''}">${money(p.amount)}</b>
      ${isOpen() && !p.initial && !p.voided && p.date===today()?`<button type="button" class="icon" data-action="reverse" data-index="${i}" data-id="${id}" aria-label="Anular abono">${icon('RotateCcw',17)}</button>`:''}</div>`).join('')||'<p>Todavía no hay pagos.</p>'}</section>`)
}
let debtQuery='',debtFilter='Pendientes'
function renderDebts() {
  const accounts=salesWithCredit().map(debtEntry).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'))
  const aliases=new Set(accounts.filter(a=>a.remaining).map(a=>clean(a.sale.credit.alias)))
  main.innerHTML=heading('Deudas',isOpen()?'':'<button data-action="open" class="primary">Abrir caja</button>')+
    summary([['Saldo por cobrar',money(sum(accounts,a=>a.remaining))],['Importe vencido',money(sum(accounts,a=>a.overdue))],
      ['Clientes con saldo',aliases.size],['Abonos de hoy',money(sum(paymentsOn(today()),p=>p.initial?0:p.amount))]])+
    `<section class="panel report"><div class="tools"><div class="search">${icon('Search')}<input type="search" aria-label="Buscar por alias o venta" placeholder="Buscar por alias o venta" value="${esc(debtQuery)}"></div>
      <select id="debtFilter" aria-label="Estado de cuenta">${['Pendientes','Vencidas','Saldadas','Todas'].map(option=>`<option ${option===debtFilter?'selected':''}>${option}</option>`).join('')}</select></div>
      <div id="debtList"></div></section>
      <p>Elegí Fiado al cobrar una venta para crear una cuenta. Usá alias ficticios en esta demo.</p>`
  function list() {
    const matches=accounts.filter(({sale,remaining,overdue})=>{
      const status={Pendientes:remaining>0,Vencidas:overdue>0,Saldadas:remaining===0,Todas:true}
      return status[debtFilter] && clean(sale.credit.alias+' #'+sale.id).includes(clean(debtQuery))
    })
    $('#debtList').innerHTML=`<div class="row debtTotal">${matches.length} ventas <b>${money(sum(matches,a=>a.remaining))} por cobrar</b></div>`+
      (matches.map(({sale,remaining,overdue,due})=>`<button class="debtRow" data-action="debt" data-id="${sale.id}">
      <span class="initials">${esc(sale.credit.alias.slice(0,2).toUpperCase())}</span>
      <span><b>${esc(sale.credit.alias)}</b><small>Venta #${sale.id} · ${shortDate(sale.date)}</small></span>
      <span>${money(sale.amount)}<small>Total original</small></span>
      <span class="${overdue?'late':''}">${overdue?'Vencido '+money(overdue):due?'Vence '+shortDate(due):'Saldada'}</span>
      <b>${money(remaining)}<small>Saldo</small></b>${icon('ArrowRight',17)}</button>`).join('')||'<p>Sin cuentas para estos filtros.</p>')
  }
  $('.search input').oninput=e=>{debtQuery=e.target.value; list()}
  $('#debtFilter').onchange=e=>{debtFilter=e.target.value; list()}
  list()
}
const creditActions={debt:showDebt,collect,reverse:reversePayment}
