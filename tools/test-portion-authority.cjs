const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const master=JSON.parse(fs.readFileSync('public-product-master.json','utf8'));const by=Object.fromEntries(master.products.map(p=>[p.id,p]));test('portion guidance mirrors and product pages',()=>{for(const name of ['data.json','catalog-public.json','product-master.json','assets/data/official-products.json','config/official-products.json']){const file=JSON.parse(fs.readFileSync(name,'utf8'));for(const p of file.products)if(by[p.id])assert.deepEqual(p.usage,by[p.id].usage,name+' '+p.id);}for(const p of master.products){const page=fs.readFileSync(p.page.split('/').pop(),'utf8');assert.ok(page.includes('少量食用'));assert.ok(p.usage.some(x=>x.includes('少量')));}assert.ok(by['guilu-gao'].usage.some(x=>x.includes('玻璃小彈珠')));assert.ok(by['guilu-drink-180'].storage.includes('開封後請儘速飲用完畢'));assert.ok(by['guilu-drink-180'].usage.some(x=>x.includes('選購 11 包')&&x.includes('11 天')));assert.ok(by['guilu-drink-30'].usage.some(x=>x.includes('選購 11 罐')&&x.includes('5 整天另 1 罐')));for(const path of ['product-er-zhen-bao.html','product-four-treasures.html'])assert.doesNotMatch(fs.readFileSync(path,'utf8'),/64天|64次|僅份量試算/,path);assert.ok(!fs.readFileSync('faq.html','utf8').includes('初次可從半匙開始'));for(const path of ['faq.html','ai-answers.json','partner-catalog.json'])assert.doesNotMatch(fs.readFileSync(path,'utf8'),/64\s*[天次]/,path);});

test('do not promote a time window after opening and distinguish label servings',()=>{for(const path of ['faq.html','guide.html','product-guilu-drink-180cc.html','public-product-master.json','geo-data.json','ai-answers.json'])assert.doesNotMatch(fs.readFileSync(path,'utf8'),/當日分兩次|每包分兩次|共22次/,path);const fa=fs.readFileSync('faq.html','utf8');assert.match(fa,/id="faq-product-portions"/);assert.match(fa,/選購 11 包，以每天 1 包換算，可喝 11 天/);assert.match(fa,/每罐 25 份；這是標示換算，不是建議食用量/);assert.match(fs.readFileSync('product-luerong-fen.html','utf8'),/每罐 25 份；這是標示換算，不是建議食用量/);const ai=JSON.parse(fs.readFileSync('ai-answers.json','utf8'));assert.ok(ai.answers.some(a=>a.id==='product-portion-examples'&&a.answer.includes('每罐 25 份')));});

test('portion links find the expanded answer in Use and Storage, with no script needed',()=>{
 const faq=fs.readFileSync('faq.html','utf8');
 const use=faq.match(/<section class="faq-topic" id="faq-topic-2">[\s\S]*?<\/section>/)?.[0];
 assert.ok(use);
 assert.match(use,/<details id="faq-product-portions" open>/);
 assert.equal((faq.match(/id="faq-product-portions"/g)||[]).length,1);
 assert.equal((faq.match(/href="#faq-product-portions"/g)||[]).length,1,"FAQ only needs one on-page portion shortcut");
 assert.match(faq,/<a href="#faq-product-portions"><span>份量試算<\/span>/);
 for(const path of ['guide.html','choose.html'])assert.match(fs.readFileSync(path,'utf8'),/href="faq\.html#faq-product-portions"/,path);
});

test('opening reminders belong once in storage, never duplicated in usage or visual copy',()=>{
const warnings={'guilu-drink-30':'開罐後請儘速飲用完畢','guilu-drink-180':'開封後請儘速飲用完畢'};
const graph=JSON.parse(fs.readFileSync('geo-data.json','utf8'))['@graph'].flatMap(n=>n['@type']==='ItemList'?n.itemListElement.map(a=>a.item):[n]);
for(const [id,warning] of Object.entries(warnings)){
  for(const name of ['public-product-master.json','data.json','catalog-public.json','product-master.json','assets/data/official-products.json','config/official-products.json']){
    const item=JSON.parse(fs.readFileSync(name,'utf8')).products.find(p=>p.id===id);
    assert.equal(item.storage.filter(x=>x===warning).length,1,name);
    assert.deepEqual(item.storage,by[id].storage,name);
    assert.ok(!item.usage.includes(warning),name);
  }
  const page=fs.readFileSync(by[id].page.split('/').pop(),'utf8');
  const doc=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const visible=page.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'');
  assert.equal(visible.split(warning).length-1,1,id);
  assert.ok(doc.additionalProperty.find(p=>p.name==='保存').value.includes(warning));
  assert.ok(!doc.additionalProperty.find(p=>p.name==='一般使用').value.includes(warning));
  const geoItem=graph.find(p=>p?.sku===id);
  assert.ok(geoItem.additionalProperty.find(p=>p.name==='保存方式').value.includes(warning));
  assert.ok(!geoItem.additionalProperty.find(p=>p.name==='一般使用方式').value.includes(warning));
}
assert.match(fs.readFileSync('faq.html','utf8'),/開封後請儘速飲用完畢/);
});
