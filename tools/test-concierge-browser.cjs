const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright");
const base=(process.env.XJW_AUDIT_BASE||"http://127.0.0.1:8765/").replace(/\/?$/,"/");
const engine=process.env.XJW_BROWSER_ENGINE||"chromium";
const HELP="https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("找客服");
// WebKit may return from a click before the next dialog layout frame. Verify
// the visible, expected answer (not a stale/empty innerText) within a bounded wait.
async function expectedAnswer(page,dialog,part,pattern){
  await dialog.locator(".xjwc-answer").waitFor({state:"visible",timeout:8000});
  const selector="#xjw-concierge .xjwc-answer "+part;
  try {
    await page.waitForFunction(({selector,pattern,flags})=>{const e=document.querySelector(selector);return !!e&&e.getClientRects().length>0&&new RegExp(pattern,flags).test(e.innerText);},{selector,pattern:pattern.source,flags:pattern.flags},{timeout:8000});
  } catch(error) {
    console.error("CONCIERGE_STATE",await page.evaluate(()=>{
      const d=document.querySelector("#xjw-concierge"),r=d.querySelector(".xjwc-answer"),p=r.querySelector("p"),h=r.querySelector("h3"),s=getComputedStyle(p),b=p.getBoundingClientRect();
      return {open:d.open,hidden:r.hidden,title:h.textContent,answerText:p.textContent,innerText:p.innerText,display:s.display,visibility:s.visibility,rect:{width:b.width,height:b.height},select:d.querySelector("select").value,options:d.querySelector("select").options.length,active:document.activeElement?.outerHTML?.slice(0,90),links:[...r.querySelectorAll("a")].map(a=>a.textContent)};
    }));
    throw error;
  }
  assert.match(await dialog.locator(".xjwc-answer "+part).innerText(),pattern);
}
(async()=>{
 const browser=await ({chromium,webkit}[engine]).launch({headless:true});
 try {
  for(const [device,viewport] of [["desktop",{width:1440,height:900}],["phone",{width:375,height:812}]]){
   const ctx=await browser.newContext({viewport,hasTouch:device==="phone",isMobile:device==="phone",reducedMotion:"reduce"});
   const page=await ctx.newPage();let network=[];const errors=[];
   page.on("request",r=>network.push({url:r.url(),data:r.postData()}));page.on("pageerror",e=>errors.push(String(e)));
   for(const path of ["index.html","product-guilu-gao.html"]){
    network=[];
    await page.goto(base+path+"?concierge=v1",{waitUntil:"domcontentloaded",timeout:20000});
    await page.locator("#xjw-concierge-launcher").waitFor({state:"visible",timeout:12000});
    const launcher=page.locator("#xjw-concierge-launcher"), dialog=page.locator("#xjw-concierge"), select=dialog.locator("select");
    assert.equal(await dialog.evaluate(e=>e.open),false);
    assert.ok((await launcher.boundingBox()).height>=44);
    const floating=page.locator("#floating-line-cta");
    if(await floating.count()&&await floating.isVisible()){
     const a=await launcher.boundingBox(),b=await floating.boundingBox();
     assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,"concierge overlaps LINE button");
    }
    await launcher.click();await dialog.waitFor({state:"visible"});
    await page.waitForFunction(()=>document.querySelectorAll("#xjwc-product option").length===12,{timeout:12000});
    assert.equal(await select.inputValue(),path.includes("product-")?"guilu-gao":"");
    const cards=dialog.locator(".xjwc-grid button");
    assert.equal(await cards.count(),6);
    for(const card of await cards.all()){const r=await card.boundingBox();assert.ok(r.width>=44&&r.height>=44);}
    const dims=await dialog.evaluate(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height,s:x.scrollWidth,c:x.clientWidth,vw:innerWidth,vh:innerHeight}));
    assert.ok(dims.w<=dims.vw+1&&dims.h<=dims.vh+1&&dims.s<=dims.c+1);
    if(path.includes("product-")){
      await dialog.locator('[data-question="ingredients"]').click();
      await expectedAnswer(page,dialog,"h3",/龜鹿膏/);
      await expectedAnswer(page,dialog,"p",/鹿角萃取物/);
      await select.selectOption("guilu-drink-180");
      await dialog.locator('[data-question="use"]').click();
      await expectedAnswer(page,dialog,"p",/每日一包/);
    }else{
      await dialog.locator('[data-question="trial"]').click();await expectedAnswer(page,dialog,"p",/3罐免費/);
    }
    const input=dialog.locator("input");
    await input.fill("龜鹿膏多少錢");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/價格及購買/);
    assert.equal(await dialog.locator(`a[href="${HELP}"]`).getAttribute("href"),HELP);
    assert.equal(await input.inputValue(),"");
    await input.fill("糖尿病可以喝嗎");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/個人適用性/);
    assert.ok(network.every(r=>!r.url.includes(encodeURIComponent("龜鹿膏多少錢"))&&!r.url.includes(encodeURIComponent("糖尿病可以喝嗎"))&&!String(r.data).includes("龜鹿膏多少錢")&&!String(r.data).includes("糖尿病可以喝嗎")));
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>/concierge|xjwc/i.test(k))),false);
    await dialog.locator(".xjwc-close").click();
    assert.equal(await dialog.evaluate(e=>e.open),false);
    assert.equal(await page.evaluate(()=>document.activeElement.id),"xjw-concierge-launcher");
    assert.equal(errors.length,0,errors.join("\n"));
    console.log("PASS",engine,device,path,"context, cards, form, handoff, safety and focus");
   }
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
