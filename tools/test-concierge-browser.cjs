const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright");
const {PNG}=require("pngjs");
const fs=require("node:fs");
const base=(process.env.XJW_AUDIT_BASE||"http://127.0.0.1:8765/").replace(/\/?$/,"/");
const engine=process.env.XJW_BROWSER_ENGINE||"chromium";
const LINE_PRICE_GAO="https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("龜鹿膏多少錢");
const LINE_TRIAL="https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("申請試喝");
const HELP="https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("找客服");
// WebKit's innerText for a native top-layer dialog can be empty even while
// textContent, layout, and computed visibility are correct. Check the actual
// answer text AND rendered dark glyph pixels, not a DOM-only success.
async function expectedAnswer(page,dialog,part,pattern){
  const answer=dialog.locator(".xjwc-answer").last(), node=answer.locator(part);
  await answer.waitFor({state:"visible",timeout:8000});
  const selector="#xjw-concierge .xjwc-answer:last-child "+part;
  await page.waitForFunction(({selector,pattern,flags})=>{
    const e=document.querySelector(selector);if(!e)return false;
    const s=getComputedStyle(e),r=e.getBoundingClientRect();
    return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility==="visible"&&new RegExp(pattern,flags).test(e.textContent);
  },{selector,pattern:pattern.source,flags:pattern.flags},{timeout:8000});
  assert.match(await node.textContent(),pattern);
  await node.scrollIntoViewIfNeeded();
  const picture=PNG.sync.read(await node.screenshot({type:"png",timeout:8000}));
  let dark=0;
  for(let i=0;i<picture.data.length;i+=4)if(picture.data[i]<115&&picture.data[i+1]<135&&picture.data[i+2]<155&&picture.data[i+3]>200)dark++;
  assert.ok(dark>Math.max(20,picture.width*picture.height*0.003),"answer text not visibly rendered: "+JSON.stringify({part,dark,width:picture.width,height:picture.height}));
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
    // A keyboard/switch user can bypass all repeated header routes without
    // altering the visible brand layout or leaving this page.
    const skip=page.locator("#xjw-skip-link"),main=page.locator("main");
    await skip.waitFor({state:"attached",timeout:12000});
    assert.equal(await skip.count(),1);
    assert.equal(await skip.textContent(),"跳至主要內容");
    assert.equal(await skip.getAttribute("href"),"#"+encodeURIComponent(await main.getAttribute("id")));
    const beforeFocus=await skip.boundingBox();
    assert.ok(beforeFocus.width<=1&&beforeFocus.height<=1,"skip link occupies normal layout");
    assert.equal(await skip.evaluate(e=>getComputedStyle(e).opacity),"0","unfocused bypass must be visually hidden");
    await page.keyboard.press("Tab");
    assert.ok(await skip.evaluate(e=>e===document.activeElement),"first keyboard focus does not bypass repeated navigation");
    const shown=await skip.boundingBox(),visibleStyle=await skip.evaluate(e=>({clip:getComputedStyle(e).clipPath,opacity:getComputedStyle(e).opacity,color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor}));
    assert.ok(shown.width>=44&&shown.height>=44&&shown.x>=0&&shown.y>=0&&shown.x+shown.width<=viewport.width+1);
    assert.equal(visibleStyle.clip,"none");
    assert.equal(visibleStyle.opacity,"1");
    assert.deepEqual([visibleStyle.color,visibleStyle.background],["rgb(255, 255, 255)","rgb(11, 31, 59)"]);
    // The generic full-page text scan intentionally omits transparent
    // controls at rest. Independently prove the focused control paints real
    // white glyphs on the approved opaque navy background in both engines.
    const focusPicture=PNG.sync.read(await skip.screenshot({type:"png",timeout:8000}));
    let white=0,navy=0;
    for(let y=6;y<focusPicture.height-6;y++)for(let x=8;x<focusPicture.width-8;x++){
      const i=(y*focusPicture.width+x)*4;
      const [r,g,b,a]=focusPicture.data.subarray(i,i+4);
      if(a>200&&r>235&&g>235&&b>235)white++;
      if(a>200&&r<25&&g<50&&b>40&&b<90)navy++;
    }
    assert.ok(white>=30&&navy>focusPicture.width*focusPicture.height*.35,JSON.stringify({message:"focused bypass text not visibly painted",white,navy,width:focusPicture.width,height:focusPicture.height}));
    const beforeSkipURL=page.url();await page.keyboard.press("Enter");
    assert.ok(await main.evaluate(e=>e===document.activeElement),"bypass did not focus main content");
    assert.equal(page.url(),beforeSkipURL,"bypass altered the customer's current page");
    await page.keyboard.press("Tab");
    assert.ok(await main.evaluate(e=>e.contains(document.activeElement)),"next Tab did not continue inside main");
    console.log("PASS",engine,device,path,"first keyboard focus, visible bypass and content navigation");
    const launcher=page.locator("#xjw-concierge-launcher"), dialog=page.locator("#xjw-concierge"), select=dialog.locator("select");
    assert.equal(await dialog.evaluate(e=>e.open),false);
    assert.ok((await launcher.boundingBox()).height>=44);assert.ok(await launcher.locator(".xjwc-entry-avatar").isVisible());
    assert.equal(await launcher.evaluate(e=>getComputedStyle(e).position),"static");
    assert.ok(await page.locator("#xjw-concierge-entry").evaluate(e=>{const main=document.querySelector("main");return main&&!!(e.compareDocumentPosition(main)&Node.DOCUMENT_POSITION_FOLLOWING);}));
    assert.equal(await page.locator("#xjw-concierge-entry").evaluate(e=>getComputedStyle(e).position),"static");

    const floating=page.locator("#floating-line-cta");
    if(await floating.count()&&await floating.isVisible()){
     const a=await launcher.boundingBox(),b=await floating.boundingBox();
     assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,"concierge overlaps LINE button");
    }
    await launcher.click();await dialog.waitFor({state:"visible"});
    await page.waitForFunction(()=>document.querySelectorAll("#xjwc-product option").length===12,{timeout:12000});
    assert.equal(await select.inputValue(),path.includes("product-")?"guilu-gao":"");
    // The default surface is ordinary chat with just four suggestion chips.
    const cards=dialog.locator(".xjwc-grid button"),starters=dialog.locator(".xjwc-starters button");
    assert.equal(await starters.count(),4);assert.equal(await cards.first().isVisible(),false);assert.ok(await dialog.locator(".xjwc-welcome-bubble").isVisible());
    for(const chip of await starters.all()){const box=await chip.boundingBox();assert.ok(box.width>=44&&box.height>=44);}
    const dims=await dialog.evaluate(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height,s:x.scrollWidth,c:x.clientWidth,vw:innerWidth,vh:innerHeight}));
    assert.ok(dims.w<=dims.vw+1&&dims.h<=dims.vh+1&&dims.s<=dims.c+1);
    if(device==="phone"){
      const layout=await dialog.evaluate(x=>{const r=x.getBoundingClientRect(),m=x.querySelector(".xjwc-main"),mr=m.getBoundingClientRect();const chips=[...x.querySelectorAll(".xjwc-starters button")].map(e=>e.getBoundingClientRect());return {h:r.height,top:r.top,visible:visualViewport?.height||innerHeight,mainH:mr.height,allCards:chips.every(c=>c.top>=mr.top-1&&c.bottom<=mr.bottom+1),formInside:!!m.querySelector("form")};});
      assert.ok(layout.h>=layout.visible-2&&layout.top>=-1&&layout.mainH>=300&&layout.allCards&&!layout.formInside,JSON.stringify(layout));
      fs.mkdirSync("visual-evidence-"+engine,{recursive:true});await dialog.screenshot({path:"visual-evidence-"+engine+"/concierge-phone-initial-"+path.replace(".html","")+".png"});
    }
    if(path==="index.html"){
      // Keyboard-only overlay selection previously lost focus and skipped the
      // new answer controls; typing a follow-up must still retain input focus.
      await dialog.locator(".xjwc-search-direct").press("Enter");
      await dialog.locator("#xjwc-search-query").fill("龜鹿膏");
      await dialog.locator(".xjwc-search-results").getByRole("button",{name:"龜鹿膏",exact:true}).press("Enter");
      await expectedAnswer(page,dialog,"h3",/^龜鹿膏$/);
      const answer=dialog.locator(".xjwc-answer").last();
      assert.ok(await answer.locator("h3").evaluate(e=>e===document.activeElement),"keyboard selection did not focus new answer");
      await page.keyboard.press("Tab");
      assert.ok(await answer.getByRole("link",{name:"查看商品",exact:true}).evaluate(e=>e===document.activeElement),"Tab skipped answer actions");
      await answer.getByRole("button",{name:"食用方式",exact:true}).press("Enter");
      await expectedAnswer(page,dialog,"p",/100～300mL/);
      assert.ok(await dialog.locator(".xjwc-answer").last().locator("h3").evaluate(e=>e===document.activeElement),"answer action did not focus next answer");
      const keyboardInput=dialog.locator("#xjwc-question");
      await keyboardInput.fill("成分");await keyboardInput.press("Enter");await expectedAnswer(page,dialog,"p",/鹿角萃取物/);
      assert.ok(await keyboardInput.evaluate(e=>e===document.activeElement),"typed follow-up lost input focus");
      await dialog.locator(".xjwc-reset").click();
    }
    if(device==="phone"&&path==="index.html"){
      const u=page.url();await dialog.locator(".xjwc-starters").getByRole("button",{name:"幫我推薦"}).click();await expectedAnswer(page,dialog,"h3",/我陪您一起選/);await dialog.locator(".xjwc-answer").last().getByRole("button",{name:"方便攜帶、少量即飲"}).click();await expectedAnswer(page,dialog,"h3",/依您的使用習慣/);assert.equal(await select.inputValue(),"guilu-drink-30");assert.equal(page.url(),u);assert.ok(await dialog.locator(".xjwc-answer").last().locator('a[target="_blank"][href*="line.me"]').count()>0);await dialog.locator(".xjwc-reset").click();
    }
    await dialog.locator(".xjwc-search-direct").click();await dialog.locator('[data-scope="faq"]').click();assert.ok(await dialog.locator(".xjwc-search-results button").count()>=42);await dialog.locator(".xjwc-quick-back").click();
    await dialog.locator(".xjwc-menu-button").click();assert.equal(await cards.count(),6);for(const card of await cards.all()){const r=await card.boundingBox();assert.ok(r.width>=44&&r.height>=44);}
    if(path.includes("product-")){
      await dialog.locator('[data-question="ingredients"]').click();
      await expectedAnswer(page,dialog,"h3",/龜鹿膏/);
      await expectedAnswer(page,dialog,"p",/鹿角萃取物/);
      await dialog.locator(".xjwc-menu-button").click();await select.selectOption("guilu-drink-180");
      await dialog.locator('[data-question="use"]').click();
      await expectedAnswer(page,dialog,"p",/每日一包/);
    }else{
      await dialog.locator('[data-question="trial"]').click();await expectedAnswer(page,dialog,"p",/3罐免費/);
    }
    fs.mkdirSync("visual-evidence-"+engine,{recursive:true});
    await dialog.screenshot({path:"visual-evidence-"+engine+"/concierge-"+device+"-"+path.replace(".html","")+".png"});
    const input=dialog.locator("#xjwc-question");
    if(device==="phone"&&path==="index.html"){
      const u=page.url();
      await input.fill("想煮湯，也可以試喝嗎");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"p:not(.xjwc-productcard p)",/3罐免費/);
      await dialog.locator(".xjwc-answer").last().getByRole("link",{name:"看運費與申請試喝"}).click();
      const trialReader=dialog.locator(".xjwc-reader");await trialReader.getByRole("link",{name:"前往 LINE 申請試喝"}).waitFor({state:"visible"});assert.equal(await trialReader.getByRole("link",{name:"前往 LINE 申請試喝"}).getAttribute("href"),LINE_TRIAL);await trialReader.locator(".xjwc-reader-back").click();
      await input.fill("想在家喝，怎麼買");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"p:not(.xjwc-productcard p)",/180cc/);
      assert.equal(await dialog.locator(".xjwc-answer").last().getByRole("link",{name:"到 LINE 選購這款",exact:true}).first().getAttribute("href"),"https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("龜鹿飲180cc鋁袋怎麼買"));
      await input.fill("運費多少");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/一般購買還是試喝/);
      await dialog.locator(".xjwc-answer").last().getByRole("button",{name:"一般商品運費"}).click();await expectedAnswer(page,dialog,"h3",/一般商品配送運費/);
      await input.fill("你好，想問180ml怎麼保存？");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/180cc.*保存/);assert.equal(page.url(),u);
      for(const [query,title,body,linkCount] of [["試喝後頭暈",/食用後不適/,/停止食用.*就醫/,1],["龜鹿飲喝完呼吸不順",/緊急醫療/,/119/,0],["龜鹿膏發霉",/疑似商品變質/,/請勿食用/,1]]){
        await input.fill(query);await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",title);await expectedAnswer(page,dialog,"p",body);
        const safeAnswer=dialog.locator(".xjwc-answer").last();assert.equal(await safeAnswer.locator("a").count(),linkCount);assert.equal(await safeAnswer.locator("button").count(),0);assert.equal(await safeAnswer.locator(".xjwc-productcard").count(),0);
      }
      await input.fill("龜鹿膏怎麼保存才不會發霉");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/龜鹿膏.*保存/);

    }
    await input.fill("龜鹿膏");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/^龜鹿膏$/);
    const card=dialog.locator(".xjwc-answer").last().locator(".xjwc-productcard");
    await card.locator("img").waitFor({state:"visible"});await page.waitForFunction(()=>{const i=document.querySelector(".xjwc-answer:last-child .xjwc-productcard img");return i?.complete&&i.naturalWidth>0});
    // An internal product link opens a reader, not a new page or a re-created dialog.
    const originalURL=page.url(),countBefore=await dialog.locator(".xjwc-answer").count();
    const productLink=card.getByRole("link",{name:"查看商品",exact:true});await productLink.scrollIntoViewIfNeeded();
    const chatTop=await dialog.locator(".xjwc-main").evaluate(x=>x.scrollTop);
    await productLink.click();const reader=dialog.locator(".xjwc-reader");await reader.waitFor({state:"visible"});
    await reader.locator("details").first().waitFor({state:"visible",timeout:10000});
    assert.equal(page.url(),originalURL);assert.equal(await page.locator("#product-modal.show").count(),0);assert.equal(await reader.getByRole("link",{name:"另開完整官網頁面"}).getAttribute("target"),"_blank");
    await reader.locator(".xjwc-reader-back").click();assert.equal(await reader.isVisible(),false);assert.equal(await dialog.locator(".xjwc-answer").count(),countBefore);
    assert.ok(Math.abs(await dialog.locator(".xjwc-main").evaluate(x=>x.scrollTop)-chatTop)<=2,"reader changed conversation position");
    await dialog.locator(".xjwc-menu-button").click();await dialog.locator(".xjwc-quick-overlay").waitFor({state:"visible"});assert.equal(await select.evaluate(e=>e===document.activeElement),false);
    await dialog.locator(".xjwc-quick-back").click();assert.ok(Math.abs(await dialog.locator(".xjwc-main").evaluate(x=>x.scrollTop)-chatTop)<=2,"quick return shifted conversation");
    await input.fill("怎麼吃");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"p",/100～300mL/);
    await input.fill("成分");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"p",/鹿角萃取物/);
    await dialog.locator(".xjwc-answer").last().getByRole("link",{name:"原料與飲食知識"}).click();
    await reader.locator("details").first().waitFor({state:"visible",timeout:10000});assert.ok(await reader.locator("details").count()>=20);assert.equal(page.url(),originalURL);
    await reader.locator(".xjwc-reader-back").click();
    await input.fill("怎麼煮");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"p",/排骨湯或雞湯/);
    await dialog.locator(".xjwc-answer").last().getByRole("link",{name:"看日常料理"}).click();
    await reader.locator("details").first().waitFor({state:"visible",timeout:10000});
    assert.ok(await reader.locator("details").count()>=20);assert.equal(page.url(),originalURL);
    await reader.locator("details summary").first().click();await reader.locator(".xjwc-reader-back").click();

    await dialog.locator(".xjwc-menu-button").click();
    await dialog.locator(".xjwc-all-faq").click();
    await dialog.locator(".xjwc-search-results button").filter({hasText:"仙加味的商品都是自行製造嗎？"}).click();
    await expectedAnswer(page,dialog,"p",/委託專業廠商/);
    assert.ok(await dialog.locator(".xjwc-user").count()>=3);
    assert.ok(await dialog.locator(".xjwc-answer").count()>=3);
    assert.ok(!(await dialog.locator(".xjwc-grid").isVisible()));
    assert.ok(await dialog.locator("form").evaluate(f=>{const r=f.getBoundingClientRect(),d=f.closest("dialog").getBoundingClientRect();return r.bottom<=d.bottom+1&&r.height>44}));

    await input.fill("龜鹿膏多少錢");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/價格及購買/);
    assert.equal(await dialog.locator(`.xjwc-answer:last-child a[href="${HELP}"]`).last().getAttribute("href"),HELP);assert.equal(await dialog.locator(`.xjwc-answer:last-child a[href="${LINE_PRICE_GAO}"]`).getAttribute("href"),LINE_PRICE_GAO);
    assert.equal(await input.inputValue(),"");
    // Quick search stays in the same dialog and may switch product with one tap.
    if(device==="phone"&&path==="index.html"){
      const previous=await dialog.locator(".xjwc-main").evaluate(el=>el.scrollTop);const n=await dialog.locator(".xjwc-answer").count();
      await dialog.locator(".xjwc-menu-button").click();await dialog.locator(".xjwc-search-open").click();
      const search=dialog.locator("#xjwc-search-query"),results=dialog.locator(".xjwc-search-results");
      await search.fill("180cc");await results.getByRole("button",{name:"龜鹿飲180cc鋁袋",exact:true}).click();await expectedAnswer(page,dialog,"h3",/龜鹿飲180cc/);assert.equal(await dialog.locator(".xjwc-answer").count(),n+1);assert.equal(page.url(),originalURL);
      await dialog.locator(".xjwc-menu-button").click();await dialog.locator(".xjwc-search-open").click();await search.fill("隨機不存在字串");assert.ok(await results.getByRole("button",{name:/直接詢問/}).isVisible());
      for(const term of ["80cc","130ml","180cc玻璃罐","30cc鋁袋"]){await search.fill(term);assert.ok(await results.getByRole("button",{name:/直接詢問/}).isVisible());}
      await search.fill("60毫升");assert.ok(await results.getByRole("button",{name:/參仲四物飲/}).isVisible());assert.ok(await results.getByRole("button",{name:/龜鹿活力飲/}).isVisible());
      await search.fill("１８０ 毫升");assert.ok(await results.getByRole("button",{name:"龜鹿飲180cc鋁袋",exact:true}).isVisible());
      await dialog.locator(".xjwc-search-clear").click();await dialog.locator('[data-scope="faq"]').click();await search.fill("試喝");assert.ok(await results.getByRole("button",{name:/試喝/}).count()>0);
      await dialog.locator(".xjwc-quick-back").click();assert.equal(page.url(),originalURL);assert.equal(await dialog.locator(".xjwc-search-panel").isVisible(),false);assert.ok(await dialog.locator("#xjwc-question").isVisible());
    }
    await input.fill("我想知道網路上另外那個");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/先確認您想了解哪一方面/);assert.ok(await dialog.locator(".xjwc-answer").last().locator(".xjwc-choice button").count()>=4);
    if(device==="phone"&&path==="index.html"){
      for(const q of ["已經匯款但還沒收到商品","還沒收到","我要取消試喝","付款了","查訂單","試喝出貨了嗎","試喝寄出了嗎","出貨了嗎","試喝還沒出貨","試喝還沒領到"]){
        await input.fill(q);await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/讓專人協助您/);
        const latest=dialog.locator(".xjwc-answer").last();
        assert.equal(await latest.locator('a[href*="line.me"]').count(),1);
        assert.equal(await latest.getByRole("link",{name:"用 LINE 找客服"}).getAttribute("href"),HELP);
        assert.equal(await latest.locator(".xjwc-choice button").count(),0);
        assert.equal(await latest.getByRole("link",{name:/購買|試喝/}).count(),0);
      }
      for(const [q,title] of [["我要人工，試喝",/人工客服/],["想詢問購買方式、找客服",/人工客服/],["請不要下單",/了解，先不購買/],["先不要訂購",/了解，先不購買/],["不用訂購",/了解，先不購買/]]){
        await input.fill(q);await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",title);
        const latest=dialog.locator(".xjwc-answer").last();
        assert.equal(await latest.locator('a[href*="line.me"]').count(),1);
        assert.equal(await latest.getByRole("link",{name:"用 LINE 找客服"}).getAttribute("href"),HELP);
        assert.equal(await latest.locator(".xjwc-choice button,.xjwc-next button,.xjwc-productcard").count(),0);
      }
      for(const q of ["不想購買，只想試喝","不用訂購，怎麼申請試喝","不想要找客服，我想試喝"]){
        await input.fill(q);await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/試喝方式/);
        const latest=dialog.locator(".xjwc-answer").last();
        assert.equal(await latest.locator(`a[href="${LINE_TRIAL}"]`).count(),1);
        assert.equal(await latest.locator('a[href*="line.me"]').count(),2);
        assert.equal(await latest.locator(".xjwc-productcard").count(),0);
      }
      for(const [q,title] of [["不想要找客服，龜鹿膏怎麼煮",/龜鹿膏.*料理搭配/],["不用找客服，龜鹿膏成分",/龜鹿膏.*成分/],["不想找客服",/可以先在這裡查詢/]]){
        await input.fill(q);await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",title);
      }
      await input.fill("180ml");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/180cc/);
      await input.fill("130ml想購買");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/沒有相符的容量/);assert.equal(await dialog.locator(".xjwc-answer").last().locator('a[href*="line.me"]').count(),0);
      await input.fill("60ml怎麼買");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/請選擇您想了解的商品/);assert.equal(await dialog.locator(".xjwc-answer").last().locator(".xjwc-choice button").count(),2);
    }
    await input.fill("30cc鋁袋怎麼買");await dialog.locator(".xjwc-send").click();await expectedAnswer(page,dialog,"h3",/確認龜鹿飲包裝/);
    assert.equal(await dialog.locator(".xjwc-answer").last().locator(".xjwc-choice button").count(),2);
    assert.equal(await dialog.locator(".xjwc-answer").last().locator('a[href*="line.me"]').count(),0);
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
  // Reproduce the user's short iPhone in-app viewport: a 420px visible
  // region, then 260px with a software keyboard. Ensure cards and form
  // remain independently reachable, not merely present in the DOM.
  const ctx=await browser.newContext({viewport:{width:390,height:420},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const page=await ctx.newPage();
  await page.goto(base+"index.html?concierge=compact",{waitUntil:"domcontentloaded"});
  const launcher=page.locator("#xjw-concierge-launcher"),dialog=page.locator("#xjw-concierge");
  await launcher.click();
  await page.waitForFunction(()=>document.querySelectorAll("#xjwc-product option").length===12);
  const short=await dialog.evaluate(x=>{
    const r=x.getBoundingClientRect(),v=visualViewport?.height||innerHeight,m=x.querySelector(".xjwc-main"),mr=m.getBoundingClientRect(),first=x.querySelector(".xjwc-starters button").getBoundingClientRect();
    return {top:r.top,h:r.height,v,main:mr.height,firstVisible:first.top>=mr.top-1&&first.bottom<=mr.bottom+1,scroll:m.scrollHeight>m.clientHeight,formInside:m.contains(x.querySelector("form"))};
  });
  assert.ok(short.top>=-1&&short.h>=short.v-2&&short.main>=120&&!short.formInside,JSON.stringify(short));
  await dialog.screenshot({path:"visual-evidence-"+engine+"/concierge-compact-initial.png"});
  await dialog.locator(".xjwc-menu-button").click();
  const last=dialog.locator(".xjwc-grid .xjwc-q").last();await last.scrollIntoViewIfNeeded();
  assert.ok(await last.evaluate(e=>{const m=e.closest(".xjwc-overlay-scroll").getBoundingClientRect(),r=e.getBoundingClientRect();return r.top>=m.top-1&&r.bottom<=m.bottom+1;}));
  await last.click();await expectedAnswer(page,dialog,"h3",/人工客服/);
  await page.setViewportSize({width:390,height:260});
  await page.waitForFunction(()=>{let d=document.querySelector("#xjw-concierge");return Math.abs(d.getBoundingClientRect().height-(visualViewport?.height||innerHeight))<=2;});
  await dialog.locator("#xjwc-question").scrollIntoViewIfNeeded();
  await dialog.locator("#xjwc-question").fill("龜鹿膏多少錢");
  await dialog.locator(".xjwc-send").click();
  await expectedAnswer(page,dialog,"h3",/價格及購買/);
  await dialog.locator(".xjwc-close").click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),"xjw-concierge-launcher");
  await ctx.close();
  console.log("PASS",engine,"compact phone 390x420 and reduced visual viewport 390x260");
  for(const mode of ["partial","total"]){
    const failureContext=await browser.newContext({viewport:{width:390,height:720},isMobile:true,hasTouch:true});
    const failPage=await failureContext.newPage();
    await failPage.goto(base+"index.html?concierge="+mode,{waitUntil:"networkidle"});
    const sourceCounts={};
    await failPage.route(/(?:public-product-master|ai-answers|partner-catalog)\.json(?:\?|$)/,async route=>{
      const name=new URL(route.request().url()).pathname.split("/").pop();
      sourceCounts[name]=(sourceCounts[name]||0)+1;
      if(mode==="total"||(name==="public-product-master.json"&&sourceCounts[name]===1))return route.fulfill({status:503,body:"temporarily unavailable"});
      return route.continue();
    });
    await failPage.locator("#xjw-concierge-launcher").click();
    const d=failPage.locator("#xjw-concierge"), notice=d.locator(".xjwc-source-status"),tryAgain=d.locator(".xjwc-retry");
    await notice.waitFor({state:"visible"});
    assert.ok((await tryAgain.boundingBox()).height>=44);
    assert.equal(await notice.locator("a").getAttribute("href"),base+"products.html");
    if(mode==="partial"){
      assert.equal(await d.locator("select option").count(),8);
      await d.locator(".xjwc-menu-button").click();await d.locator("select").selectOption("uboss-sizhenbao");await d.locator(".xjwc-quick-back").click();
      await tryAgain.click();
      await failPage.waitForFunction(()=>document.querySelectorAll("#xjwc-product option").length===12);
      assert.equal(await d.locator("select").inputValue(),"uboss-sizhenbao");
      assert.equal(await notice.isVisible(),false);
      assert.deepEqual(sourceCounts,{"public-product-master.json":2,"ai-answers.json":1,"partner-catalog.json":1});
    }else{
      assert.equal(await d.locator("select option").count(),1);
      await d.locator("#xjwc-question").fill("龜鹿膏成分");
      await d.locator(".xjwc-send").click();
      await expectedAnswer(failPage,d,"h3",/部分商品資料暫時無法載入/);
      await d.locator(".xjwc-menu-button").click();await d.locator('[data-question="trial"]').click();
      await expectedAnswer(failPage,d,"h3",/請先查看正式試喝說明/);
      assert.equal(await d.locator(".xjwc-answer").last().locator("a").first().getAttribute("href"),base+"trial.html");
      await tryAgain.click();await tryAgain.waitFor({state:"hidden"});
      assert.deepEqual(sourceCounts,{"public-product-master.json":2,"ai-answers.json":2,"partner-catalog.json":2});
      await d.locator(".xjwc-menu-button").click();await d.locator('[data-question="help"]').click();
      await expectedAnswer(failPage,d,"h3",/人工客服/);
      assert.equal(await d.locator(`.xjwc-answer:last-child a[href="${HELP}"]`).count(),1);
    }
    await failureContext.close();
    console.log("PASS",engine,mode,"source failure, safe links and bounded retry");
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
