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

function photosFor(product) {
  return ['Prenda','Ampliación','Detalle'].map(label=>({
    src:product.image, alt:product.name+' · '+label, label
  }))
}

function optionsFor(product) {
  return product.variants.map((v,i)=>`<option value="${i}" ${v.stock?'':'disabled'}>${escapeText(variantLabel(v))}${v.stock===0?' · Agotado':v.stock===1?' · Última unidad':''}</option>`).join('')
}

function selection(product,selector) {
  const out = product.variants.every(v=>!v.stock)
  return `<label for="${selector}">Color y talle</label>
    <select id="${selector}" required ${out?'disabled':''}><option value="">${out?'Sin stock':'Elegí color y talle'}</option>${optionsFor(product)}</select>
    <button type="button" class="add-button" data-add="${product.id}" ${out?'disabled':''}>
      <span class="add-label">${out?'Agotado':addLabel(product.id)}</span><span class="add-icon" aria-hidden="true">${out?'':'+'}</span>
    </button>`
}

function refreshCollection() {
  products=readCollection()
  productById=new Map(products.map(p=>[p.id,p]))
  const labels=[...new Set(products.map(p=>p.label))]
  categories=[{id:'todos',label:'Todo'},...labels.map(label=>({id:categoryCode(label),label}))]
  if (!categories.some(c=>c.id===activeCategory)) activeCategory='todos'
  document.querySelector('#collection-size').textContent=String(products.length).padStart(2,'0')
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
  if (changed) showUpdate('Actualizamos tu bolso porque cambió el catálogo. Revisá el total.')
}

function showUpdate(message) {
  actionStatus.textContent=message
  const notice=document.querySelector('#catalog-message')
  notice.textContent=message
  if (bagDialog.open) bagContent.querySelector('.bag-note, .bag-empty span').textContent=message
}

function quantityFor(id) {
  return [...bag.values()].filter(item => item.id === id).reduce((total, item) => total + item.quantity, 0);
}

function addLabel(id) {
  return quantityFor(id) ? "Agregar otro" : "Agregar al bolso";
}

function syncAddButtons(id) {
  document.querySelectorAll(`[data-add="${id}"]`).forEach(button => {
    button.querySelector(".add-label").textContent = addLabel(id);
    button.querySelector(".add-icon").textContent = "+";
  });
}

function flashAdded(button, id) {
  if (!button) return;
  clearTimeout(button.feedbackTimer);
  button.classList.remove("is-added");
  void button.offsetWidth;
  button.classList.add("is-added");
  button.querySelector(".add-label").textContent = "¡Agregado al bolso!";
  button.querySelector(".add-icon").textContent = "✓";
  button.feedbackTimer = setTimeout(() => {
    if (!button.isConnected) return;
    button.classList.remove("is-added");
    button.querySelector(".add-label").textContent = addLabel(id);
    button.querySelector(".add-icon").textContent = "+";
  }, 1500);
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

function renderProducts() {
  const visible = products.filter(product => activeCategory === "todos" || product.category === activeCategory);
  productCount.textContent = `${visible.length} ${visible.length === 1 ? "artículo" : "artículos"}`;
  productGrid.innerHTML = visible.map(p=>`
    <article class="product-card">
      <button type="button" class="product-image" data-view="${p.id}" aria-label="Ver ficha de ${escapeText(p.name)}">
        <img src="${p.image}" alt="" loading="lazy"><span class="product-code">${p.id}</span>
        <span class="product-view-hint">Ver prenda y detalles <span aria-hidden="true">↗</span></span>
      </button>
      <div class="product-info"><p class="product-label">${escapeText(p.label)}</p>
        <div class="product-name-row"><h3><button type="button" class="product-name-button" data-view="${p.id}">${escapeText(p.name)}</button></h3><strong>${money(p.price)}</strong></div>
        <p class="product-color">Color: ${escapeText(p.colors)}</p>
        ${selection(p,'size-'+p.id)}
      </div>
    </article>`).join('') || '<p>No hay productos para mostrar.</p>'
}

function addToBag(id, selector, button) {
  const product=productById.get(id)
  if (!product || !selector.reportValidity() || !selector.value) return
  const index=Number(selector.value)
  const variant=product.variants[index]
  const code=id+'|'+index
  const item=bag.get(code) || {id,index,name:product.name,price:product.price,size:variant.size,color:variant.color,quantity:0}
  if (item.quantity>=variant.stock) {
    selector.setCustomValidity('Ya agregaste todas las unidades disponibles de esta variante.')
    selector.reportValidity()
    selector.setCustomValidity('')
    return
  }
  item.quantity++
  bag.set(code,item)
  updateCount()
  actionStatus.textContent=product.name+', '+variantLabel(item)+', agregado al bolso.'
  selector.value=''
  syncAddButtons(id)
  flashAdded(button,id)
}

function openProduct(id, opener) {
  const product = productById.get(id);
  if (!product) return;
  productOpener = opener;
  const photos = photosFor(product);
  productContent.innerHTML = `
    <div class="detail-layout">
      <div class="detail-gallery">
        <figure><img id="detail-main-image" src="${photos[0].src}" alt="${escapeText(photos[0].alt)}" width="760" height="1013"><figcaption id="detail-caption">${photos[0].label} · 1 de 3</figcaption></figure>
        <div class="detail-thumbs" role="group" aria-label="Fotos de ${escapeText(product.name)}">${photos.map((photo, index) => `<button type="button" data-photo="${index}" aria-label="Ver foto ${index + 1}: ${photo.label}" aria-pressed="${index === 0}"><img src="${photo.src}" alt="" loading="lazy"><span>${photo.label}</span></button>`).join("")}</div>
      </div>
      <div class="detail-info"><p class="eyebrow">${escapeText(product.label)} / ${product.id}</p>
        <h2 id="product-dialog-title">${escapeText(product.name)}</h2>
        <strong class="detail-price">${money(product.price)}</strong>
        <p class="detail-color">Color: ${escapeText(product.colors)}</p>
        ${selection(product,'detail-size')}
        <p class="detail-note">Producto, precio y disponibilidad ilustrativos. El bolso es una simulación.</p>
      </div>
    </div>`
  if (!productDialog.open) productDialog.showModal()
  closeProduct.focus();
}

function renderBag() {
  if (!bag.size) {
    bagContent.innerHTML = `<div class="bag-empty"><p>Tu bolso está vacío.</p><span>Elegí una prenda y su talle para empezar.</span><button type="button" id="back-to-collection">Ver colección</button></div>`;
    return;
  }
  bagContent.innerHTML = `
    <ul class="bag-items">${[...bag].map(([key, item]) => {
      const product = productById.get(item.id);
      return `<li><img src="${product.image}" alt="" width="76" height="90"><div class="bag-item-info"><strong>${escapeText(product.name)}</strong><span>Color ${escapeText(item.color)} · Talle ${escapeText(item.size)}</span><small>${money(product.price)} c/u</small></div><div class="bag-item-actions"><strong>${money(product.price * item.quantity)}</strong><div class="quantity"><button type="button" data-dec="${key}" aria-label="Quitar una unidad de ${escapeText(product.name)}, talle ${escapeText(item.size)}">−</button><span>${item.quantity}</span><button type="button" data-inc="${key}" ${item.quantity>=product.variants[item.index].stock?"disabled":""} aria-label="Agregar una unidad de ${escapeText(product.name)}, talle ${escapeText(item.size)}">+</button></div></div></li>`;
    }).join("")}</ul>
    <p class="bag-total"><span>Total ilustrativo</span><strong>${money(bagTotal())}</strong></p>
    <p class="bag-note">Talles, precios y disponibilidad son de ejemplo. No se realiza ningún pago.</p>
    <button type="button" class="review-button" id="review-bag">Ver resumen de ejemplo <span aria-hidden="true">→</span></button>
    <div id="bag-result" class="bag-result" role="status" tabindex="-1" hidden></div>`;
}

function openBag(opener) {
  bagOpener = opener;
  renderBag();
  bagDialog.showModal();
  closeBag.focus();
}

refreshCollection()
window.addEventListener("storage", e=>{if(e.key===key || e.key===null) refreshCollection()})
window.addEventListener("pageshow", e=>{if(e.persisted) refreshCollection()})
filters.addEventListener("click", event => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activeCategory = button.dataset.filter;
  renderFilters();
  renderProducts();
  [...filters.children].find(btn=>btn.dataset.filter===activeCategory)?.focus()
});
productGrid.addEventListener("click", event => {
  const view = event.target.closest("[data-view]");
  if (view) { openProduct(view.dataset.view, view); return; }
  const button = event.target.closest("[data-add]");
  if (button) addToBag(button.dataset.add, button.closest(".product-info").querySelector("select"), button);
});
productContent.addEventListener("click", event => {
  const photoButton = event.target.closest("[data-photo]");
  if (photoButton) {
    const product = productById.get(productContent.querySelector("[data-add]").dataset.add);
    const photos = photosFor(product);
    const index = Number(photoButton.dataset.photo);
    productContent.querySelector("#detail-main-image").dataset.zoom=index
    productContent.querySelector("#detail-main-image").src = photos[index].src;
    productContent.querySelector("#detail-main-image").alt = photos[index].alt;
    productContent.querySelector("#detail-caption").textContent = `${photos[index].label} · ${index + 1} de 3`;
    productContent.querySelectorAll("[data-photo]").forEach(button => button.setAttribute("aria-pressed", String(button === photoButton)));
    return;
  }
  const addButton = event.target.closest("[data-add]");
  if (addButton) addToBag(addButton.dataset.add, productContent.querySelector("#detail-size"), addButton);
});
closeProduct.addEventListener("click", () => productDialog.close());
productDialog.addEventListener("click", event => { if (event.target === productDialog) productDialog.close(); });
productDialog.addEventListener("close", () => productOpener?.focus());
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
    syncAddButtons(item.id);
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
