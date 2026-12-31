// El catálogo solo necesita los campos públicos. La demo comparte origen con /pos/.
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const categoryCode = name => 'cat-'+encodeURIComponent(name)
const variantLabel = v => v.color+' · '+v.size

// Las fotos de campaña solo corresponden a las variantes de la colección de ejemplo.
function garmentPhotos(p,color) {
  const image=productImage(p.photo,'pos/') || 'logo.svg'
  if (!Number.isInteger(p.photo) || image==='logo.svg') return {image}
  const number=p.photo===1 && color==='Blanco' ? 12 : p.photo
  const alternate={17:'Negro',18:'Chocolate',19:'Camel'}[number]
  const file=number+(color===alternate?'-alt':'')+'.webp'
  return {image:'pos/assets/'+file,worn:'pos/assets/uso-'+file,back:'pos/assets/dorso-'+file}
}

function readCollection(source) {
  return source.filter(p=>!p.archived).map(p=>{
    const colors=[...new Set(p.variants.map(v=>v.color))]
    const photos=colors.map(color=>garmentPhotos(p,color))
    return {
      coverColor:({17:'Chocolate',18:'Arena',19:'Negro'})[p.photo],
      campaign:[17,18,19].includes(p.photo) ? p.photo : null,
      id:'LU-'+String(p.id).padStart(3,'0'),
      category:categoryCode(p.category),
      label:p.category,
      name:p.name,
      price:offerPrice(p),
      listPrice:p.price,
      promotion:p.promotion||0,
      image:photos[0].image,
      photos, colors,
      variants:p.variants.map(({color,size,stock})=>({color,size,stock}))
    }
  })
}
