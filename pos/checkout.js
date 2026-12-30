function methodField(name) {
  return `<select name="${name}">${methods.map(m=>`<option>${m}</option>`).join('')}</select>`
}
const partOptions = Array.from({length:12},(_,i)=>`<option>${i+1}</option>`).join('')
function checkout() {
  if (!cart.length || !isOpen()) throw Error('Revisá la caja y los productos.')
  const amount = total(cart,discount)
  const options=[...methods,'Fiado']
  popup('Cobrar venta',`<div class="highlight"><small>Total de la venta</small><h1>${money(amount)}</h1></div>
    <h4>Medio de pago</h4><div class="payments">${options.map((m,i)=>`<label>
      <input type="radio" name="method" value="${m}" ${i?'':'checked'}>
      ${icon(['Banknote','ArrowLeftRight','CreditCard','QrCode','BookUser'][i])} ${m}</label>`).join('')}</div>
    <fieldset id="cashInput"><label>Recibido en efectivo ($)${amountInput('received',amount,amount,maxMoney*maxUnits)}</label>
      <div class="row">Vuelto <b id="change">$ 0</b></div></fieldset>
    <fieldset id="cardInput" hidden disabled>
      <label>Cuotas con tarjeta<select name="installments">${partOptions}</select></label>
      <small>Se registra el total con tarjeta una sola vez. Para cuotas que cobra el local, elegí Fiado.</small></fieldset>
    <fieldset id="creditInput" hidden disabled>
      <label>Alias ficticio del cliente<input name="alias" list="aliases" required maxlength="40" placeholder="Ej. Cliente C"></label>
      <datalist id="aliases">${[...new Set(salesWithCredit().map(s=>s.credit.alias))].map(a=>`<option>${esc(a)}</option>`).join('')}</datalist>
      <div class="pair"><label>Anticipo ($)${amountInput('advance',0,0,amount-1)}</label>
      <label>Medio del anticipo${methodField('advanceMethod')}</label></div>
      <div class="pair"><label>Cuotas mensuales<select name="parts">${partOptions}</select></label>
      <label>Primer vencimiento<input type="date" min="${today()}" max="${today(3650)}" value="${monthAfter(today(),1)}" name="firstDue" required></label></div>
      <div class="row">Queda a deber <b id="pending"></b></div>
      <small id="planPreview"></small>
      <small>El saldo se sigue en Deudas. Podés registrar pagos parciales.</small></fieldset>
    <small>Demo · Se registra la venta sin procesar pagos.</small>
    <button class="primary">Confirmar venta</button>`,values=>{
      const {method,received}=values
      if (method==='Efectivo' && Number(received)<amount) throw Error('Falta efectivo.')
      const sale=saveSale(cart,discount,method,values)
      resetCart()
      render()
      receipt(sale,true,method==='Efectivo'?received-amount:0)
    })
  modal.oninput=()=>{
    const method=$('[name=method]:checked').value
    for (const [name,id] of [['Efectivo','cashInput'],['Tarjeta','cardInput'],['Fiado','creditInput']]) {
      const field=$('#'+id)
      field.disabled=field.hidden=method!==name
    }
    $('#change').textContent=money(Math.max(0,$('[name=received]').value-amount))
    if (method==='Fiado') previewPlan(amount)
  }
  modal.oninput()
}

function previewPlan(amount) {
  const advance=$('[name=advance]')
  const due=$('[name=firstDue]')
  const count=+$('[name=parts]').value
  const balance=amount-advance.valueAsNumber
  $('#pending').textContent=advance.validity.valid?money(balance):'—'
  if (!advance.validity.valid || !due.validity.valid || balance<count) {
    $('#planPreview').textContent='Revisá el anticipo, las cuotas y el vencimiento.'
    return
  }
  const plan=schedule({amount:balance,credit:{payments:[],count,firstDue:due.value}})
  const low=Math.min(...plan.map(p=>p.amount))
  const extra=balance%count
  const detail=extra?(count-extra)+' de '+money(low)+' y '+extra+' de '+money(low+1):count+' de '+money(low)
  $('#planPreview').textContent=count===1?'Pago único el '+shortDate(due.value):
    detail+' · Última cuota el '+shortDate(plan.at(-1).due)
}
