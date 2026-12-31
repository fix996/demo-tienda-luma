const key = 'mnw-luma-pos-v1'
const offerPrice = p => Math.max(1,Math.round(p.price*(100-(p.promotion||0))/100))
const launchOffers = {1:15, 2:20, 5:15, 6:20, 8:15, 14:20, 17:30, 18:30, 19:30}
// Catálogo de ejemplo compartido entre la tienda y la caja.
function productImage(value,base='') {
  if (Number.isInteger(value) && value>=1 && value<=19) return base+'assets/'+value+'.webp'
  if (typeof value==='string' && /^data:image\/(?:jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(value)) return value
  return ''
}
function initialProducts() {
  const models = [
    ['Remera Oversize','Remeras','Lila',18500],
    ['Jean Straight','Pantalones','Azul',42000],
    ['Buzo Hoodie','Buzos','Negro',36500],
    ['Gorra Classic','Accesorios','Beige',14900],
    ['Camisa Rayada','Camisas','Celeste',32000],
    ['Pantalón Cargo','Pantalones','Verde oliva',38900],
    ['Musculosa Rib','Remeras','Crudo',12500],
    ['Campera Denim','Abrigos','Azul',54500],
    ['Sweater Soft','Buzos','Manteca',28900],
    ['Pollera Plisada','Polleras','Negro',23500],
    ['Cartera Roma','Accesorios','Suela',31500],
    ['Remera Basic','Remeras','Blanco',20000],
    ['Short Relax','Pantalones','Arena',21500],
    ['Jean Wide Leg','Pantalones','Índigo',46000],
    ['Buzo con cierre','Buzos','Rosa',35500],
    ['Gorro Tejido','Accesorios','Bordó',10800],
    ['Campera Siena','Abrigos','Chocolate',89900],
    ['Blazer Roma','Abrigos','Arena',78500],
    ['Tapado Norte','Abrigos','Negro',126000]
  ]
  const products = models.map(([name,category,color,price], i) => {
    const sizes = category === 'Accesorios' ? ['Único'] :
      ['Pantalones','Polleras'].includes(category) ? ['36','38','40','42','44'] : ['S','M','L','XL']
    const variants = sizes.map((size,j) => ({size,color,stock: 1+(i*5+j*3+2)%8}))
    if (i === 0) variants.push({size:'M', color:'Blanco', stock:2})
    if (i === 9) variants[0].stock = 0
    if (i === 15) variants[0].stock = 0
    const secondColor=['Negro','Chocolate','Camel'][i-16]
    if (secondColor) variants.push(...sizes.map((size,j)=>({size,color:secondColor,stock:j+2})))
    const cost = i === 11 ? 13000 : Math.round(price*0.52)
    return {id:i+1, name, category, price, cost, variants, photo:i+1, promotion:launchOffers[i+1]||0}
  })
  return products
}

// Las demos previas pueden tener prendas creadas por el usuario desde LU-017.
function addSeason(data) {
  if (data.lumaSeason) return data
  const products=data.products.map(p=>{
    if (!launchOffers[p.id] || p.photo!==p.id || p.promotion!==undefined) return p
    return {...p,promotion:launchOffers[p.id]}
  })
  let nextId=products.reduce((max,p)=>Math.max(max,p.id),0)
  const arrivals=initialProducts().slice(16)
  for (const item of arrivals) {
    if (products.some(p=>p.photo===item.photo)) continue
    products.push({...item,id:++nextId})
  }
  return {...data,products,lumaSeason:true}
}
