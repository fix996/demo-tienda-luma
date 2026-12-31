import {readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {runInNewContext,Script} from 'node:vm'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../dist/',import.meta.url))
const source=path=>readFileSync(join(root,path),'utf8')
const html=source('index.html')
const pos=source('pos/index.html')
for (const [prefix,page] of [['',html],['pos/',pos]]) {
  for (const [,asset] of page.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|webp|svg|jpg))(?:\?[^"]*)?"/g)) {
    const file=prefix+asset
    assert(statSync(join(root,file)).size>0)
    if (/\.js$/.test(asset)) new Script(source(file),{filename:file})
  }
}
assert(html.includes('href="#tienda"') && html.includes('href="#pos"'))
assert(!html.includes('target="_blank"'))
assert(pos.includes('location.replace('))
assert(html.includes('No se realizan compras'))
const shared=source('pos/catalog.js')
let value
const localStorage={getItem:()=>value}
function read() {
  return runInNewContext(shared+'\n'+source('products.js')+'\nreadCollection(value ? JSON.parse(value).products : initialProducts())', {value})
}
const sample=runInNewContext(shared+'\ninitialProducts()')
const products=read()
assert.equal(products.length,19)
assert.equal(new Set(products.map(p=>p.id)).size,products.length)
for (const [index,p] of products.entries()) {
  assert.equal(p.name,sample[index].name)
  assert.equal(p.listPrice,sample[index].price)
  assert.equal(p.price,Math.round(p.listPrice*(100-p.promotion)/100))
  if (p.campaign) {
    for (const prefix of ['editorial','oferta']) {
      const path=join(root,'assets',prefix+'-'+p.campaign+'.webp')
      assert(statSync(path).size>0)
    }
  }
  for (const photo of p.photos) {
    assert(photo.worn && photo.back && photo.image)
    for (const file of Object.values(photo)) assert(statSync(join(root,file)).size>0)
  }
  assert(statSync(join(root,p.image)).size>0)
  assert.deepEqual(JSON.parse(JSON.stringify(p.variants)),JSON.parse(JSON.stringify(sample[index].variants)))
  assert(!('cost' in p))
}
assert.equal(products.filter(p=>p.promotion===30).length,3)
assert.equal(products[16].price,62930)
const legacy=sample.slice(0,16)
legacy.push({...sample[0],id:17,photo:null,name:'Personalizada'})
const migrated=runInNewContext(shared+'\naddSeason({products:legacy})',{legacy})
assert.equal(migrated.products.length,20)
assert.equal(new Set(migrated.products.map(p=>p.id)).size,20)
assert.equal(migrated.products[16].name,'Personalizada')
sample[1].archived=true
sample[0].price=14100
sample[0].variants[0].stock=0
sample[0].photo='" onerror="alert(1)'
value=JSON.stringify({products:sample})
const updated=read()
assert.equal(updated.length,18)
assert(!updated.some(p=>p.id===products[1].id))
assert.equal(updated[0].price,11985)
assert.equal(updated[0].variants[0].stock,0)
assert.equal(updated[0].image,'logo.svg')
console.log('OK · catálogo, 19 prendas, fotos de uso y ofertas, talles, precios, stock, bajas y recursos de ambas páginas')
