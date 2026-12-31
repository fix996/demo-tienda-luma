const shopView = (()=>{
let products = []
let productById = new Map()
let categories = []
const bag = new Map();
const filters = document.querySelector("#filters");
const productGrid = document.querySelector("#product-grid");
const productCount = document.querySelector("#product-count");
const bagCount = document.querySelector("#bag-count");
const bagDialog = document.querySelector("#bag-dialog");
const bagContent = document.querySelector("#bag-content");
const closeBag = document.querySelector("#close-bag");
const productDialog = document.querySelector("#product-dialog");
const productContent = document.querySelector("#product-content");
const closeProduct = document.querySelector("#close-product");
const actionStatus = document.querySelector("#action-status");
let activeCategory = "todos";
let bagOpener = null;
let productOpener = null;

function refreshCollection() {
  products=readCollection(db.products)
  productById=new Map(products.map(p=>[p.id,p]))
  const labels=[...new Set(products.map(p=>p.label))]
  categories=[{id:'todos',label:'Todo'},...labels.map(label=>({id:categoryCode(label),label}))]
  if (!categories.some(c=>c.id===activeCategory)) activeCategory='todos'
  document.querySelector('#collection-size').textContent=String(products.length).padStart(2,'0')
  renderOffers()
  let changed=false
  for (const [id,item] of bag) {
    const p=productById.get(item.id)
    const v=p?.variants.find(v=>v.size===item.size && v.color===item.color)
    if (!v?.stock) {
      bag.delete(id)
      changed=true
    } else {
      const qty=Math.min(v.stock,item.quantity)
      changed ||= item.quantity!==qty || item.price!==p.price || item.name!==p.name
      item.quantity=qty
      item.name=p.name
      item.price=p.price
      item.index=p.variants.indexOf(v)
    }
  }
  const detail=productContent.querySelector('[data-add]')?.dataset.add
  renderFilters()
  renderProducts()
  updateCount()
  if (productDialog.open) {
    const opener=productGrid.querySelector('[data-view="'+detail+'"]')
    if (opener) openProduct(detail,opener)
    else productDialog.close()
  }
  if (bagDialog.open) renderBag()
  if (changed) showUpdate('Actualizamos tu carrito porque cambió el catálogo. Revisá el total.')
}

function showUpdate(message) {
  actionStatus.textContent=message
  const notice=document.querySelector('#catalog-message')
  notice.textContent=message
  if (bagDialog.open) bagContent.querySelector('.bag-note, .bag-empty span').textContent=message
}

function money(value) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
}

function bagTotal() {
  return [...bag.values()].reduce((total, item) => total + productById.get(item.id).price * item.quantity, 0);
}

function updateCount() {
  bagCount.textContent = String([...bag.values()].reduce((total, item) => total + item.quantity, 0));
  if (bagCount.classList) {
    bagCount.classList.remove("count-bump");
    void bagCount.offsetWidth;
    bagCount.classList.add("count-bump");
  }
}

function renderFilters() {
  filters.innerHTML = categories.map(category => `<button type="button" data-filter="${category.id}" class="${category.id === activeCategory ? "active" : ""}" aria-pressed="${category.id === activeCategory}">${escapeText(category.label)}</button>`).join("");
}

const offers=document.querySelector('#ofertas')
let featured=[]
let slide=0

let rotationTimer
let paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches
let inView=false

function scheduleRotation() {
  clearTimeout(rotationTimer)
  if (paused || !inView || featured.length<2 || document.hidden || productDialog.open || bagDialog.open) return
  rotationTimer=setTimeout(()=>showSlide(slide+1),5000)
}

new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting
  scheduleRotation()
}).observe(offers)
document.addEventListener('visibilitychange',scheduleRotation)
for (const dialog of [productDialog,bagDialog]) {
  dialog.addEventListener('close',scheduleRotation)
}
offers.addEventListener('focusin',event=>{
  if (event.target.matches(':focus-visible') && !event.target.closest('[data-rotation]')) {
    setPaused(true)
  }
})

function setPaused(value) {
  paused=value
  const button=offers.querySelector('[data-rotation]')
  if (button) {
    button.textContent=paused?'▶':'Ⅱ'
    button.setAttribute('aria-label',paused?'Reanudar carrusel':'Pausar carrusel')
    offers.querySelector('#spotlight').setAttribute('aria-live',paused?'polite':'off')
  }
  scheduleRotation()
}

function renderOffers() {
  clearTimeout(rotationTimer)
  const inStock=products.filter(p=>p.variants.some(v=>v.stock))
  featured=inStock.filter(p=>p.promotion===30)
  if (!featured.length) featured=inStock.filter(p=>p.promotion)
  if (!featured.length) featured=inStock.slice(0,3)
  if (!featured.length) featured=products.slice(0,3)
  offers.hidden=!featured.length
  if (!featured.length) return
  slide=slide%featured.length
  offers.innerHTML=`
    <div class="campaign wrap">
      <div id="spotlight" aria-live="polite" aria-atomic="true"></div>
      <div class="campaign-controls" ${featured.length===1?'hidden':''}>
        <div class="previews">${featured.map((p,i)=>`
          <button data-slide="${i}" aria-label="Mostrar ${escapeText(p.name)}">
            <img alt="" src="${p.photos[0].worn||p.image}">
          </button>`).join('')}</div>
        <div class="arrows">
          <button data-step="-1" aria-label="Prenda anterior">←</button>
          <button data-rotation></button>
          <button data-step="1" aria-label="Prenda siguiente">→</button>
        </div>
      </div>
    </div>`
  showSlide(slide)
  setPaused(paused)
}

function showSlide(index) {
  scheduleRotation()
  slide=(index+featured.length)%featured.length
  const p=featured[slide]
  const color=p.variants.find(v=>v.stock)?.color||p.colors[0]
  const photos=p.photos[p.colors.indexOf(color)]
  offers.querySelector('#spotlight').innerHTML=`
    <button class="look" data-view="${p.id}" aria-label="Ver ${escapeText(p.name)}">
      <img fetchpriority="high" src="${photos.worn||photos.image}" alt="${escapeText(p.name+' en '+color)}">
    </button>
    <div class="campaign-copy">
      <p class="eyebrow">${p.promotion?'Ofertas de temporada':'Selección Luma'}</p>
      <h2>${escapeText(p.name)}</h2>
      <div class="campaign-price">
        ${p.promotion?`<strong>${p.promotion}% OFF</strong><del>${money(p.listPrice)}</del>`:''}
        <b>${money(p.price)}</b>
      </div>
      <button class="campaign-link" data-view="${p.id}">Ver prenda <span aria-hidden="true">↗</span></button>
    </div>`
  offers.querySelectorAll('[data-slide]').forEach((button,i)=>button.setAttribute('aria-pressed',i===slide))
}

let startTouch
offers.addEventListener('touchstart',event=>{
  startTouch=event.touches.length===1 && event.target.closest('.look')?event.touches[0]:null
},{passive:true})
offers.addEventListener('touchend',event=>{
  if (!startTouch) return
  const dx=event.changedTouches[0].clientX-startTouch.clientX
  const dy=event.changedTouches[0].clientY-startTouch.clientY
  startTouch=null
  if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) showSlide(slide+(dx<0?1:-1))
},{passive:true})

function priceTag(p) {
  return `<span class="price-tag"><b>${money(p.price)}</b>${p.promotion?`<del>${money(p.listPrice)}</del><em>${p.promotion}% OFF</em>`:''}</span>`
}

const onlySale=document.querySelector('#only-sale')
const order=document.querySelector('#sort-products')
const sortBy={
  low:(a,b)=>a.price-b.price,
  high:(a,b)=>b.price-a.price,
  discount:(a,b)=>b.promotion-a.promotion || (b.listPrice-b.price)-(a.listPrice-a.price),
  name:(a,b)=>a.name.localeCompare(b.name,'es')
}
onlySale.addEventListener('change',renderProducts)
order.addEventListener('change',renderProducts)

function renderProducts() {
  const visible=products.filter(p=>
    (activeCategory==='todos'||p.category===activeCategory) && (!onlySale.checked||p.promotion)
  )
  if (sortBy[order.value]) visible.sort(sortBy[order.value])
  productCount.textContent=visible.length+' '+(visible.length===1?'artículo':'artículos')
  productGrid.innerHTML=visible.map(p=>`
    <button class="product-card" data-view="${p.id}" aria-haspopup="dialog">
      <span class="product-image">
        <img src="${p.image}" alt="" loading="lazy">
        ${p.variants.some(v=>v.stock)?'':'<span>Agotado</span>'}
      </span>
      <span class="card-name">${escapeText(p.name)}<span aria-hidden="true">+</span></span>
      ${priceTag(p)}
      ${p.colors.length>1?`<span class="color-count">${p.colors.length} colores</span>`:''}
    </button>`).join('') || '<p>No encontramos prendas con estos filtros.</p>'
}

let detailProduct, colorIndex, selectedIndex
function openProduct(id,opener) {
  const p=productById.get(id)
  if (!p) return
  productOpener=opener
  detailProduct=p
  productContent.innerHTML=`
    <div class="detail-layout">
      <div class="detail-gallery">
        <div class="photo-frame"><img id="detail-main-image" alt=""></div>
        <div class="detail-thumbs" role="group" aria-label="Vistas de la prenda"></div>
      </div>
      <div class="detail-info">
        <p class="eyebrow">${escapeText(p.label)} / ${p.id}</p>
        <h2 id="product-dialog-title">${escapeText(p.name)}</h2>
        ${priceTag(p)}
        <p>Color · <b id="chosen-color"></b></p>
        <div class="choices" role="group" aria-label="Color">${p.colors.map((color,i)=>`
          <button data-tone="${i}" aria-label="${escapeText(color)}" title="${escapeText(color)}">
            <img src="${p.photos[i].image}" alt="">
          </button>`).join('')}</div>
        <p>Talle</p>
        <div class="choices" role="group" id="sizes" aria-label="Talle"></div>
        <div class="availability" role="status"></div>
        <button class="add-button" data-add="${id}">Agregar al carrito <span aria-hidden="true">＋</span></button>
        <button class="go-cart" hidden>Ver carrito →</button>
        <small>Demo con precios y disponibilidad de ejemplo.</small>
      </div>
    </div>`
  const first=p.variants.find(v=>v.stock)
  chooseColor(first?p.colors.indexOf(first.color):0)
  clearTimeout(rotationTimer)
  if (!productDialog.open) productDialog.showModal()
  productDialog.scrollTop=0
  closeProduct.focus()
}

const viewNames={worn:'En uso',image:'Prenda',back:'Dorso',zoom:'Ampliación',detail:'Detalle'}
function showPhoto(view) {
  const p=detailProduct
  const main=productContent.querySelector('#detail-main-image')
  const photos=p.photos[colorIndex]
  main.dataset.view=view
  main.src=photos[view]||photos.image
  main.alt=p.name+' · '+p.colors[colorIndex]+' · '+viewNames[view]
  productContent.querySelectorAll('[data-photo]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.photo===view))
}

function chooseColor(i) {
  const p=detailProduct
  colorIndex=i
  const color=p.colors[i]
  const photos=p.photos[i]
  productContent.querySelector('#chosen-color').textContent=color
  productContent.querySelectorAll('[data-tone]').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.tone)===i))
  const views=photos.worn?['worn','image','back','zoom','detail']:['image','zoom','detail']
  productContent.querySelector('.detail-thumbs').innerHTML=views.map(view=>
    `<button data-photo="${view}" aria-label="${viewNames[view]}" title="${viewNames[view]}">
       <img src="${photos[view]||photos.image}" alt="">
     </button>`).join('')
  showPhoto(photos.worn?'worn':'image')
  const sizes=p.variants.flatMap((v,index)=>v.color===color?[index]:[])
  productContent.querySelector('#sizes').innerHTML=sizes.map(index=>{
    const v=p.variants[index]
    return `<button data-size="${index}" ${v.stock?'':'disabled'}>${escapeText(v.size)}</button>`
  }).join('')
  selectSize(sizes.length===1 && p.variants[sizes[0]].stock?sizes[0]:null)
}

function lineKey(p,v) {
  return encodeURIComponent(JSON.stringify([p.id,v.color,v.size]))
}

function selectSize(index,added=false) {
  const p=detailProduct
  selectedIndex=index
  const v=p.variants[index]
  productContent.querySelectorAll('[data-size]').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.size)===index))
  const available=p.variants.some(v=>v.color===p.colors[colorIndex]&&v.stock)
  const left=v?v.stock-(bag.get(lineKey(p,v))?.quantity||0):0
  let message=available?'Elegí tu talle':'Sin stock en este color'
  if (v) message=left===0?'Todo el stock disponible está en tu carrito':left===1?'Última unidad disponible':left+' unidades disponibles'
  productContent.querySelector('.availability').textContent=(added?'¡Agregado al carrito! · ':'')+message
  productContent.querySelector('[data-add]').disabled=!left
  productContent.querySelector('.go-cart').hidden=!bag.size
}

function addToBag() {
  const p=detailProduct
  const v=p.variants[selectedIndex]
  if (!v) return
  const key=lineKey(p,v)
  const item=bag.get(key)||{id:p.id,index:selectedIndex,name:p.name,price:p.price,size:v.size,color:v.color,quantity:0}
  if (item.quantity>=v.stock) return
  item.quantity++
  bag.set(key,item)
  updateCount()
  selectSize(selectedIndex,true)
  actionStatus.textContent=p.name+', '+variantLabel(item)+', agregado al carrito.'
}

function renderBag() {
  if (!bag.size) {
    bagContent.innerHTML = `<div class="bag-empty"><p>Tu carrito está vacío.</p><span>Elegí una prenda y su talle para empezar.</span><button type="button" id="back-to-collection">Ver colección</button></div>`;
    return;
  }
  bagContent.innerHTML = `
    <ul class="bag-items">${[...bag].map(([key, item]) => {
      const product = productById.get(item.id);
      return `<li><img src="${product.photos[product.colors.indexOf(item.color)].image}" alt="" width="76" height="90"><div class="bag-item-info"><strong>${escapeText(product.name)}</strong><span>Color ${escapeText(item.color)} · Talle ${escapeText(item.size)}</span><small>${money(product.price)} c/u</small></div><div class="bag-item-actions"><strong>${money(product.price * item.quantity)}</strong><div class="quantity"><button type="button" data-dec="${key}" aria-label="Quitar una unidad de ${escapeText(product.name)}, talle ${escapeText(item.size)}">−</button><span>${item.quantity}</span><button type="button" data-inc="${key}" ${item.quantity>=product.variants[item.index].stock?"disabled":""} aria-label="Agregar una unidad de ${escapeText(product.name)}, talle ${escapeText(item.size)}">+</button></div></div></li>`;
    }).join("")}</ul>
    <p class="bag-total"><span>Total ilustrativo</span><strong>${money(bagTotal())}</strong></p>
    <p class="bag-note">Talles, precios y disponibilidad son de ejemplo. No se realiza ningún pago.</p>
    <button type="button" class="review-button" id="review-bag">Ver resumen de ejemplo <span aria-hidden="true">→</span></button>
    <div id="bag-result" class="bag-result" role="status" tabindex="-1" hidden></div>`;
}

function openBag(opener) {
  bagOpener = opener;
  renderBag();
  clearTimeout(rotationTimer)
  bagDialog.showModal();
  closeBag.focus();
}

filters.addEventListener("click", event => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activeCategory = button.dataset.filter;
  renderFilters();
  renderProducts();
  [...filters.children].find(btn=>btn.dataset.filter===activeCategory)?.focus()
});
for (const container of [productGrid,offers]) {
  container.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if (!button) return
    if (button.hasAttribute('data-view')) openProduct(button.dataset.view,button)
    if (button.hasAttribute('data-rotation')) setPaused(!paused)
    if (button.hasAttribute('data-slide')) showSlide(Number(button.dataset.slide))
    if (button.hasAttribute('data-step')) showSlide(slide+Number(button.dataset.step))
  })
}
productContent.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if (!button) return
  if (button.hasAttribute('data-photo')) showPhoto(button.dataset.photo)
  if (button.hasAttribute('data-tone')) chooseColor(Number(button.dataset.tone))
  if (button.hasAttribute('data-size')) selectSize(Number(button.dataset.size))
  if (button.hasAttribute('data-add')) addToBag()
  if (button.matches('.go-cart')) {
    productDialog.close()
    openBag(productOpener)
  }
})
closeProduct.addEventListener("click", () => productDialog.close());
productDialog.addEventListener("click", event => { if (event.target === productDialog) productDialog.close(); });
productDialog.addEventListener("close", () => { if (!bagDialog.open) productOpener?.focus() });
document.querySelectorAll("[data-open-bag]").forEach(button => button.addEventListener("click", () => openBag(button)));
closeBag.addEventListener("click", () => bagDialog.close());
bagDialog.addEventListener("click", event => { if (event.target === bagDialog) bagDialog.close(); });
bagDialog.addEventListener("close", () => bagOpener?.focus());
bagContent.addEventListener("click", event => {
  if (event.target.id === "back-to-collection") { bagDialog.close(); document.querySelector("#coleccion").scrollIntoView(); return; }
  const increase = event.target.closest("[data-inc]");
  const decrease = event.target.closest("[data-dec]");
  if (increase || decrease) {
    const key = increase?.dataset.inc || decrease.dataset.dec;
    const item = bag.get(key);
    if (!item) return;
    if (increase && item.quantity>=productById.get(item.id).variants[item.index].stock) return
    item.quantity += increase ? 1 : -1;
    if (item.quantity < 1) bag.delete(key);
    updateCount();

    renderBag();
    const target = [...bagContent.querySelectorAll(increase ? "[data-inc]" : "[data-dec]")].find(button => (increase ? button.dataset.inc : button.dataset.dec) === key);
    (target || closeBag).focus();
    return;
  }
  if (event.target.closest("#review-bag")) {
    const result = bagContent.querySelector("#bag-result");
    result.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = "Resumen de ejemplo";
    const lines = document.createElement("p");
    lines.textContent = [...bag.values()].map(item => `${item.quantity} × ${productById.get(item.id).name} (${variantLabel(item)})`).join(" · ");
    const total = document.createElement("p");
    total.textContent = `Total ilustrativo: ${money(bagTotal())}`;
    const note = document.createElement("small");
    note.textContent = "No se envió un pedido ni se hizo un pago. En una tienda real se confirmaría stock y precio final.";
    result.append(title, lines, total, note);
    result.hidden = false;
    result.focus();
  }
});

return {
  refresh:refreshCollection,
  close() {
    clearTimeout(rotationTimer)
    productDialog.close()
    bagDialog.close()
  }
}
})()
