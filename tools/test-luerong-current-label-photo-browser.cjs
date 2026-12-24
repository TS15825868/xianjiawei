"use strict";
const assert=require("node:assert/strict");
const pw=require("playwright");
const engine=process.env.XJW_BROWSER_ENGINE||"chromium";
const base=(process.env.XJW_AUDIT_BASE||"http://127.0.0.1:8765/").replace(/\/?$/,"/");
const photo="images/catalog-clean-studio-v20261016-v5/luerong-fen-closed-detail.webp";
const previous="images/catalog-owner-final-v20261017/luerong-fen-main.webp";
const unchanged=["guilu-gao","guilu-drink-30","guilu-drink-180"];
async function verify(page,selector){
  const img=page.locator(selector).first();
  await img.waitFor({state:"attached",timeout:20000});
  await img.scrollIntoViewIfNeeded();
  const proof=await img.evaluate(async element=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await element.decode();
    return {src:element.getAttribute("src"),w:element.naturalWidth,h:element.naturalHeight,fit:getComputedStyle(element).objectFit,width:element.getBoundingClientRect().width};
  });
  assert.ok(proof.src.includes(photo),page.url()+" wrong current photo");
  assert.deepEqual([proof.w,proof.h],[1122,1402]);
  assert.equal(proof.fit,"contain");
  assert.ok(proof.width>0);
  assert.equal(await page.locator('img[src*="'+previous+'"]').count(),0,"old primary still presented");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3),"horizontal overflow");
  return proof;
}
(async()=>{
 const browser=await pw[engine].launch({headless:true});
 try{
  for(const viewport of [{width:320,height:680},{width:390,height:844},{width:1440,height:900}]){
   const context=await browser.newContext({viewport,reducedMotion:"reduce",locale:"zh-TW"});
   const page=await context.newPage();
   try{
    for(const [path,selector] of [
      ["index.html",'.home-product-showcase__grid a[href="product-luerong-fen.html"] img'],
      ["products.html",'#product-list .product-card[data-product-id="luerong-fen"] .product-card__img img'],
      ["choose.html",'#choose-current-products a[href="product-luerong-fen.html"] img'],
      ["product-luerong-fen.html",'.product-detail-hero__media img']
    ]){
      await page.goto(base+path,{waitUntil:"domcontentloaded",timeout:45000});
      await page.waitForFunction(()=>Boolean(window.__XJW_SITE_INITIALIZED__),null,{timeout:30000});
      console.log(engine,viewport.width,path,await verify(page,selector));
      if(["index.html","products.html"].includes(path)){
       for(const id of unchanged)assert.ok(await page.locator('img[src*="catalog-owner-final-v20261017/'+id+'-main.webp"]').count()>0,"other product photo changed: "+id);
      }
      if(path==="products.html"){
       await page.locator(selector).click();
       await page.locator("#product-modal.show").waitFor({state:"visible",timeout:10000});
       console.log(engine,viewport.width,"modal",await verify(page,"#product-modal.show .modal-gallery__item img"));
       assert.equal(await page.locator('#product-modal .modal-actions a[data-product-page-direct="1"]').getAttribute("href"),"product-luerong-fen.html","detail CTA changed");
      }
    }
   }finally{await context.close();}
  }
  const context=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});
  const page=await context.newPage();
  for(const [path,selector] of [
    ["index.html",'.home-product-showcase__grid a[href="product-luerong-fen.html"] img'],
    ["products.html",'[data-fallback-product="luerong-fen"] .product-card__img img'],
    ["product-luerong-fen.html",'.product-detail-hero__media img']
  ]){
    await page.goto(base+path,{waitUntil:"domcontentloaded",timeout:45000});
    // Evaluation is supported by Playwright with page JS disabled; don't rely on page scripts.
    console.log(engine,"static-390",path,await verify(page,selector));
  }
  await context.close();
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
