const key = 'mnw-luma-pos-v1'
// Catálogo de ejemplo compartido entre la tienda y la caja.
function productImage(value,base='') {
  if (Number.isInteger(value) && value>=1 && value<=16) return base+'assets/'+value+'.webp'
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
    ['Gorro Tejido','Accesorios','Bordó',10800]
  ]
  const products = models.map(([name,category,color,price], i) => {
    const sizes = category === 'Accesorios' ? ['Único'] :
      ['Pantalones','Polleras'].includes(category) ? ['36','38','40','42','44'] : ['S','M','L','XL']
    const variants = sizes.map((size,j) => ({size,color,stock: 1+(i*5+j*3+2)%8}))
    if (i === 0) variants.push({size:'M', color:'Blanco', stock:2})
    if (i === 9) variants[0].stock = 0
    if (i === 15) variants[0].stock = 0
    const cost = i === 11 ? 13000 : Math.round(price*0.52)
    return {id:i+1, name, category, price, cost, variants, photo:i+1}
  })
  return products
}
