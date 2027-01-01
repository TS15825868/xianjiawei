const fs=require('fs');const {chromium,webkit}=require('playwright');
const currentMaster=JSON.parse(fs.readFileSync('public-product-master.json','utf8'));
const currentProducts=currentMaster.products||[];
const partnerProducts=JSON.parse(fs.readFileSync('partner-catalog.json','utf8')).products.filter(p=>p.public===true&&p.id&&p.brand&&p.image&&p.page);
const catalogProductCount=currentProducts.length+partnerProducts.length;
if(!currentProducts.length||currentMaster.productCount!==currentProducts.length||new Set(currentProducts.map(p=>p.id)).size!==currentProducts.length)throw new Error('Current public product authority inconsistent');
const base=process.env.AUDIT_BASE||'http://127.0.0.1:8765/';
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const pages=[...sitemap.matchAll(/<loc>https:\/\/ts15825868\.github\.io\/xianjiawei\/([^<]+\.html)<\/loc>/g)].map(m=>m[1]);
// Each page can intentionally use its own cache token. Compare against the same
// page in this release, not the homepage's tokens.
function sharedStylesheets(html){return [...html.matchAll(/<link\b[^>]*\bhref=["'](site\.css(?:\?[^"']*)?)["'][^>]*>/gi)].map(m=>m[1]);}
function hasOneVersionedStylesheet(urls){return urls.length===1&&/^site\.css\?v=[A-Za-z0-9._-]+$/.test(urls[0]);}
const expectedAssets=new Map(pages.filter(file=>file!=='links.html').map(file=>{
  const raw=fs.readFileSync(file,'utf8');
  const css=sharedStylesheets(raw);
  const js=[...raw.matchAll(/<script\b[^>]*\bsrc=["'](site\.js\?v=[A-Za-z0-9._-]+)["'][^>]*>/gi)].map(m=>m[1]);
  if(!hasOneVersionedStylesheet(css)||js.length!==1)throw new Error(file+': expected one versioned shared stylesheet and runtime');
  return [file,{css:css[0],js:js[0]}];
}));
const visualPages=new Set(['links.html','index.html','products.html','product-guilu-gao.html','brand.html','guide.html','faq.html','contact.html','choose.html','trial.html','recipes.html','knowledge.html','why-guilu.html']);
const coreVisualPages=new Set(['links.html','index.html','products.html','brand.html','why-guilu.html']);
(async()=>{const out='diagnostics/brand-20261003';fs.mkdirSync(out,{recursive:true});let failures=[];let checks=[];
for(const [engine,type] of Object.entries({chromium,webkit})){const browser=await type.launch();for(const [device,viewport] of Object.entries({desktop:{width:1440,height:1000},tablet:{width:768,height:1024},mobile:{width:390,height:844},android:{width:412,height:915},small:{width:320,height:740}})){const context=await browser.newContext({viewport,deviceScaleFactor:1});for(const file of pages){const p=await context.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(base+file,{waitUntil:'domcontentloaded'});if(file!=='links.html'){await p.waitForFunction(()=>Boolean(document.documentElement.dataset.xjwRuntime)&&Boolean(document.querySelector('#site-header')?.children.length),null,{timeout:12000});}await p.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,left:0,behavior:'instant'}));await p.waitForTimeout(220);await p.evaluate(()=>{document.documentElement.style.setProperty('scroll-behavior','auto','important');document.body?.style.setProperty('scroll-behavior','auto','important');window.scrollTo({top:0,left:0,behavior:'instant'})});await p.waitForFunction(()=>Math.abs(window.scrollY)<=1,null,{timeout:3000});await p.waitForTimeout(60);const r=await p.evaluate(()=>({paper:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+1,broken:[...document.images].filter(i=>i.offsetWidth>0&&i.complete&&!i.naturalWidth).map(i=>i.src),manifest:document.querySelector('link[rel="manifest"]')?.getAttribute('href'),cta:[...document.querySelectorAll('.btn-primary,.btn-line,.header-line-cta')].filter(x=>x.offsetWidth>0).map(x=>{const s=getComputedStyle(x);return{text:x.textContent.trim(),bg:s.backgroundColor,bgImage:s.backgroundImage,border:s.borderTopColor,color:s.color,kind:x.matches('#recipe-quick-pick .recipe-quick-toggle > summary.btn-primary')?'recipe-picker':x.matches('.recipe-utility > a.btn-line[data-line-message]')?'recipe-line':'',href:x.getAttribute('href')}}),name:document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content,pagePlan:document.documentElement.dataset.xjwPagePlan||'',preCoreAddons:document.documentElement.dataset.xjwPreCoreAddons||'',criticalAddons:document.documentElement.dataset.xjwCriticalAddons||'',deferredAddons:document.documentElement.dataset.xjwDeferredAddons||'',scripts:[...document.scripts].map(s=>(s.getAttribute('src')||'').split('?')[0].split('/').pop()).filter(Boolean),links:[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))}));if(r.overflow||r.broken.length||errs.length||r.name!=='仙加味'||!r.manifest)failures.push({engine,device,file,...r,errs});const layout=await p.evaluate(()=>{const visible=el=>{if(!el)return false;const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&r.width>1&&r.height>1};const rect=o=>o?{left:o.left,top:o.top,right:o.right,bottom:o.bottom,width:o.width,height:o.height}:null;const header=document.querySelector('.site-header');const first=[...document.querySelectorAll('main.page > .breadcrumb,main.page > .hero,main.page > .product-detail-hero,main.page > section,main.page > article')].find(visible);const hr=header&&visible(header)?header.getBoundingClientRect():null,fr=first?first.getBoundingClientRect():null;const firstDocumentTop=fr?fr.top+window.scrollY:null;const headerOverlap=hr&&fr?Math.max(0,hr.height-firstDocumentTop):0;const clipped=[];for(const el of document.querySelectorAll('main h1,main h2,main h3,main p,main li,main .btn,main summary,.site-footer a,.site-footer button')){if(!visible(el)||el.closest('details:not([open])'))continue;const er=el.getBoundingClientRect();let parent=el.parentElement;while(parent&&parent!==document.body&&parent!==document.documentElement){const ps=getComputedStyle(parent),pr=parent.getBoundingClientRect();const ox=ps.overflowX,oy=ps.overflowY;const xClip=(ox==='hidden'||ox==='clip')&&(er.left<pr.left-1||er.right>pr.right+1);const yClip=(oy==='hidden'||oy==='clip')&&(er.top<pr.top-1||er.bottom>pr.bottom+1);if(xClip||yClip){clipped.push({text:(el.textContent||'').trim().slice(0,80),tag:el.tagName,parent:parent.className||parent.id||parent.tagName,xClip,yClip});break;}parent=parent.parentElement;}}const selfClipped=[];for(const el of document.querySelectorAll('h1,h2,h3,p,li,.btn,summary')){if(!visible(el)||el.closest('details:not([open])'))continue;const s=getComputedStyle(el);const lc=parseInt(s.webkitLineClamp||'0',10)||0;if(!lc&&((['hidden','clip'].includes(s.overflowY)&&el.scrollHeight>el.clientHeight+2)||(['hidden','clip'].includes(s.overflowX)&&el.scrollWidth>el.clientWidth+2)))selfClipped.push({text:(el.textContent||'').trim().slice(0,80),tag:el.tagName});}return{scrollY:window.scrollY,firstDocumentTop,header:rect(hr),first:rect(fr),headerOverlap,clipped:clipped.slice(0,20),selfClipped:selfClipped.slice(0,20)};});if(layout.headerOverlap>2)failures.push({engine,device,file,error:'fixed header overlaps first content',layout});if(layout.clipped.length)failures.push({engine,device,file,error:'visible text/control clipped by overflow ancestor',clipped:layout.clipped});if(layout.selfClipped.length)failures.push({engine,device,file,error:'visible text/control self-clipped',items:layout.selfClipped});if(r.paper!=='rgb(247, 244, 237)')failures.push({engine,device,file,error:'brand paper',paper:r.paper});const recipeCta=(kind)=>r.cta.filter(x=>x.kind===kind);if(file==='recipes.html'&&(recipeCta('recipe-picker').length!==1||recipeCta('recipe-line').length!==1))failures.push({engine,device,file,error:'recipe CTA controls missing or duplicated'});const badCta=r.cta.filter(x=>{if(file==='recipes.html'&&x.kind==='recipe-picker')return x.text!=='食譜快選⌄'||x.bg!=='rgb(247, 240, 228)'||x.border!=='rgb(191, 170, 139)'||x.color!=='rgb(11, 31, 59)';if(file==='recipes.html'&&x.kind==='recipe-line'){const u=new URL(x.href||'#',base);return x.text!=='LINE 詢問搭配'||x.bg!=='rgba(0, 0, 0, 0)'||x.border!=='rgba(0, 0, 0, 0)'||x.color!=='rgb(121, 31, 35)'||u.origin!=='https://line.me'||decodeURIComponent(u.pathname)!=='/R/oaMessage/@762jybnm/'||u.search.length<2;}const paint=`${x.bg} ${x.bgImage}`;const red=paint.includes('rgb(104, 32, 35)')||paint.includes('rgb(147, 45, 49)')||paint.includes('rgb(79, 23, 25)');const gold=['rgb(176, 138, 71)','rgb(198, 157, 80)','rgb(182, 155, 112)'].includes(x.border);return !red||!gold;});if(badCta.length)failures.push({engine,device,file,error:'CTA brand red/gold',cta:badCta});if(file==='links.html'&&!r.links.includes('https://lin.ee/sHZW7NkR'))failures.push({engine,device,file,error:'LINE missing'});const manifestPath=(r.manifest||'').split('?')[0];if(file==='links.html'&&manifestPath!=='links.webmanifest')failures.push({engine,device,file,error:'links manifest mismatch',manifest:r.manifest});if(file!=='links.html'&&manifestPath!=='site.webmanifest')failures.push({engine,device,file,error:'site manifest mismatch',manifest:r.manifest});
if(file!=='links.html'){
  const expected=expectedAssets.get(file);
  const actual=await p.evaluate(()=>{
    const local=(selector,attr,file)=>Array.from(document.querySelectorAll(selector),el=>el.getAttribute(attr)).filter(url=>url&&url.split('?')[0]===file);
    return {css:local('link[rel="stylesheet"]','href','site.css'),js:local('script[src]','src','site.js')};
  });
  if(actual.css.length!==1||actual.css[0]!==expected.css||actual.js.length!==1||actual.js[0]!==expected.js)failures.push({engine,device,file,error:'shared asset tags differ from this page in the release',expected,actual});
}
if(file==='index.html'&&['site-customer-display-v20260812.js','site-dm-authority-v20260811.js','site-official-product-variants.js','site-mascot-placement-v20260812.js'].some(x=>r.scripts.includes(x)))failures.push({engine,device,file,error:'home loaded unrelated detail-page addons',scripts:r.scripts});
if(file==='index.html'&&(!r.scripts.includes('site-media-modal-final-v20260814.js')||!r.scripts.includes('site-product-image-safety.js')))failures.push({engine,device,file,error:'homepage shared product preview modules missing',scripts:r.scripts});
if(file==='products.html'&&(!r.scripts.includes('site-customer-display-v20260812.js')||!r.scripts.includes('site-dm-authority-v20260811.js')||!r.scripts.includes('site-media-modal-final-v20260814.js')||!r.scripts.includes('site-product-image-safety.js')||!r.scripts.includes('site-official-product-variants.js')))failures.push({engine,device,file,error:'products addon plan incomplete',scripts:r.scripts});
if((file==='choose.html'||file==='faq.html')&&!r.scripts.includes('site-mascot-placement-v20260812.js'))failures.push({engine,device,file,error:'mascot addon missing',scripts:r.scripts});
if((file==='choose.html'||file==='faq.html')&&(r.scripts.includes('site-customer-display-v20260812.js')||r.scripts.includes('site-dm-authority-v20260811.js')))failures.push({engine,device,file,error:'non-product page loaded product data addons',scripts:r.scripts});
if(file==='products.html'&&device==='mobile'){const modalButtons=p.locator('[data-product-id]:visible .product-card__img');const modalCount=await modalButtons.count();if(modalCount!==catalogProductCount)failures.push({engine,device,file,error:'product modal buttons must match current public authority',count:modalCount,expected:catalogProductCount});for(let mi=0;mi<modalCount;mi++){const button=modalButtons.nth(mi);let modalOpened=false,modalError='';for(let attempt=0;attempt<2&&!modalOpened;attempt++){if(attempt){await p.evaluate(()=>document.getElementById('product-modal')?.classList.remove('show'));await p.waitForTimeout(120);}await button.scrollIntoViewIfNeeded();await button.click({force:attempt>0});try{await p.waitForFunction(()=>document.getElementById('product-modal')?.classList.contains('show'),null,{timeout:5000});modalOpened=true;}catch(error){modalError=error.message;}}if(!modalOpened){failures.push({engine,device,file,error:'product modal failed to open',index:mi,message:modalError});continue;}const mr=await p.evaluate(()=>{const modal=document.getElementById('product-modal');const clean=v=>String(v||'').replace(/\s+/g,' ').trim();const key=v=>clean(v).replace(/[，。！？；：、｜|（）()「」『』【】\s\-–—→←＋+]/g,'').toLowerCase();const blocks=[...modal.querySelectorAll('h2,h3,p,li')].filter(x=>x.offsetWidth>0).map(x=>clean(x.textContent)).filter(x=>x.length>=8);const seen=new Set(),duplicates=[];for(const value of blocks){const k=key(value);if(k.length<8)continue;if(seen.has(k))duplicates.push(value);else seen.add(k);}return{title:clean(modal.querySelector('#product-modal-title')?.textContent),sections:[...modal.querySelectorAll('.modal-section h3')].map(x=>clean(x.textContent)),duplicates,main:Boolean(modal.querySelector('.modal-gallery img')),spec:clean(modal.querySelector('.modal-preview__spec')?.textContent),detailLinks:modal.querySelectorAll('.modal-actions [data-product-page-direct="1"]').length,nestedIntro:modal.querySelectorAll('[data-product-intro="1"]').length,line:Boolean([...modal.querySelectorAll('a[href]')].some(a=>/line\.me|lin\.ee/i.test(a.href))),summary:Boolean(modal.querySelector('.modal-intro__desc'))};});const mo=await p.evaluate(()=>{const modal=document.getElementById('product-modal'),panel=modal?.querySelector('.product-modal__panel'),close=modal?.querySelector('#product-modal-close'),title=modal?.querySelector('#product-modal-title');const pr=panel?.getBoundingClientRect(),cr=close?.getBoundingClientRect(),tr=title?.getBoundingClientRect();const hit=(a,b)=>a&&b?Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)):0;const top=cr?document.elementFromPoint(cr.left+cr.width/2,cr.top+cr.height/2):null;return{panel:pr?{left:pr.left,right:pr.right,top:pr.top,bottom:pr.bottom}:null,closeHit:Boolean(close&&(top===close||close.contains(top))),closeTitleOverlap:hit(cr,tr)};});if(!mo.panel||mo.panel.left<-1||mo.panel.right>viewport.width+1||!mo.closeHit||mo.closeTitleOverlap>2)failures.push({engine,device,file,error:'product modal covered or outside viewport',index:mi,geometry:mo});if(!mr.title||!mr.spec||!mr.main||mr.detailLinks!==1||mr.nestedIntro!==0||!mr.line||mr.summary||mr.duplicates.length)failures.push({engine,device,file,error:'modal content audit failed',index:mi,modal:mr});if(mr.duplicates.length)failures.push({engine,device,file,error:'modal duplicate copy',index:mi,duplicates:mr.duplicates});await p.locator('#product-modal-close').click();await p.waitForFunction(()=>!document.getElementById('product-modal')?.classList.contains('show'),null,{timeout:3000});}}
if(file==='why-guilu.html'){const gold=await p.evaluate(()=>{const s=document.querySelector('#guilu-choose.section--brand-gold'),h=s?.querySelector('.section-heading h2'),d=s?.querySelector('.section-heading > p:last-child'),cs=e=>e?getComputedStyle(e):null;return{exists:Boolean(s&&h&&d),bg:cs(s)?.backgroundColor||'',h:cs(h)?.color||'',p:cs(d)?.color||''};});if(!gold.exists||![gold.h,gold.p].every(color=>{const rgb=v=>(v.match(/[\d.]+/g)||[]).slice(0,3).map(Number);const lum=v=>rgb(v).map(c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);const bg=gold.bg==='rgba(0, 0, 0, 0)'?'rgb(247, 244, 237)':gold.bg;return(Math.max(lum(color),lum(bg))+.05)/(Math.min(lum(color),lum(bg))+.05)>=4.5}))failures.push({engine,device,file,error:'brand gold surface invalid',gold});}await p.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,left:0,behavior:'instant'}));await p.waitForTimeout(90);const footerOverlap=await p.evaluate(()=>{const f=document.querySelector('.floating-line-cta');if(!f||getComputedStyle(f).display==='none')return[];const fr=f.getBoundingClientRect(),area=r=>Math.max(0,r.width*r.height),hit=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));return[...document.querySelectorAll('.site-footer a,.site-footer button')].filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&r.width>1&&r.height>1&&r.bottom>0&&r.top<innerHeight;}).map(el=>{const r=el.getBoundingClientRect(),overlap=hit(fr,r),ratio=overlap/Math.max(1,Math.min(area(fr),area(r)));return{text:(el.textContent||'').trim().slice(0,70),ratio};}).filter(x=>x.ratio>.08);});if(footerOverlap.length)failures.push({engine,device,file,error:'floating LINE overlaps footer control',items:footerOverlap});await p.evaluate(()=>window.scrollTo({top:0,left:0,behavior:'instant'}));await p.waitForTimeout(90);if(file==='knowledge.html'){
const state=await p.evaluate(()=>{
  const visible=el=>{
    if(!el||el.closest('details:not([open])')||!el.getClientRects().length)return false;
    for(let item=el;item;item=item.parentElement){
      const style=getComputedStyle(item);
      if(item.hidden||style.display==='none'||style.visibility!=='visible'||Number(style.opacity)===0)return false;
    }
    return true;
  };
  const main=document.querySelector('main');
  const start=main?.querySelector('#knowledge-start');
  const library=main?.querySelector('nav#knowledge-library');
  const hasLink=(scope,path)=>visible(scope?.querySelector('a[href="'+path+'"]'));
  return{
    title:main?.querySelector('h1')?.textContent?.trim()||'',
    guide:hasLink(start,'guide.html'),
    portions:hasLink(start,'faq.html#faq-product-portions'),
    recipes:hasLink(start,'recipes.html'),
    faq:hasLink(start,'faq.html'),
    trial:hasLink(start,'trial.html'),
    more:visible(library)&&
      ['why-guilu.html','hanfang-baike.html','ingredients.html','video.html','sources.html'].every(path=>hasLink(library,path)&&main.querySelectorAll('a[href="'+path+'"]').length===1)&&
      !main.querySelector('a[href^="craft.html"]')
  };
});
if(Object.values(state).some(value=>!value))failures.push({engine,device,file,error:'knowledge navigation missing a visible entry or extension topic',state});
}
if(file==='index.html'&&device==='mobile'){const menuBtn=p.locator('.menu-btn').first();if(await menuBtn.count()){await menuBtn.click();await p.waitForTimeout(320);const menuState=await p.evaluate(()=>{const menu=document.querySelector('.site-menu'),panel=document.querySelector('.site-menu__panel'),close=document.querySelector('.menu-close');const pr=panel?.getBoundingClientRect(),cr=close?.getBoundingClientRect(),top=cr?document.elementFromPoint(cr.left+cr.width/2,cr.top+cr.height/2):null;return{open:Boolean(menu?.classList.contains('open')),panel:pr?{left:pr.left,right:pr.right,top:pr.top,bottom:pr.bottom}:null,closeHit:Boolean(close&&(top===close||close.contains(top)))};});if(!menuState.open||!menuState.panel||menuState.panel.left<-1||menuState.panel.right>viewport.width+1||!menuState.closeHit)failures.push({engine,device,file,error:'mobile menu covered or outside viewport',menuState});await p.locator('.menu-close').click();await p.waitForTimeout(260);}}if(file==='faq.html'&&(device==='mobile'||device==='small')){
  const field=p.locator('#faq-search'), results=p.locator('#faq-results details:not([hidden])');
  const all=await results.count();
  for(const [query,label] of [
    ['龜鹿膏可以跟雞湯一起煮嗎？','龜鹿膏可以跟湯一起煮嗎？'],
    ['龜鹿膏可以跟雞湯一起煮嗎?','龜鹿膏可以跟湯一起煮嗎？'],
    ['龜鹿膏可以跟雞湯一起煮嗎','龜鹿膏可以跟湯一起煮嗎？'],
    ['龜鹿膏 雞湯','龜鹿膏可以跟湯一起煮嗎？'],
    ['多少錢','價格、活動與庫存在哪裡確認？'],
    ['可以自取嗎','商品是否能自取或配送？'],
    ['我要試喝','龜鹿飲30cc怎麼申請試喝？'],
    ['幾天會到','商品是否能自取或配送？'],
  ]){
    await field.fill(query);
    const summaries=await results.locator('summary').allTextContents();
    if(summaries.length!==1||summaries[0]!==label)failures.push({engine,device,file,error:'FAQ question mapping',query,summaries});
  }
  await field.fill('龜鹿膏可以跟雞湯一起煮嗎？');
  if(await results.count()===1){
    await results.locator('summary').click();
    if(!await results.locator('p').first().isVisible())failures.push({engine,device,file,error:'FAQ answer not visible'});
  }
  await field.fill('火星電車zzqq');
  const help=p.locator('#faq-no-results a'),directHelp=p.locator('.faq-human-help');
  const supportHref='https://line.me/R/oaMessage/%40762jybnm/?'+encodeURIComponent('找客服');
  const helpBox=await help.boundingBox(), directBox=await directHelp.boundingBox();
  if(await results.count()!==0||!await help.isVisible()||await help.getAttribute('href')!==supportHref||!helpBox||helpBox.height<44||helpBox.width<44)
    failures.push({engine,device,file,error:'FAQ no-result support action'});
  if(!await directHelp.isVisible()||await directHelp.getAttribute('href')!==supportHref||!directBox||directBox.height<48||directBox.width<44)
    failures.push({engine,device,file,error:'FAQ always-visible support action'});
  await p.locator('#faq-clear').click();
  if(await results.count()!==all||await help.isVisible())failures.push({engine,device,file,error:'FAQ clear failed'});
}
if(file==='choose.html'){
  const q=p.locator('#choose-current-query'), reset=p.locator('#choose-current-reset'), cards=p.locator('#choose-current-products .choose-current-card');
  await q.waitFor({state:'visible',timeout:15000});
  const expected=await cards.count(), before=p.url();
  const qb=await q.boundingBox(), rb=await reset.boundingBox();
  if(!qb||!rb||qb.height<44||rb.height<44||qb.width<44||rb.width<44||!expected) failures.push({engine,device,file,error:'choose search control touch targets',qb,rb,expected});
  await p.locator('[data-category="powder"]').click();
  await q.fill('３０ ＣＣ');
  if(await cards.count()!==1||await cards.locator('a').getAttribute('href')!=='product-guilu-drink-30cc.html'||await p.locator('[data-category="all"]').getAttribute('aria-pressed')!=='true') failures.push({engine,device,file,error:'choose search not global or normalized size mismatch'});
  await q.fill('不存在xyz');
  if(await cards.count()!==0||!(await p.locator('#choose-current-status').textContent()).includes('找不到符合')) failures.push({engine,device,file,error:'choose search no result'});
  await reset.click();
  if(await cards.count()!==expected||await q.inputValue()!==''||p.url()!==before) failures.push({engine,device,file,error:'choose clear failed or navigation changed'});
}
if(file==='faq.html'){
  const live=p.locator('#faq-results details:not([hidden])'), field=p.locator('#faq-search');
  if(await live.count()!==40)failures.push({engine,device,file,error:'FAQ complete question inventory'});
  for(const [category,count] of [['商品與選購',12],['使用與保存',10],['訂購與服務',13],['品牌與安全',5]]){
    const chip=p.locator('[data-faq-quick="'+category+'"]');
    const box=await chip.boundingBox();
    await chip.click();
    const groups=await p.locator('#faq-results .faq-topic:not([hidden])').evaluateAll(els=>els.map(e=>e.dataset.faqCategory));
    if(await live.count()!==count||groups.length!==1||groups[0]!==category||await chip.getAttribute('aria-pressed')!=='true'||!box||box.width<44||box.height<44)
      failures.push({engine,device,file,error:'FAQ category and touch target',category,groups,count:await live.count()});
  }
  // A new query clears category scope and returns an exact result site-wide.
  await field.fill('我要試喝');
  if(await live.count()!==1||await live.first().locator('summary').textContent()!=='龜鹿飲30cc怎麼申請試喝？')
    failures.push({engine,device,file,error:'FAQ search after category'});
   // The old duplicate question must still return the same card with direct actions.
   await field.fill('如何詢問試喝？');
   if(await live.count()!==1||await live.first().locator('summary').textContent()!=='龜鹿飲30cc怎麼申請試喝？')
     failures.push({engine,device,file,error:'FAQ former trial question alias'});
  for(const query of ['商品出現在官網，就代表能直接網路購買嗎？','官網上的商品都可以直接結帳嗎？','官網可以直接結帳嗎','能直接網路購買嗎']){
    await field.fill(query);
    if(await live.count()!==1||await live.first().locator('summary').textContent()!=='商品出現在官網，就代表能直接網路購買嗎？')
      failures.push({engine,device,file,error:'FAQ checkout question alias',query});
  }
  // Existing direct-link anchors reopen a filtered result without losing other questions.
  await p.evaluate(()=>{location.hash='#faq-product-portions'});
  await p.waitForFunction(()=>document.querySelector('#faq-product-portions')?.open&&document.querySelectorAll('#faq-results details:not([hidden])').length===40);
  await p.evaluate(()=>{history.replaceState(null,'',location.pathname+location.search)});
  const panel=p.locator('.faq-resource-panel'), panelSummary=panel.locator('summary');
  if(await panel.getAttribute('open')!==null)failures.push({engine,device,file,error:'FAQ resource panel should start compact'});
  await panelSummary.click();
  const resourceLinks=panel.locator('.faq-resource-links a');
  if(await resourceLinks.count()!==6||!await resourceLinks.first().isVisible())failures.push({engine,device,file,error:'FAQ resource shortcuts lost'});
  await panelSummary.click();
  const cardBox=await live.first().locator('summary').boundingBox();
  if(!cardBox||cardBox.height<54||cardBox.width<44)failures.push({engine,device,file,error:'FAQ answer full-row touch target',cardBox});
  // The plus/minus indicator must agree with the native details state in both engines.
  const first=live.first(), summary=first.locator('summary');
  if(await first.getAttribute('open')!==null)await summary.click();
  const marker=()=>summary.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^["']|["']$/g,''));
  const closedMarker=await marker();
  await summary.click();
  const openedMarker=await marker(), expanded=await first.getAttribute('open')!==null;
  if(closedMarker!=='＋'||openedMarker!=='－'||!expanded)failures.push({engine,device,file,error:'FAQ expand/collapse indicator does not match details state',closedMarker,openedMarker,expanded});
  await summary.click();
}
if(file==='faq.html'){const detail=p.locator('#faq-results details').first();if(await detail.count()){if(await detail.getAttribute('open')!==null)await detail.locator('summary').click();await detail.locator('summary').click();if(await detail.getAttribute('open')===null)failures.push({engine,device,file,error:'FAQ failed'});}}
if(file==='recipes.html'&&device==='mobile'){
  const field=p.locator('#recipe-search-input');
  const results=p.locator('[data-recipe-search-results] a');
  const cases=[['玉米蛋花湯','soup-corn-egg'],['白木耳甜湯','sweet-snow-pear'],['味噌豆腐湯','soup-seaweed-tofu'],['紅棗桂圓茶','tea-longan-red-date'],['香菇豆腐','shiitake-tofu']];
  for(const [query,id] of cases){
    await field.fill(query);
    const hrefs=await results.evaluateAll(links=>links.map(link=>link.getAttribute('href')));
    if(hrefs.length!==1||hrefs[0]!=='#'+id)failures.push({engine,device,file,error:'natural recipe search alias did not match',query,id,hrefs});
  }
  if(await results.count()===1){
    await results.first().click();
    const detail=p.locator('#shiitake-tofu > .recipe-card__details');
    if(await detail.getAttribute('open')===null)failures.push({engine,device,file,error:'recipe search result did not expand recipe'});
    if(await detail.getAttribute('open')!==null)await detail.locator('summary').click();
  }
  await p.locator('[data-recipe-search-clear]').click();
  if(await field.inputValue()!==''||await results.count()!==0||await p.locator('.recipe-quick-groups').getAttribute('hidden')!==null)
    failures.push({engine,device,file,error:'recipe search reset did not restore quick groups'});
  await p.evaluate(()=>{history.replaceState(null,'',location.pathname+location.search);window.scrollTo({top:0,left:0,behavior:'instant'});});
}
if((device==='mobile'&&visualPages.has(file))||(device==='desktop'&&coreVisualPages.has(file)))await p.screenshot({path:`${out}/${engine}-${device}-${file}.png`,fullPage:true});checks.push({engine,device,file,pass:!r.overflow&&!r.broken.length&&!errs.length});if(engine==='chromium'&&device==='desktop'&&file==='index.html'){await p.waitForTimeout(2100);const delayed=await p.evaluate(()=>[...document.scripts].map(s=>(s.getAttribute('src')||'').split('?')[0].split('/').pop()).filter(Boolean));if(!delayed.includes('site-public-content-cleanup-v20260809.js')||!delayed.includes('site-public-image-retirement-v20260812.js'))failures.push({engine,device,file,error:'deferred homepage addons did not load',scripts:delayed});if(['site-customer-display-v20260812.js','site-dm-authority-v20260811.js','site-official-product-variants.js','site-mascot-placement-v20260812.js'].some(x=>delayed.includes(x)))failures.push({engine,device,file,error:'deferred homepage loaded unrelated detail-page addons',scripts:delayed});}await p.close();}await context.close();}await browser.close();}
for(const file of pages){const raw=fs.readFileSync(file,'utf8');if(raw.includes('\\n'))failures.push({file,error:'public html contains literal backslash-n'});}
const sitemapRaw=fs.readFileSync('sitemap.xml','utf8');if(sitemapRaw.includes('\\n'))failures.push({error:'sitemap contains literal \\n'});
for(const file of ['links.html','index.html']){const html=fs.readFileSync(file,'utf8');if(!html.includes('name="color-scheme" content="light"'))failures.push({file,error:'light color scheme metadata missing'});if(!html.includes('name="apple-mobile-web-app-capable" content="yes"'))failures.push({file,error:'apple standalone metadata missing'});if(!html.includes('name="apple-mobile-web-app-status-bar-style" content="default"'))failures.push({file,error:'apple status bar metadata missing'});}
function xjwVisibleBlocks(raw){const body=String(raw).replace(/<head[\s\S]*?<\/head>/gi,'').replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'');const blocks=[];for(const m of body.matchAll(/<(h1|h2|h3|p|li|summary|figcaption|small)[^>]*>([\s\S]*?)<\/\1>/gi)){const t=m[2].replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#\d+;/g,' ').replace(/\s+/g,' ').trim();if(t.length>=8)blocks.push(t);}return blocks;}
function xjwCopyKey(value){return String(value||'').replace(/[，。！？；：、｜|（）()「」『』【】\s\-–—→←＋+]/g,'').toLowerCase();}
// Distinct approved SKUs may share an exact package specification. Keep duplicate
// prose blocked; allow repeated spec-only blocks only up to the number of approved SKUs.
const specificationCounts=new Map();
for(const product of [...currentProducts,...partnerProducts]){
  const spec=product.spec||product.specification||product.size;
  if(typeof spec!=='string'||!spec.trim())continue;
  const key=xjwCopyKey(spec);
  specificationCounts.set(key,(specificationCounts.get(key)||0)+1);
}
for(const file of pages){
  let html=fs.readFileSync(file,'utf8');
  if(file==='recipes.html'){
    // Identical section navigation is not duplicate customer-facing prose.
    const links=/<p class="recipe-return"><a href="#recipe-quick-pick">回到搜尋與分類 ↑<\/a><\/p>/g;
    if([...html.matchAll(links)].length!==3||!/<nav\b[^>]*\bid="recipe-quick-pick"/.test(html))
      failures.push({file,error:'recipe return navigation missing, duplicated or misdirected'});
    html=html.replace(links,'');
  }
  const blocks=xjwVisibleBlocks(html);const seen=new Map();
  for(const text of blocks){
    if(/^對應商品：/.test(text))continue;
    const key=xjwCopyKey(text);if(key.length<8)continue;
    const count=(seen.get(key)||0)+1;seen.set(key,count);
    const specKey=xjwCopyKey(text.replace(/^規格\s*[：:]\s*/,''));
    const limit=['products.html','brand-facts.html'].includes(file)?(specificationCounts.get(specKey)||1):1;
    if(count>limit)failures.push({file,error:'duplicate visible copy block',text});
  }
}
const copyData=JSON.parse(fs.readFileSync('data.json','utf8'));
if(copyData.offers)failures.push({file:'data.json',error:'duplicate offers copy source remains'});
for(const key of ['choose','guide','recipes'])if(copyData.pageContent?.[key])failures.push({file:'data.json',error:'duplicate pageContent copy source remains',key});
for(const product of copyData.products||[]){const usage=new Set(product.usage||[]);const overlap=(product.storage||[]).filter(item=>usage.has(item));if(overlap.length)failures.push({file:'data.json',error:'product usage/storage duplicate',product:product.id,overlap});}
const coreCopyRaw=fs.readFileSync('site-core-v410.js','utf8');
if(coreCopyRaw.includes('modal-intro__desc'))failures.push({file:'site-core-v410.js',error:'modal repeats product summary'});
if(coreCopyRaw.includes('product-purpose'))failures.push({file:'site-core-v410.js',error:'product card repeats purpose and description'});
if(coreCopyRaw.includes('offers?.comboOffers')||coreCopyRaw.includes('pageContent?.choose')||coreCopyRaw.includes('pageContent?.recipes'))failures.push({file:'site-core-v410.js',error:'legacy duplicate copy fallback remains'});
const guideRaw=fs.readFileSync('guide.html','utf8');if(guideRaw.includes('id="guide-steps"'))failures.push({file:'guide.html',error:'duplicate dynamic guide surface remains'});
const productsRaw=fs.readFileSync('products.html','utf8');if(productsRaw.includes('product-list-note'))failures.push({file:'products.html',error:'duplicate product instruction section remains'});
const siteRuntimeRaw=fs.readFileSync('site.js','utf8');
if(!siteRuntimeRaw.includes('PRODUCT_DATA_PAGES')||!siteRuntimeRaw.includes('scheduleDeferredScripts')||!siteRuntimeRaw.includes('criticalAddons(PAGE)'))failures.push({file:'site.js',error:'page-scoped addon loader missing'});
if(siteRuntimeRaw.includes('Promise.all([loadScript(PRODUCT_DISPLAY),loadScript(DM_AUTHORITY),loadScript(MEDIA_MODAL)'))failures.push({file:'site.js',error:'legacy unconditional addon bundle remains'});
const homeRaw=fs.readFileSync('index.html','utf8');
if(/rel="preload"[^>]+brand-story\.png/.test(homeRaw))failures.push({file:'index.html',error:'unused homepage brand-story preload'});
if(/images\/product-main\/[^"]+"[^>]+loading="eager"/.test(homeRaw))failures.push({file:'index.html',error:'homepage product showcase must lazy-load'});
if((homeRaw.match(/width="362" height="700"/g)||[]).length<1)failures.push({file:'index.html',error:'official logo intrinsic ratio missing'});
// Verify the current canonical public account ID, not the retired vanity URL.
const officialSocial=['https://www.facebook.com/XJW00702569','https://www.instagram.com/xianjiawei.tw/','https://www.threads.net/@xianjiawei.tw','https://lin.ee/sHZW7NkR'];
function readOrganizationFromHtml(html){
  const nodes=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const data=JSON.parse(m[1]);return data['@graph']||[data.about||data];});
  return nodes.find(node=>node['@type']==='Organization'&&node.name==='仙加味');
}
for(const [file,org] of [['index.html',readOrganizationFromHtml(homeRaw)],['links.html',readOrganizationFromHtml(fs.readFileSync('links.html','utf8'))],['geo-data.json',JSON.parse(fs.readFileSync('geo-data.json','utf8'))['@graph'].find(node=>node['@type']==='Organization'&&node.name==='仙加味')]]){
  if(!Array.isArray(org?.sameAs)||officialSocial.some(url=>!org.sameAs.includes(url)))failures.push({file,error:'organization official social sameAs missing or inconsistent'});
}
const coreRaw=fs.readFileSync('site-core-v410.js','utf8');
if(!coreRaw.includes('querySelectorAll("[data-line-message]")'))failures.push({file:'site-core-v410.js',error:'LINE prefill hydration missing'});
if(/line-qr-official\.png[^>]+loading="eager"/.test(coreRaw))failures.push({file:'site-core-v410.js',error:'footer LINE QR must lazy-load'});
for(const file of ['product-guilu-gao.html','product-guilu-drink-30cc.html','product-guilu-drink-180cc.html','product-luerong-fen.html']){const html=fs.readFileSync(file,'utf8');if(!html.includes('"@type":"BreadcrumbList"'))failures.push({file,error:'BreadcrumbList missing'});}
for(const file of ['product-guilu-tangkuai.html','product-guilu-jiao.html']){const html=fs.readFileSync(file,'utf8');if(!/noindex/i.test(html)||/"@type"\s*:\s*"Product"/.test(html))failures.push({file,error:'retired product must remain a non-public noindex tombstone'});}
const trialLine=fs.readFileSync('trial-line.html','utf8');if(!hasOneVersionedStylesheet(sharedStylesheets(trialLine))||!trialLine.includes('data-page="trial-line"')||!trialLine.includes('site.webmanifest?v=20261003')||!trialLine.includes('apple-mobile-web-app-title" content="仙加味"')||!trialLine.includes('images/trial/trial-poster-small-boss-official-v20260814.jpg')||!trialLine.includes('https://line.me/R/oaMessage/%40762jybnm/'))failures.push({error:'trial-line redirect bridge invalid'});
const m=JSON.parse(fs.readFileSync('site.webmanifest'));const lm=JSON.parse(fs.readFileSync('links.webmanifest'));if(m.name!=='仙加味'||m.short_name!=='仙加味'||m.id!=='./'||m.start_url!=='./index.html'||!m.icons.some(x=>x.purpose==='maskable'))failures.push({error:'site manifest invalid',manifest:m});if(lm.name!=='仙加味'||lm.short_name!=='仙加味'||lm.id!=='./links.html'||lm.start_url!=='./links.html'||!lm.icons.some(x=>x.purpose==='maskable'))failures.push({error:'links manifest invalid',manifest:lm});fs.writeFileSync(out+'/report.json',JSON.stringify({base,pages,checks,manifests:{site:m,links:lm},failures},null,2));console.log(JSON.stringify({checks:checks.length,failures},null,2));if(failures.length)process.exit(1);})().catch(e=>{console.error(e);process.exit(1)});
