const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {buildKnowledge,answer,conversationalAnswer,publicPage,HELP,LINE_AI,LINE_TRIAL,salesFor,searchKnowledge}=require("../site-concierge.js");
const json=n=>JSON.parse(fs.readFileSync(n,"utf8"));
const master=json("public-product-master.json"), faq=json("ai-answers.json"), partners=json("partner-catalog.json");
const k=buildKnowledge(master,faq,partners);
const ask=(q,context="")=>answer(k,"",context,q);
test("only current four own and seven eligible public partner pages; no internal products or data",()=>{
  assert.equal(k.products.filter(p=>p.own).length,4);
  assert.equal(k.products.filter(p=>!p.own).length,7);
  assert.equal(new Set(k.products.map(p=>p.page)).size,k.products.length);
  for(const p of k.products){assert.match(p.page,/^product-[a-z0-9-]+\.html$/);assert.ok(fs.existsSync(p.page));assert.ok(!("price" in p));assert.ok(!("sourceFiles" in p));}
  assert.ok(!k.products.some(p=>p.name.includes("柒玄茶")||p.name.includes("龜鹿二仙丸")));
});
test("context, explicit product switch, and current ingredients",()=>{
  assert.match(answer(k,"ingredients","guilu-gao").text,/鹿角萃取物、龜板萃取物、枸杞、紅棗、黃耆、粉光蔘/);
  assert.match(ask("成分是什麼","guilu-drink-30").title,/30cc/);
  assert.match(ask("四珍寶成分","guilu-gao").text,/葡萄糖胺、鯊魚軟骨素/);
  assert.match(ask("鹿茸粉成分","guilu-gao").title,/鹿茸粉/);
  assert.doesNotMatch(ask("龜鹿膠成分","guilu-gao").text,/鹿角萃取物/);
  assert.match(ask("龜鹿飲成分").title,/先選擇/);
});
test("current use and distinguish sizes; no misleading microwave instruction",()=>{
  assert.match(ask("龜鹿飲30cc怎麼喝").text,/每日 1～2 罐/);
  assert.match(ask("龜鹿飲180cc怎麼喝").text,/每日一包/);
  assert.match(ask("180cc可以微波嗎").text,/不可直接放入微波爐/);
  assert.match(ask("龜鹿膏怎麼吃").text,/100～300mL/);
  assert.match(ask("鹿茸粉怎麼吃").text,/溫開水、牛奶、豆漿/);
  assert.match(ask("龜鹿飲180cc開封怎麼保存").text,/儘速飲用完畢/);
});
test("comparison and exact trial offer",()=>{
  assert.match(ask("30cc和180cc差在哪").title,/容量與包裝/);
  assert.match(ask("龜鹿膏跟龜鹿飲差在哪").title,/龜鹿膏與龜鹿飲/);
  const t=ask("我要試喝");
  assert.match(t.text,/3罐免費/);assert.match(t.text,/60元/);assert.match(t.text,/100元/);assert.match(t.text,/不使用貨到付款/);
  assert.equal(t.links[0].href,"trial.html");assert.equal(t.links[0].label,"看運費與申請試喝");
});
test("prices and actual order not quoted or submitted; human link exact",()=>{
  for(const q of ["龜鹿膏多少錢","有沒有庫存","我的訂單在哪裡","退貨退款","付款方式","電話地址","驗證碼"]){
    const a=ask(q);assert.ok(a.links.some(x=>x.href===HELP));assert.doesNotMatch(a.text,/1500|1800|9600|已下單|已完成付款/);
  }
  assert.equal(ask("找客服").links[0].href,HELP);
  assert.equal(HELP,"https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("找客服"));
});
test("medical and urgent requests are not direct recommendations",()=>{
  for(const q of ["糖尿病可以喝龜鹿飲嗎","吃西藥龜鹿膏怎麼吃","四珍寶改善關節炎嗎","龜鹿粉寵物怎麼吃","小孩適合嗎","懷孕可以試喝嗎"]){assert.match(ask(q).title,/個人適用性/);assert.doesNotMatch(ask(q).text,/每日|每次|克|罐/);}
  assert.match(ask("胸痛可以喝嗎").text,/119/);
});
test("delivery scope and fallback",()=>{
  assert.match(ask("龜鹿飲30cc多久出貨").text,/5～7個工作天/);
  assert.doesNotMatch(ask("鹿茸粉多久出貨").text,/5～7/);
  const x=ask("<img src=x onerror=alert(1)>");assert.equal(x.title,"讓專人協助您");assert.doesNotMatch(x.text,/onerror/);
});
test("malformed/missing authorities fail closed; only same public page routes",()=>{
  const empty=buildKnowledge({products:master.products},null,{products:[{id:"bad",name:"bad",public:true,page:"https://evil.example/product-bad.html",size:"1g"}]});
  assert.equal(empty.products.length,0);
  assert.doesNotMatch(answer(empty,"trial","").text,/3罐|60元/);assert.equal(answer(empty,"trial","").links[0].href,"trial.html");
  assert.equal(publicPage("product-guilu-gao.html"),"product-guilu-gao.html");
  for(const x of ["javascript:alert(1)","../product-guilu-gao.html","https://evil.example/product-guilu-gao.html","product-guilu-gao.html?x=1"])assert.equal(publicPage(x),null);
});
test("site integration is async, on-demand and no input persistence/external API",()=>{
  const s=fs.readFileSync("site-concierge.js","utf8"), boot=fs.readFileSync("site.js","utf8");
  assert.match(boot,/concierge\.async = true/);
  assert.match(boot,/site-concierge\.js\?v=20270102-intent-1/);
  assert.match(s,/name:"public-product-master\.json"/);
  assert.doesNotMatch(s,/localStorage|sessionStorage|sendBeacon|api\.openai\.com|eval\(/);
  assert.match(s,/textContent=a\.text/);
  assert.match(s,/不傳送或儲存/);
});

test("concierge entry never overlays existing site text or the floating LINE button",()=>{
  const source=fs.readFileSync("site-concierge.js","utf8");
  assert.match(source,/#xjw-concierge-launcher\{position:static/);
  assert.match(source,/#xjw-concierge-entry\{position:static/);
  assert.match(source,/header\.insertAdjacentElement\("afterend",entry\)/);
});

test("iOS compact viewport has scrolling conversation and fixed composer",()=>{
  const source=fs.readFileSync("site-concierge.js","utf8");
  assert.match(source,/height:var\(--xjwc-viewport-height,100dvh\);max-height:none/);
  assert.match(source,/visualViewport/);
  assert.match(source,/\.xjwc-main\{overflow:auto/);
  assert.match(source,/<section class="xjwc-overlay xjwc-reader"/);
  assert.match(source,/\.xjwc-form\{flex:none/);
});

test("multi-turn name, follow-ups, switch, ambiguity and approved photos",()=>{
  let current="";
  const turn=q=>{const a=conversationalAnswer(k,current,"",q);current=a.contextId;return a;};
  assert.equal(turn("龜鹿膏").contextId,"guilu-gao");
  assert.match(turn("怎麼吃").text,/100～300mL/);
  assert.match(turn("多少錢").title,/價格及購買/);
  assert.equal(turn("還有哪些").cards.length,4);
  assert.deepEqual(turn("龜鹿飲").choices,["guilu-drink-30","guilu-drink-180"]);
  assert.equal(turn("180cc").contextId,"guilu-drink-180");
  assert.match(turn("那怎麼喝呢").text,/每日一包/);
  assert.match(turn("可以試喝嗎").text,/3罐免費/);
  assert.equal(turn("鹿容粉").contextId,"luerong-fen");
  assert.match(turn("那怎麼保存呢").title,/鹿茸粉/);
  assert.equal(turn("龜鹿膠成分").contextId,"");
  assert.match(turn("糖尿病可以吃龜鹿高嗎").title,/個人適用性/);
  assert.equal(turn("退款").cards.length,0);
  for(const p of k.products){assert.ok(fs.existsSync(p.image),p.id);const page=fs.readFileSync(p.page,"utf8");assert.ok(page.includes(p.image),p.id+" mismatched image");}
});

test("approved FAQ aliases and purchase / trial AI entry, never submit or store customer data",()=>{
 const extended=buildKnowledge(master,faq,partners,[{id:"public-faq-1",question:"仙加味的商品都是自行製造嗎？",text:"不是。仙加味提供自有商品，也有委託專業廠商製造及精選原廠商品。",aliases:[]},{id:"public-faq-2",question:"龜鹿膏可以跟湯一起煮嗎？",text:"可以。煮排骨湯或雞湯時，可以加龜鹿膏同鍋煮。",aliases:[]}]);
 const q=(text,ctx="")=>conversationalAnswer(extended,ctx,"",text);
 assert.match(q("仙加味的商品都是自行製造嗎？").text,/委託專業廠商/);
 assert.match(q("龜鹿飲11罐可以喝多久").text,/11/);
 assert.match(q("怎麼煮","guilu-gao").text,/排骨湯或雞湯/);
 assert.ok(q("我要買","guilu-gao").links.some(l=>decodeURIComponent(l.href.split("?")[1])==="龜鹿膏怎麼買"));
 assert.ok(q("我要買").links.some(l=>l.href===LINE_AI));
 assert.ok(q("可以試喝嗎").links.some(l=>l.href===LINE_TRIAL));
 assert.ok(q("退款").links.some(l=>l.href===HELP));
 assert.equal(LINE_AI,"https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("訂購與試喝"));
 assert.equal(LINE_TRIAL,"https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("申請試喝"));
});

test("small approved mascot entry and ordinary conversation recovery",()=>{
 const source=fs.readFileSync("site-concierge.js","utf8");assert.match(source,/xjwc-entry-avatar/);assert.match(source,/width:34px;height:34px/);
 assert.equal(conversationalAnswer(k,"guilu-gao","","謝謝").contextId,"guilu-gao");
 assert.match(conversationalAnswer(k,"guilu-gao","","我想知道成份").text,/鹿角萃取物/);assert.match(conversationalAnswer(k,"guilu-gao","","吃").text,/100～300mL/);assert.match(conversationalAnswer(k,"guilu-gao","","錢").title,/價格及購買/);assert.equal(conversationalAnswer(k,"guilu-gao","","多少").clarify.length,2);
 const unknown=conversationalAnswer(k,"guilu-gao","","你們有其他不知名選項嗎");
 assert.match(unknown.title,/先確認/);assert.equal(unknown.contextId,"");assert.ok(unknown.clarify.length>=4);assert.ok(unknown.links.some(l=>l.href===HELP));
 assert.equal(conversationalAnswer(k,"guilu-gao","","糖尿病可以吃什麼").clarify,undefined);
});

test("inline official reading and quick overlay keep scroll and source scope",()=>{
 const source=fs.readFileSync("site-concierge.js","utf8");
 assert.match(source,/readerPages=new Set/);assert.match(source,/u.origin!==base.origin/);assert.match(source,/new root.DOMParser/);assert.match(source,/body.textContent=info.text/);assert.match(source,/另開完整官網頁面/);assert.doesNotMatch(source,/menu.scrollIntoView|scrollLatest\(/);assert.match(source,/mainPane.inert=true/);const router=fs.readFileSync("site-media-modal-final-v20260814.js","utf8");assert.ok(router.includes("anchor.closest('#xjw-concierge')"));assert.ok(router.includes("target.closest('#xjw-concierge')"));
});

test("LINE handoff uses only recognized public product and explicit intent",()=>{
 const commands={"guilu-gao":"龜鹿膏","guilu-drink-30":"龜鹿飲30cc玻璃罐","guilu-drink-180":"龜鹿飲180cc鋁袋","luerong-fen":"鹿茸粉"};
 for(const [id,name] of Object.entries(commands)){
   const p=k.products.find(x=>x.id===id);for(const buy of [true,false])assert.equal(decodeURIComponent(salesFor(p,buy).href.split("?")[1]),name+(buy?"怎麼買":"多少錢"));
   assert.equal(conversationalAnswer(k,id,"price","").links[0].href,salesFor(p).href);
   assert.equal(conversationalAnswer(k,"","",name+"多少錢").links[0].href,salesFor(p).href);
 }
 const ambiguous=conversationalAnswer(k,"luerong-fen","","龜鹿飲多少錢");assert.deepEqual(ambiguous.choices,["guilu-drink-30","guilu-drink-180"]);assert.equal(ambiguous.contextId,"");
 assert.equal(conversationalAnswer(k,"guilu-gao","","未知商品多少錢").links[0].href,LINE_AI);
 assert.equal(conversationalAnswer(k,"guilu-gao","","我的訂單付款").links[0].href,HELP);
 assert.equal(salesFor(k.products.find(x=>!x.own)).href,LINE_AI);
});

test("search covers public products, aliases, short keywords, and FAQ",()=>{assert.equal(searchKnowledge(k,"","products").products.length,11);assert.ok(searchKnowledge(k,"龟鹿高").products.some(p=>p.id==="guilu-gao"));assert.ok(searchKnowledge(k,"枸杞","products").products.some(p=>p.id==="guilu-gao"));assert.ok(searchKnowledge(k,"錢").topics.some(([id])=>id==="price"));assert.ok(searchKnowledge(k,"煮").topics.some(([id])=>id==="recipe"));assert.equal(searchKnowledge(k,"不可能存在搜尋字串").products.length,0);assert.equal(searchKnowledge(k,"錢","products").topics.length,0);});

test("recommendations use real product forms and never health claims",()=>{const a=conversationalAnswer(k,"","","幫我推薦");assert.equal(a.clarify.length,4);for(const [key,id] of [["recommend-portable","guilu-drink-30"],["recommend-home","guilu-drink-180"],["recommend-cook","guilu-gao"],["recommend-powder","luerong-fen"]]){const r=conversationalAnswer(k,"",key,"");assert.equal(r.contextId,id);assert.deepEqual(r.cards,[id]);assert.doesNotMatch(r.text,/治療|療效|改善/);}assert.match(conversationalAnswer(k,"","","糖尿病推薦").title,/個人適用性/);assert.equal(conversationalAnswer(k,"","","有沒有方便攜帶的").contextId,"guilu-drink-30");assert.equal(conversationalAnswer(k,"","","想煮湯又方便攜帶").clarify.length,4);assert.match(conversationalAnswer(k,"","","腰痠想煮湯").title,/個人適用性/);});

test("mixed trial and purchasing intent, shipping choice and exact size aliases",()=>{
 const q=(value,ctx="",key="")=>conversationalAnswer(k,ctx,key,value);
 const t=q("想煮湯，也可以試喝嗎");assert.match(t.text,/龜鹿膏/);assert.match(t.text,/3罐免費/);assert.ok(t.links.some(l=>l.href===LINE_TRIAL));
 const b=q("想在家喝，怎麼買");assert.equal(b.contextId,"guilu-drink-180");assert.equal(b.links[0].href,salesFor(k.products.find(p=>p.id===b.contextId),true).href);
 const d=q("運費多少");assert.deepEqual(d.clarify,[["purchase-shipping","一般商品運費"],["trial","試喝運費"]]);assert.doesNotMatch(q("","",d.clarify[0][0]).text,/60元|100元/);
 assert.match(q("","","trial").text,/60元/);
 for(const [query,id] of [["你好，想問180ml怎麼保存？","guilu-drink-180"],["３０ｍＬ怎麼喝","guilu-drink-30"]])assert.equal(q(query,"guilu-gao").contextId,id);
 assert.equal(q("130ml怎麼保存","guilu-gao").contextId,"");
 assert.match(q("180cc可以試喝嗎").text,/並非180cc鋁袋/);
 assert.match(q("懷孕想煮湯，也可以試喝嗎").title,/個人適用性/);
 assert.match(q("胸痛想試喝").text,/119/);
 assert.equal(q("退款想試喝").links[0].href,HELP);
 assert.ok(searchKnowledge(k,"180ml","products").products.some(p=>p.id==="guilu-drink-180"));
});

test("negative trial intent never overrides an explicit purchase or price; storage plus purchase",()=>{
 const q=(value,ctx="")=>conversationalAnswer(k,ctx,"",value);
 const expected=k.products.find(p=>p.id==="guilu-drink-180");
 for(const [query,href] of [["不要試喝，我想買180ml",salesFor(expected,true).href],["不想試喝，怎麼買",LINE_AI],["想知道180ml售價，不要試喝",salesFor(expected).href]]){
   const r=q(query);assert.ok(r.links.some(l=>l.href===href));assert.ok(!r.links.some(l=>l.href===LINE_TRIAL));assert.doesNotMatch(r.text,/3罐免費/);
 }
 assert.ok(!q("不想試喝").links.some(l=>l.href===LINE_TRIAL));
 const a=q("180ml怎麼保存和怎麼買","guilu-gao");assert.match(a.text,/儘速飲用完畢/);assert.equal(a.contextId,expected.id);assert.equal(a.links[0].href,salesFor(expected,true).href);
});

test("urgent and adverse food reactions override trial, sales, cooking and storage; positive vs negated",()=>{
 const q=(value,ctx="guilu-gao")=>conversationalAnswer(k,ctx,"",value);
 for(const query of ["龜鹿膏胸悶","龜鹿飲喝完呼吸不順","沒有胸悶，但呼吸不順","沒有，胸悶","並非沒有胸悶","喝完喉嚨腫","試喝後嘴唇腫而且呼吸不順"]){
   const a=q(query);assert.match(a.title,/緊急醫療/);assert.match(a.text,/119/);assert.deepEqual(a.links,[]);assert.deepEqual(a.cards,[]);assert.deepEqual(a.choices,[]);
 }
 for(const query of ["試喝後頭暈","龜鹿飲怎麼保存吃完後暈眩","想下單但喝完後噁心","吃完後不舒服","喝完心悸","試喝後皮疹","試喝後嘴唇腫"]){
   const a=q(query);assert.match(a.title,/食用後不適/);assert.match(a.text,/停止食用.*就醫/);assert.deepEqual(a.links.map(l=>l.href),[HELP]);assert.deepEqual(a.cards,[]);assert.deepEqual(a.choices,[]);
 }
 for(const query of ["龜鹿膏發霉","龜鹿膏變質怎麼買","想試喝但有黴斑","龜鹿膏漏液怎麼買","龜鹿飲滲漏","龜鹿飲膨罐","龜鹿飲脹包","龜鹿飲包裝破損"]){
   const a=q(query);assert.match(a.title,/疑似商品變質/);assert.match(a.text,/請勿食用/);assert.deepEqual(a.links.map(l=>l.href),[HELP]);assert.deepEqual(a.cards,[]);assert.deepEqual(a.choices,[]);
 }
 for(const query of ["龜鹿膏沒有發霉怎麼保存","龜鹿膏怎麼保存才不會發霉","沒有頭暈，龜鹿膏怎麼保存","沒有胸悶，龜鹿膏怎麼保存"]){assert.match(q(query).title,/龜鹿膏.*保存/);}
 assert.match(q("龜鹿膏怎麼買").title,/價格及購買/);
 assert.match(q("沒有包裝破損，龜鹿飲180ml怎麼保存").title,/180cc.*保存/);
 assert.match(q("龜鹿飲變質喝完呼吸不順").title,/緊急醫療/);
});

test("concierge search exact public volume aliases and contradictory packaging",()=>{
 const q=(term,scope="all")=>searchKnowledge(k,term,scope);
 for(const [term,ids] of [["80cc",[]],["130ml",[]],["30毫升",["guilu-drink-30"]],["１８０ 毫升",["guilu-drink-180"]],["180ml鋁袋",["guilu-drink-180"]],["龜鹿飲 180ml",["guilu-drink-180"]],["60ml",["jinan-sisheng-siwuyin","guilu-vitality"]],["60cc",["jinan-sisheng-siwuyin","guilu-vitality"]],["180cc玻璃罐",[]],["30cc鋁袋",[]]])assert.deepEqual(q(term).products.map(p=>p.id),ids);
 assert.equal(q("80cc").faq.length,0);assert.equal(q("130ml").faq.length,0);
 assert.ok(q("30毫升","faq").faq.length>0);
 assert.ok(q("枸杞").products.some(p=>p.id==="guilu-gao"));
 assert.ok(q("運費").topics.some(([id])=>id==="delivery"));
 assert.ok(q("試喝").faq.some(x=>x.id==="trial-30cc"));
 for(const term of ["180cc玻璃罐怎麼喝","30cc鋁袋怎麼買","180毫升是玻璃罐嗎"]){
   const a=conversationalAnswer(k,"guilu-gao","",term);assert.match(a.title,/確認龜鹿飲包裝/);assert.equal(a.contextId,"");assert.deepEqual(a.choices,["guilu-drink-30","guilu-drink-180"]);assert.ok(a.links.every(l=>!l.href.includes("line.me")));
 }
 assert.equal(conversationalAnswer(k,"guilu-gao","","180毫升怎麼喝").contextId,"guilu-drink-180");
 assert.deepEqual(conversationalAnswer(k,"guilu-gao","","60ml").choices,["jinan-sisheng-siwuyin","guilu-vitality"]);
 assert.match(conversationalAnswer(k,"","","30cc玻璃罐與180cc鋁袋差異").title,/容量與包裝/);
 assert.match(conversationalAnswer(k,"","","懷孕180cc玻璃罐想買").title,/個人適用性/);
 assert.match(conversationalAnswer(k,"","","龜鹿膏胸悶180cc玻璃罐想買").title,/緊急醫療/);
});

test("unknown or ambiguous package-size purchase does not inherit previous SKU or produce a purchase CTA",()=>{
 for(const context of ["guilu-gao","guilu-drink-180"]){
  const q=term=>conversationalAnswer(k,context,"",term);
  for(const term of ["龜鹿飲80cc怎麼買","130ml想購買","想買130ml"]){
   const a=q(term);assert.match(a.title,/沒有相符的容量/);assert.equal(a.contextId,"");assert.ok(a.links.every(l=>!l.href.includes("line.me")));
  }
  const a=q("60ml怎麼買");assert.deepEqual(a.choices,["jinan-sisheng-siwuyin","guilu-vitality"]);assert.equal(a.contextId,"");assert.ok(a.links.every(l=>!l.href.includes("line.me")));
  assert.equal(q("180ml怎麼買").contextId,"guilu-drink-180");
  assert.equal(q("多少錢").contextId,context);
  assert.match(q("180cc可以試喝嗎").text,/3罐免費/);
 }
});

test("natural payment and missing-delivery follow-ups use human support without selling",()=>{
 for(const q of ["已經匯款但還沒收到商品","還沒收到","尚未收到","沒有收到","沒收到商品","匯款了","我的訂單怎麼還沒收到","請問我的訂單出貨了嗎","查訂單","付款了","我要取消試喝","龜鹿膏我還沒收到可以再買嗎","試喝還沒收到"]){
  for(const ctx of ["","guilu-gao","guilu-drink-180"]){
   const a=conversationalAnswer(k,ctx,"",q);
   assert.equal(a.title,"讓專人協助您",q);assert.equal(a.links[0].href,HELP,q);
   assert.equal(a.cards.length,0,q);assert.equal(a.choices.length,0,q);
   assert.equal(a.links.length,2,q);assert.doesNotMatch(a.text,/已完成|已付款|已出貨/);
  }
 }
 assert.match(conversationalAnswer(k,"","", "匯款了但是胸痛").title,/緊急醫療/);
 assert.match(conversationalAnswer(k,"","", "還沒收到，包裝破損").title,/包裝異常/);
 assert.match(conversationalAnswer(k,"","", "我要試喝").title,/試喝方式/);
 assert.match(conversationalAnswer(k,"guilu-gao","", "多少錢").title,/價格及購買/);
 assert.match(conversationalAnswer(k,"guilu-drink-30","", "龜鹿飲30cc多久出貨").title,/出貨方式/);
});


test("existing shipment status phrases hand off and never invite duplicate trial applications",()=>{
 for(const q of ["試喝出貨了嗎","試喝寄出了嗎","已經寄了嗎","出貨了嗎","出貨了沒","我的龜鹿膏寄出了嗎","試喝寄出去了嗎","送達了嗎","發貨了嗎","配送了嗎","到貨了嗎","寄了沒","試喝還沒出貨","試喝尚未寄出","沒有出貨"]){
  for(const ctx of ["","guilu-gao","guilu-drink-30","guilu-drink-180"]){
   const a=conversationalAnswer(k,ctx,"",q);assert.equal(a.title,"讓專人協助您",q);assert.equal(a.links[0].href,HELP,q);assert.equal(a.links.length,2,q);assert.equal(a.cards.length,0,q);assert.equal(a.choices.length,0,q);
  }
 }
 assert.match(conversationalAnswer(k,"","","試喝多久出貨").title,/試喝方式/);
 assert.match(conversationalAnswer(k,"","","龜鹿飲30cc多久出貨").title,/出貨方式/);
 assert.match(conversationalAnswer(k,"","","試喝出貨了嗎但是胸痛").title,/緊急醫療/);
});

test("explicit human requests, declined purchase and existing trial pickup stay out of sales paths",()=>{
 const cases=[
  ["我要人工，試喝","人工客服"],["想詢問購買方式、找客服","人工客服"],["我要真人客服，龜鹿膏多少錢","人工客服"],["請不要下單","了解，先不購買"],["先不要訂購","了解，先不購買"],["不用訂購","了解，先不購買"],["先不購買龜鹿膏","了解，先不購買"],["試喝還沒領到","讓專人協助您"],["還沒拿到試喝","讓專人協助您"],["試飲尚未取到","讓專人協助您"]
 ];
 for(const [q,title] of cases)for(const ctx of ["","guilu-gao","guilu-drink-30","guilu-drink-180"]){
  assert.equal(answer(k,"",ctx,q).title,title,q);
  const a=conversationalAnswer(k,ctx,"",q);assert.equal(a.title,title,q);assert.ok(a.links.some(l=>l.href===HELP),q);assert.ok(a.links.every(l=>!l.href.includes("line.me")||l.href===HELP),q);assert.equal(a.cards.length,0,q);assert.equal(a.choices.length,0,q);assert.equal(a.contextId,ctx,q);
 }
 assert.match(conversationalAnswer(k,"","","不想找客服，想買龜鹿膏").title,/價格及購買/);
 assert.match(conversationalAnswer(k,"","","不用找客服，想知道價格").title,/價格及購買/);
 assert.match(conversationalAnswer(k,"","","不想試喝但想買龜鹿膏").title,/價格及購買/);
 assert.match(conversationalAnswer(k,"","","想煮湯，也可以試喝嗎").title,/試喝方式/);
 assert.match(conversationalAnswer(k,"","","試喝還沒領到但是胸痛").title,/緊急醫療/);
 assert.match(conversationalAnswer(k,"","","試喝多久出貨").title,/試喝方式/);
 assert.match(conversationalAnswer(k,"","","不用訂購就可以試喝嗎").title,/試喝方式/);
});

test("trial-only requests respect declined purchase and declined human phrases",()=>{
 for(const q of ["不想購買，只想試喝","不用訂購，怎麼申請試喝","不用訂購就可以試喝嗎","不想購買，龜鹿膏只想試喝","不用訂購，想煮湯，可以試喝嗎","不想要找客服，我想試喝","不需要找人工客服，我想試喝","不用轉接真人，想試喝"])for(const ctx of ["","guilu-gao","guilu-drink-180"]){
   assert.match(answer(k,"",ctx,q).title,/試喝方式/,q);
   const a=conversationalAnswer(k,ctx,"",q);assert.match(a.title,/試喝方式/,q);
   assert.ok(a.links.some(l=>l.href===LINE_TRIAL),q);assert.ok(a.links.every(l=>!l.href.includes("line.me")||l.href===LINE_TRIAL||l.href===HELP),q);assert.equal(a.cards.length,0,q);
 }
 for(const q of ["不想購買也不想試喝","不用訂購，不要申請試喝","先不要訂購，先不試喝"]){
   const a=conversationalAnswer(k,"guilu-gao","",q);assert.equal(a.title,"了解，先不購買",q);assert.ok(a.links.every(l=>!l.href.includes("line.me")||l.href===HELP),q);
 }
 assert.match(conversationalAnswer(k,"guilu-gao","","不想試喝但想買龜鹿膏").title,/價格及購買/);
 assert.match(conversationalAnswer(k,"","","不想要找客服，想試喝但是胸痛").title,/緊急醫療/);
});

test("declined human service does not take over ordinary product knowledge",()=>{
 const cases=[["龜鹿膏怎麼煮",/龜鹿膏.*料理搭配/],["龜鹿膏成分",/龜鹿膏.*成分/],["龜鹿膏怎麼保存",/龜鹿膏.*保存/],["龜鹿膏怎麼吃",/龜鹿膏.*(?:使用方式|怎麼使用)/],["龜鹿膏多少錢",/價格及購買/],["龜鹿膏",/^龜鹿膏$/],["龜鹿飲",/哪款龜鹿飲/]];
 for(const prefix of ["不想要找客服，","不用找人工客服，","我不需要真人客服，"])for(const [term,title] of cases){
  const q=prefix+term,a=conversationalAnswer(k,"guilu-drink-30","",q);
  assert.match(a.title,title,q);
  const before=conversationalAnswer(k,"guilu-drink-30","",term);
  assert.deepEqual(a,before,q);
  assert.equal(answer(k,"","guilu-drink-30",q).title,answer(k,"","guilu-drink-30",term).title,q);
 }
 assert.match(conversationalAnswer(k,"guilu-gao","","我不想找客服，怎麼保存").title,/龜鹿膏.*保存/);
 assert.match(conversationalAnswer(k,"","","不想找客服，龜鹿膏怎麼吃但我要真人").title,/人工客服/);
 assert.match(conversationalAnswer(k,"","","不想找客服，龜鹿膏怎麼吃但是胸痛").title,/緊急醫療/);
 const neutral=conversationalAnswer(k,"","","不想找客服");assert.equal(neutral.title,"可以先在這裡查詢");assert.ok(neutral.clarify.length>=4);assert.ok(neutral.links.every(l=>!l.href.includes("line.me")));
});
