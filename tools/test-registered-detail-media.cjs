'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},location:{href:'https://ts15825868.github.io/xianjiawei/product-guilu-gao.html',pathname:'/xianjiawei/product-guilu-gao.html'},URL,document:{readyState:'loading',addEventListener(){}}};
vm.createContext(context);
for(const file of ['site-product-media-authority.js','site-product-image-safety.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
const safety=context.window.XJWProductImageSafety;
for(const product of Object.values(context.window.XJW_PRODUCT_MEDIA_AUTHORITY.products)){
 for(const detail of product.detailImages){
  assert.equal(safety.match(detail),'','registered detail must not be rewritten');
  assert.equal(safety.match(new URL(detail+'?v=verification',context.location.href).href),'','cache query cannot retire registered details');
 }
}
// All CURRENTLY PUBLIC partner detail photos must remain untouched by the legacy main-image repair layer.
const catalog=JSON.parse(fs.readFileSync('partner-catalog.json','utf8'));
for(const item of catalog.products.filter(x=>x.public===true&&x.image&&Array.isArray(x.detailImages)&&x.detailImages.length)){
 const registered=context.window.XJW_PRODUCT_MEDIA_AUTHORITY.detailImages(item.id);
 const main=context.window.XJW_PRODUCT_MEDIA_AUTHORITY.mainImage(item.id);
 assert(!main || main===item.image.split('?')[0],item.id+' main must agree with latest partner catalog');
 for(const file of item.detailImages){
  assert(registered.includes(file),item.id+' detail is not registered: '+file);
  assert(fs.existsSync(file),item.id+' detail file missing: '+file);
  assert.equal(safety.match(file),'',item.id+' detail must not become a main image');
  assert.equal(safety.match(new URL(file+'?v=20261016',context.location.href).href),'',item.id+' query version must remain detail');
 }
}
assert.equal(safety.match('images/guilu-gao.jpg'),'gao','legacy unregistered photo still maps to official main');
assert.equal(safety.match('images/dm-final/01_guilu-gao-100g-dm.jpg'),'','detail DM remains intact');
console.log('PASS: public partner and own-product details survive image safety; latest catalog retains main authority');


// The selected catalog identity wins even when body copy mentions another product.
const fakeModal=(id,title,copy)=>({dataset:id===null?{}:{productId:id},textContent:copy,querySelector:selector=>selector==='#product-modal-title'?{textContent:title}:null});
assert.equal(safety.keyFromModal(fakeModal('guilu-drink-180','龜鹿飲180cc鋁袋','亦有30cc玻璃罐')),'drink180');
assert.equal(safety.keyFromModal(fakeModal('guilu-gao','龜鹿膏','搭配鹿茸粉或30cc')),'gao');
assert.equal(safety.keyFromModal(fakeModal('guilu-vitality','龜鹿活力飲（葡萄糖胺）','30cc與龜鹿膏')),'','partner product must never be replaced by a core product');
assert.equal(safety.keyFromModal(fakeModal(null,'龜鹿飲 180cc 鋁袋','亦有30cc')),'drink180','cached markup uses the title only');
assert.equal(safety.keyFromModal(fakeModal(null,'二珍寶精華膏湯塊','龜鹿湯塊 30cc')),'','unknown legacy heading cannot select a core product');
assert.equal(safety.keyFromModal(fakeModal('future-product','龜鹿膏','龜鹿膏')),'','unknown explicit identity never falls back to the title');
assert.equal(safety.keyFromModal(fakeModal('constructor','龜鹿膏','龜鹿膏')),'','prototype keys cannot be product identities');
