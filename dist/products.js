// El catálogo solo necesita los campos públicos. La demo comparte origen con /pos/.
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const categoryCode = name => 'cat-'+encodeURIComponent(name)
const variantLabel = v => v.color+' · '+v.size

function readCollection() {
  let source
  try {
    const raw = localStorage.getItem(key)
    source = raw && JSON.parse(raw).products
  } catch {
    document.querySelector('#action-status').textContent='Catálogo ilustrativo sin almacenamiento disponible.'
  }
  if (!Array.isArray(source)) source=initialProducts()
  return source.filter(p=>!p.archived).map(p=>({
    id:'LU-'+String(p.id).padStart(3,'0'),
    category:categoryCode(p.category),
    label:p.category,
    name:p.name,
    price:p.price,
    image:productImage(p.photo,'pos/') || 'logo.svg',
    colors:[...new Set(p.variants.map(v=>v.color))].join(', '),
    variants:p.variants.map(({color,size,stock})=>({color,size,stock}))
  }))
}
