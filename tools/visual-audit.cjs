/* Production visual evidence and functional checks for the shared landscape design. */
const fs=require('fs');const {chromium,webkit}=require('playwright');
const engine=process.env.XJW_BROWSER_ENGINE||'chromium';
const base=(process.env.XJW_AUDIT_BASE||'http://127.0.0.1:8765/').replace(/\/?$/,'/');
const indexHtml=fs.readFileSync('index.html','utf8');
const release=(indexHtml.match(/site\.css\?v=([A-Za-z0-9._-]+)/)||[])[1];
if(!release)throw new Error('Current homepage stylesheet cache token missing');
// The complete public-page browser audit already covers every page. This complementary
// landscape pass exercises representative interactive pages with bounded waits.
const pages=['index.html','products.html','choose.html','guide.html','faq.html','brand.html','contact.html','trial.html','recipes.html','knowledge.html','404.html'];
// Pages may intentionally refresh the same stylesheet on different release schedules.
const styleByPage=new Map(pages.filter(file=>file!=='links.html').map(file=>{
 const current=(fs.readFileSync(file,'utf8').match(/site\.css\?v=([A-Za-z0-9._-]+)/)||[])[1];
 if(!current)throw new Error(`Current stylesheet cache token missing on ${file}`);
 return [file,'site.css?v='+current];
}));
const devices={desktop:{width:1440,height:1000},tablet:{width:820,height:1180},phone:{width:390,height:844}};
const dir='visual-evidence-'+engine;fs.mkdirSync(dir,{recursive:true});
const report={engine,base,release,generatedAt:new Date().toISOString(),pages,checks:[],errors:[]};
function check(ok,type,detail){report.checks.push({ok,type,...detail});if(!ok)report.errors.push({type,...detail});}
(async()=>{const browser=await({chromium,webkit}[engine]).launch({headless:true});
for(const [device,viewport]of Object.entries(devices)){
 const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:device==='phone',isMobile:device==='phone',reducedMotion:'reduce'});
 for(const file of pages){const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const response=await page.goto(base+file+'?visual='+release,{waitUntil:'domcontentloaded',timeout:20000});
  check(response.status()===200||(file==='404.html'&&response.status()===404),'http',{file,device,status:response.status()});
  if(file!=='links.html')await page.waitForFunction(()=>window.__XJW_SITE_INITIALIZED__&&document.querySelector('#site-footer .footer-card'),{timeout:8000});
  await page.evaluate(()=>{document.querySelectorAll('img[loading="lazy"]').forEach(img=>{img.loading='eager';});});
  await page.waitForFunction(()=>[...document.images].filter(i=>i.getAttribute('src')).every(i=>i.complete),null,{timeout:4000}).catch(()=>{});
  await page.waitForTimeout(120);
  const audit=await page.evaluate(()=>{
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};
   const imageErrors=[...document.images].filter(visible).filter(i=>!i.complete||!i.naturalWidth).map(i=>i.getAttribute('src'));
   const css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href'));
   const productImages=[...document.images].filter(i=>i.src.includes('/product-main/')&&visible(i)).map(i=>({src:i.src,fit:getComputedStyle(i).objectFit,transform:getComputedStyle(i).transform}));
   const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
   const lum=s=>rgb(s).map(c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
   const contrast=(a,b)=>{a=lum(a);b=lum(b);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
   const contrastErrors=[...document.querySelectorAll('.btn,.header-line-cta,.site-footer h3,.site-footer p,.site-footer a,.footer-legal')].filter(visible).map(e=>{const s=getComputedStyle(e);let p=e;while(p&&getComputedStyle(p).backgroundColor==='rgba(0, 0, 0, 0)')p=p.parentElement;const bg=p?getComputedStyle(p).backgroundColor:'rgb(247,244,237)';return {text:e.textContent.trim().slice(0,80),ratio:contrast(s.color,bg)}}).filter(e=>e.ratio<4.5);
   return{width:innerWidth,scroll:document.documentElement.scrollWidth,images:imageErrors,css,productImages,contrastErrors,h1:document.querySelectorAll('h1').length,canonical:!!document.querySelector('link[rel=canonical]'),schema:!!document.querySelector('script[type="application/ld+json"]'),line:[...document.querySelectorAll('a')].some(a=>/line\.me|lin\.ee/.test(a.href)),mainBg:document.querySelector('.brand-landscape')?getComputedStyle(document.querySelector('.brand-landscape__mountains')).backgroundImage:''};
  });
  check(audit.scroll<=audit.width+1,'horizontal-overflow',{file,device,width:audit.width,scroll:audit.scroll});
  check(!audit.images.length,'image-decode',{file,device,images:audit.images});check(audit.h1===1,'heading',{file,device,count:audit.h1});check(audit.canonical,'canonical',{file,device});check(audit.line,'line-link',{file,device});
  if(file!=='links.html'){check(audit.css.length===1&&audit.css[0]===styleByPage.get(file),'single-style-source',{file,device,css:audit.css,expected:styleByPage.get(file)});check(audit.mainBg.includes('mountains-center'),'continuous-scenery',{file,device});check(!audit.contrastErrors.length,'text-contrast',{file,device,issues:audit.contrastErrors});}
  check(audit.productImages.every(i=>i.fit==='contain'&&i.transform==='none'),'product-original-fit',{file,device,images:audit.productImages});check(!errors.length,'javascript',{file,device,errors});
  await page.screenshot({type:'jpeg',quality:86,path:`${dir}/${device}-${file.replace('.html','')}.jpg`,fullPage:file==='index.html'||file==='products.html'});
  if(file==='index.html'){const scenery=await page.locator('.home-hero').evaluate(e=>{const r=e.getBoundingClientRect(),g=e.querySelector('.brand-landscape__goji'),d=e.querySelector('.brand-landscape__deer'),m=e.querySelector('.brand-landscape__mountains');return{gojiTop:g.getBoundingClientRect().top-r.top,deerTop:d.getBoundingClientRect().top-r.top,mountainTop:m.getBoundingClientRect().top-r.top,deerBottom:d.getBoundingClientRect().bottom-r.top,leadTop:e.querySelector('.hero__lead').getBoundingClientRect().top-r.top,paddingBottom:parseFloat(getComputedStyle(e).paddingBottom),heroImage:getComputedStyle(e).backgroundImage,assets:[...e.querySelectorAll('.brand-landscape>span')].map(s=>getComputedStyle(s).backgroundImage)}});check(scenery.gojiTop<=0&&scenery.deerTop<=180&&scenery.mountainTop<=220&&scenery.paddingBottom<=140&&scenery.heroImage==='none'&&(device!=='phone'||scenery.deerBottom<=scenery.leadTop+4),'hero-scenery-from-top',{file,device,...scenery});check(await page.locator('.home-product-showcase__grid a').count()>0,'home-products-preserved',{file,device});}
  if(file==='index.html'&&device==='phone'){
   await page.locator('#menu-btn').click();check(await page.locator('#menu-drawer').getAttribute('aria-hidden')==='false','menu-open',{file,device});await page.screenshot({type:'jpeg',quality:86,path:`${dir}/phone-menu.jpg`,fullPage:file==='index.html'||file==='products.html'});await page.locator('#menu-close').click();check(await page.locator('#menu-drawer').getAttribute('aria-hidden')==='true','menu-close',{file,device});
  }
  if(file==='faq.html'){
   const detail=page.locator('.faq-list details').first();if(await detail.evaluate(e=>e.open))await detail.locator('summary').click();await detail.locator('summary').click();check(await detail.evaluate(e=>e.open),'faq-open',{file,device});await page.screenshot({type:'jpeg',quality:86,path:`${dir}/${device}-faq-open.jpg`,fullPage:file==='index.html'||file==='products.html'});
   const faqInput=page.locator('#faq-search'), faqVisible=page.locator('#faq-results details:not([hidden])');
   const faqTotal=await faqVisible.count();
   for(const term of ['如何詢問試喝？','如何申請試喝','龜鹿飲30cc怎麼申請試喝？','我要試喝']){
    await faqInput.fill(term);
    check(await faqVisible.count()===1&&(await faqVisible.locator('summary').textContent()).includes('龜鹿飲30cc怎麼申請試喝'),'faq-trial-alias-single',{file,device,term});
   }
   await faqInput.fill('如何詢問');check(await faqVisible.count()===1,'faq-trial-partial-search',{file,device});
   await faqInput.fill('如何詢問試喝');const trialSummary=faqVisible.locator('summary');await trialSummary.focus();await trialSummary.press('Enter');
   check(await faqVisible.evaluate(e=>e.open&&e.querySelector('a[href="trial.html"]')&&e.querySelector('a[href="https://lin.ee/sHZW7NkR"]')&&e.textContent.includes('由客服確認資格與安排')),'faq-trial-keyboard-and-direct-links',{file,device});
   await page.locator('#faq-clear').click();check(await faqVisible.count()===faqTotal&&faqTotal===40&&await faqInput.evaluate(e=>e===document.activeElement),'faq-trial-clear-and-focus',{file,device});
   await page.locator('[data-faq-quick="試喝"]').click();check(await faqVisible.filter({hasText:'龜鹿飲30cc怎麼申請試喝'}).count()===1,'faq-trial-quick-filter',{file,device});
   for(const term of ['商品出現在官網，就代表能直接網路購買嗎？','官網上的商品都可以直接結帳嗎？','官網可以直接結帳嗎','能直接網路購買嗎']){
    await faqInput.fill(term);check(await faqVisible.count()===1&&(await faqVisible.locator('summary').textContent())==='商品出現在官網，就代表能直接網路購買嗎？','faq-checkout-alias-single',{file,device,term});
   }
   await faqVisible.locator('summary').press('Enter');
   check(await faqVisible.evaluate(e=>e.open&&!!e.querySelector('a[href="https://lin.ee/sHZW7NkR"]')&&e.textContent.includes('不是每款都能直接網購')&&e.textContent.includes('使用方式')),'faq-checkout-keyboard-and-line',{file,device});
   await page.locator('#faq-clear').click();await page.locator('.faq-jump-panel summary').click();await page.locator('a[href="#faq-product-portions"]').click();
   check(await page.locator('#faq-product-portions').evaluate(e=>e.open&&location.hash==='#faq-product-portions'),'faq-existing-portion-anchor',{file,device});
  }
  if(file==='choose.html'||file==='products.html'){
   const compare=file==='choose.html';
   const query=page.locator(compare?'#choose-current-query':'#catalog-query');
   const cards=page.locator(compare?'#choose-current-products .choose-current-card h3':'#catalog-product-grid .product-card:not([hidden]) h3');
   await query.waitFor({state:'visible'});
   await page.waitForFunction(sel=>document.querySelectorAll(sel).length===11,compare?'#choose-current-products .choose-current-card h3':'#catalog-product-grid .product-card:not([hidden]) h3',{timeout:12000});
   const catalogCases=[['180ml',['product-guilu-drink-180cc.html']],['１８０ ｍＬ',['product-guilu-drink-180cc.html']],['30 毫升',['product-guilu-drink-30cc.html']],['龜鹿飲 180 毫升',['product-guilu-drink-180cc.html']],['龟鹿',['product-guilu-gao.html','product-guilu-drink-30cc.html','product-guilu-drink-180cc.html','product-guilu-vitality.html']],['龜鹿高',['product-guilu-gao.html']],['鹿容粉',['product-luerong-fen.html']],['130ml',[]],['30cc',['product-guilu-drink-30cc.html']],['60ml',['product-jinan-siwuyin.html','product-guilu-vitality.html']],['四珍寶',['product-four-treasures.html']]];
   const catalogLinks=page.locator(compare?'#choose-current-products .choose-current-card__link':'#catalog-product-grid .product-card:not([hidden]) .product-card__actions a');
   for(const [term,expected] of catalogCases){
    await query.fill(term);
    const actual=(await catalogLinks.evaluateAll(nodes=>nodes.map(a=>new URL(a.href).pathname.split('/').pop()))).sort();
    check(JSON.stringify(actual)===JSON.stringify(expected.slice().sort()),'catalog-query-alias',{file,device,term,actual,expected});
   }
   if(compare){await page.locator('#choose-current-reset').click();check(await query.evaluate(e=>e===document.activeElement),'catalog-clear-focus',{file,device});}
   else await query.fill('');
   check(await cards.count()===11,'catalog-clear-eleven',{file,device,count:await cards.count()});
  }
  if(file==='products.html'){
   const buttons=page.locator('[data-product-intro="1"]');const n=await buttons.count();check(n>0,'product-intros',{file,device,count:n});
   for(let i=0;i<n;i++){
    await buttons.nth(i).click();await page.locator('#product-modal.show').waitFor({state:'visible'});
    await page.locator('#product-modal').evaluate(e=>{e.querySelectorAll('img[loading="lazy"]').forEach(i=>{i.loading='eager';});});
    await page.waitForFunction(()=>[...document.querySelectorAll('#product-modal img')].every(i=>i.complete),null,{timeout:4000}).catch(()=>{});
    const modal=await page.locator('#product-modal').evaluate(e=>({broken:[...e.querySelectorAll('img')].filter(i=>!i.naturalWidth).length,fit:[...e.querySelectorAll('img')].every(i=>getComputedStyle(i).objectFit==='contain'&&getComputedStyle(i).transform==='none'),title:e.querySelector('h2')?.textContent,line:!!e.querySelector('.btn-line')}));
    check(!modal.broken&&modal.fit&&modal.line,'product-modal',{file,device,index:i,...modal});
    if(i===0)await page.screenshot({type:'jpeg',quality:86,path:`${dir}/${device}-product-modal.jpg`,fullPage:file==='index.html'||file==='products.html'});await page.locator('#product-modal-close').click();
   }
  }
  if(file==='contact.html'){const logo=await page.locator('.footer-line-logo img').boundingBox();check(logo&&logo.width<=60&&logo.height<=120,'contact-logo-size',{file,device,logo});}
  if(file==='404.html'){
   const actions=await page.locator('main .hero-actions .btn').evaluateAll(links=>links.map(a=>({label:a.textContent.trim(),href:a.href,height:a.getBoundingClientRect().height,width:a.getBoundingClientRect().width})));
   const expected=['回首頁','看產品總覽','看常見問題','用 LINE 找客服'];
   const paths=['index.html','products.html','faq.html'];
   const exactHelp='https://line.me/R/oaMessage/%40762jybnm/?'+encodeURIComponent('找客服');
   check(actions.length===4&&actions.every((a,i)=>a.label===expected[i]&&a.height>=44&&a.width>=44&&a.href===(i===3?exactHelp:new URL(paths[i],base).href)),'404-recovery-actions',{file,device,actions});
  }
  if(file==='knowledge.html'){
   const tabs=page.locator('.knowledge-tab');if(await tabs.count()>1){await tabs.nth(1).click();check((await tabs.nth(1).getAttribute('class')).includes('is-active'),'knowledge-tabs',{file,device});}
  }
 }catch(e){check(false,'exception',{file,device,message:e.message});}finally{await page.close();console.log(`VISUAL ${engine} ${device} ${file}: checks=${report.checks.length} errors=${report.errors.length}`)}
 }
 await context.close();
}
await browser.close();fs.writeFileSync(`${dir}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({engine,pages:pages.length,checks:report.checks.length,errors:report.errors},null,2));if(report.errors.length)process.exitCode=1;
})();
