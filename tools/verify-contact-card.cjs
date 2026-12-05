const { chromium, webkit, devices } = require('playwright');
const fs = require('fs'), assert = require('node:assert/strict');
(async () => {
 const base = 'http://127.0.0.1:8765/';
 const results = [];
 fs.mkdirSync('contact-evidence', {recursive:true});
 for (const [name, type, config] of [
  ['iphone-safari',webkit,devices['iPhone 13']],
  ['android-chrome',chromium,devices['Pixel 7']],
  ['line-mobile-viewport',chromium,{...devices['iPhone 13'],defaultBrowserType:'chromium',userAgent:devices['iPhone 13'].userAgent+' Line/15.0.0'}],
  ['desktop-chrome',chromium,{viewport:{width:1440,height:900}}],
  ['small-iphone',webkit,{viewport:{width:320,height:568}}],
  ['landscape-phone',chromium,{viewport:{width:844,height:390}}]
 ]) {
  const browser=await type.launch();
  const page=await browser.newPage(config);
  const errors=[];page.on('pageerror', e=>errors.push(e.message));
  const response=await page.goto(base+'links.html');
  assert.equal(response.status(),200);await page.locator('.logo').waitFor();await page.waitForLoadState('networkidle');
  const state=await page.evaluate(()=>({
   overflow:document.documentElement.scrollWidth>innerWidth,
   allVisible:[...document.querySelectorAll('.logo,h1,.hub-primary,.hub-tile')].every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&getComputedStyle(e).visibility==='visible'}),
   images:[...document.images].every(i=>i.complete&&i.naturalWidth>0),
   links:[...document.querySelectorAll('.hub-grid > a')].map(a=>a.getAttribute('href')),
   clipped:[...document.querySelectorAll('.hub-grid a,h1,.tagline')].some(e=>e.scrollWidth>e.clientWidth),
   exposedPrivateLinks:[...document.querySelectorAll('a[href]')].some(a=>{const href=a.getAttribute('href');return href.startsWith('tel:')||href.includes('.vcf')||href.includes('~')}),
   logoRatio:document.querySelector('.logo').naturalWidth/document.querySelector('.logo').naturalHeight
  }));
  assert.equal(state.overflow,false);assert.equal(state.allVisible,true);assert.equal(state.clipped,false);assert.equal(state.images,true);assert.deepEqual(state.links,['https://lin.ee/sHZW7NkR','index.html','products.html','trial.html','choose.html']);
  assert.equal(await page.getByRole('heading',{level:1,name:'仙加味',exact:true}).count(),1);
  assert.equal(await page.locator('nav.hub-social a').count(),4);
  for (const [label, dest] of [['龜鹿飲試喝','trial.html'],['商品怎麼選','choose.html']]) {
   await page.getByRole('link',{name:new RegExp(label)}).click();
   await page.waitForURL(base+dest);
   await page.goto(base+'links.html');
  }
  assert.equal(errors.length,0);
  assert.equal(state.exposedPrivateLinks,false);
  await page.screenshot({path:'contact-evidence/'+name+'.png',fullPage:true});
  for (const alias of ['business-card.html','zheng-tong.html']) for (const suffix of ['', '?src=legacy&next=https%3A%2F%2Fexample.invalid%2F%3Fx%3Dy#contact-alias']) {
   const target = base+'links.html'+suffix;
   await page.goto(base+alias+suffix);
   await page.waitForURL(target);
   assert.equal(page.url(),target);
   await page.getByRole('heading',{level:1,name:'仙加味',exact:true}).waitFor();
   assert.equal(await page.locator('a.hub-primary').getAttribute('href'),'https://lin.ee/sHZW7NkR');
  }
  assert.equal(errors.length,0);
  results.push({name,...state,officialLine:true,aliasVerified:true,errors});
  await browser.close();
 }
 fs.writeFileSync('contact-evidence/results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exit(1)});
