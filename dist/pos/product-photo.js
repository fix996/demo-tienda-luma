// Se guarda una vista reducida sin el archivo original ni sus metadatos.
async function preparePhoto(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024)
    throw Error('Usá una imagen JPG, PNG o WebP de hasta 10 MB.')
  const bitmap=await createImageBitmap(file)
  try {
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,760/Math.max(bitmap.width,bitmap.height))
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#f4f3ef'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    for (const quality of [.87,.72,.55]) {
      const result=canvas.toDataURL('image/webp',quality)
      if (result.length<=240000 && productImage(result)) return result
    }
    throw Error('La foto ocupa demasiado espacio. Probá una más chica.')
  } finally {
    bitmap.close()
  }
}

function setupPhoto(product) {
  const fileInput=$('#photoInput')
  const picker=$('#pickPhoto')
  const remove=$('#clearPhoto')
  const message=$('#photoFeedback')
  const preview=$('#photoPreview')
  const save=$('dialog .primary')
  let image=product?.photo??null
  function refresh() {
    preview.innerHTML=photo({photo:image})
    picker.textContent=image?'Cambiar foto':'Elegir foto'
    remove.hidden=!image
  }
  refresh()
  picker.onclick=()=>fileInput.click()
  remove.onclick=()=>{
    image=null
    message.textContent=''
    refresh()
  }
  fileInput.onchange=async()=>{
    const file=fileInput.files[0]
    if (!file) return
    picker.disabled=remove.disabled=save.disabled=true
    message.textContent='Preparando imagen…'
    try {
      image=await preparePhoto(file)
      refresh()
      message.textContent='Foto lista para guardar.'
    } catch(error) {
      message.textContent=error.name==='Error'?error.message:'No pudimos leer esa imagen.'
    } finally {
      picker.disabled=remove.disabled=save.disabled=false
      fileInput.value=''
    }
  }
  return ()=>{
    if (save.disabled) throw Error('Esperá a que termine de cargarse la foto.')
    return image
  }
}
