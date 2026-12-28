const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {buildKnowledge,answer,publicPage,HELP}=require("../site-concierge.js");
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
  assert.match(boot,/site-concierge\.js\?v=20261228-3/);
  assert.match(s,/name:"public-product-master\.json"/);
  assert.doesNotMatch(s,/localStorage|sessionStorage|sendBeacon|api\.openai\.com|eval\(/);
  assert.match(s,/textContent=a\.text/);
  assert.match(s,/問題不會傳送或儲存/);
});

test("concierge entry never overlays existing site text or the floating LINE button",()=>{
  const source=fs.readFileSync("site-concierge.js","utf8");
  assert.match(source,/#xjw-concierge-launcher\{position:static/);
  assert.match(source,/#xjw-concierge-entry\{position:static/);
  assert.match(source,/header\.insertAdjacentElement\("afterend",entry\)/);
});

test("iOS compact viewport gives quick cards and the form one scroll surface",()=>{
  const source=fs.readFileSync("site-concierge.js","utf8");
  assert.match(source,/height:var\(--xjwc-viewport-height,100dvh\);max-height:none/);
  assert.match(source,/visualViewport/);
  assert.match(source,/\.xjwc-main\{overflow:auto/);
  assert.match(source,/<\/section>\s*<form class="xjwc-form"/);
  assert.match(source,/<\/form><\/div>/);
});
