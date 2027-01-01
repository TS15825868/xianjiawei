const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const read=p=>fs.readFileSync(p,'utf8');const trial="我從仙加味官網試喝頁進來，想申請龜鹿飲30cc試喝組。",choose="我從仙加味官網怎麼選頁面進來，想請你幫我比較產品。";const url=t=>'https://line.me/R/oaMessage/%40762jybnm/?'+encodeURIComponent(t);
// Entry-source CTAs first appeared on 2026-11-19. Their sitemap dates can
// advance after significant content updates; the exact canonical page must
// still have one real, non-future date no earlier than that rollout.
const entrySourceIntroduced='2026-11-19';
const todayTaipei=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
function assertEntrySourceLastmod(path,sitemap=read('sitemap.xml'),today=todayTaipei){
  const loc='https://ts15825868.github.io/xianjiawei/'+path;
  const entries=[...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([,entry])=>entry)
    .filter(entry=>[...entry.matchAll(/<loc>([^<]*)<\/loc>/g)].some(([,value])=>value===loc));
  assert.equal(entries.length,1,path+' exact canonical sitemap entry');
  const locs=[...entries[0].matchAll(/<loc>([^<]*)<\/loc>/g)].map(([,value])=>value);
  assert.deepEqual(locs,[loc],path+' exactly one canonical location');
  const dates=[...entries[0].matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map(([,date])=>date);
  assert.equal(dates.length,1,path+' exactly one sitemap lastmod');
  const [date]=dates;
  assert.match(date,/^\d{4}-\d{2}-\d{2}$/,path+' ISO sitemap lastmod');
  const instant=new Date(date+'T00:00:00Z');
  assert.ok(!Number.isNaN(instant.getTime())&&instant.toISOString().slice(0,10)===date,path+' real sitemap lastmod');
  assert.ok(date>=entrySourceIntroduced&&date<=today,path+' sitemap lastmod must be within the published content period');
}
test('entry-source date validation rejects wrong or duplicate canonical URLs, impossible, stale and future dates',()=>{
  const loc='https://ts15825868.github.io/xianjiawei/trial.html';
  const entry=(date,url=loc)=>'<url><loc>'+url+'</loc><lastmod>'+date+'</lastmod></url>';
  assert.doesNotThrow(()=>assertEntrySourceLastmod('trial.html',entry('2026-12-14'),'2026-12-25'));
  for(const xml of [entry('2026-11-18'),entry('2026-02-30'),entry('2026-12-26'),entry('2026-12-14',loc+'?wrong=1'),entry('2026-12-14')+entry('2026-12-14'),entry('2026-12-14').replace('</lastmod>','</lastmod><lastmod>2026-12-14</lastmod>')]){
    assert.throws(()=>assertEntrySourceLastmod('trial.html',xml,'2026-12-25'));
  }
});
function visibleInternalLinkText(html, expectedHref) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .filter(([,attrs])=>{
      const link=attrs.match(/(?:^|\s)href\s*=\s*(["'])([^"']*)\1/i)?.[2];
      return link===expectedHref && !/(?:^|\s)hidden(?:\s|=|$)|aria-hidden\s*=\s*["']true["']|display\s*:\s*none/i.test(attrs);
    })
    .map(([,attrs,body])=>body.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u00a0/gi,' ').replace(/\s+/g,' ').trim())
    .filter(Boolean);
}
function labels30ccTrial(text) {
  const visible=text.replace(/\s+/g,'');
  return /(?:^|[^0-9])30cc/i.test(visible) && /試喝/.test(visible) && !/(?:^|[^0-9])180cc/i.test(visible);
}

test('website core supplies exact trial/choose messages accepted by LINE PR 159',()=>{const s=read('site-core-v410.js');const start=s.indexOf('function normalizeLineMessage('),end=s.indexOf('function buildShell()',start);const c={getLineId:()=> '@762jybnm'};vm.runInNewContext(s.slice(start,end)+'\nthis.message=pageLineMessage;this.link=buildLineAutoLink;',c);for(const [k,v] of [['trial',trial],['choose',choose]]){assert.equal(c.message(k),v);assert.equal(c.link(v),url(v));}assert.equal(c.link('申請試喝'),url('申請試喝'));});
test('static trial and choose links preserve source even without JS; product inquiry unchanged',()=>{const t=read('trial.html'),c=read('choose.html');assert.equal(t.split('data-line-message="'+trial+'" href="'+url(trial)+'"').length-1,2);assert(c.includes('data-line-message="'+choose+'" href="'+url(choose)+'"'));for(const v of ['30cc玻璃罐','180cc鋁袋'])assert(t.includes('data-line-message="我想了解龜鹿飲'+v+'的價格與目前方案。"'));assert(t.includes('3罐試喝品免費，運費自付'));});
test('trial bridge auto and manual destination are identical, no client personal fields',()=>{const t=read('trial-line.html');assert(t.includes("const target='"+url(trial)+"';"));assert(t.includes('id="line" class="btn" href="'+url(trial)+'"'));assert(t.includes('noindex,follow'));assert(!url(trial).includes('utm_'));});

test('voluntary referral entry preserves exact explicit self-report and ordinary trial links',()=>{const t=read('trial.html');const referral='我是經親友介紹認識仙加味，想申請龜鹿飲30cc試喝組。';assert.equal(t.split('data-line-message="'+referral+'" href="'+url(referral)+'"').length-1,1);assert.equal(t.split('data-line-message="'+trial+'" href="'+url(trial)+'"').length-1,2);assert(t.includes('若您是經親友介紹認識仙加味'));assert(t.includes('每位顧客、電話及地址限申請一次'));assert(t.includes('readonly value="https://ts15825868.github.io/xianjiawei/trial.html"'));assertEntrySourceLastmod('trial.html');});

test('B2B and contact entry retain explicit self-report without Javascript; product pages link trial terms',()=>{const b2b='我從仙加味官網合作頁進來，想進行商家合作。',contact='我從仙加味官網聯絡頁進來，想詢問產品、規格、使用方式或購買配送。',home='我從仙加味官網進來，想詢問產品、試喝、購買或合作。';const c=read('contact.html'),h=read('index.html');assert(c.includes('data-b2b-inquiry href="'+url(b2b)+'"'));assert(c.includes('data-line-message="'+contact+'" href="'+url(contact)+'"'));assert(h.includes('data-line-message="'+home+'" href="'+url(home)+'"'));for(const p of ['product-guilu-drink-30cc.html','product-guilu-drink-180cc.html']){assert.ok(visibleInternalLinkText(read(p),'trial.html').some(labels30ccTrial),p+' must visibly link to the 30cc trial, not an 180cc trial');assertEntrySourceLastmod(p);}assert(c.includes('也可直接輸入「商家合作」'));});

test('four product pages preserve exact opt-in source with or without script, without changing product or trial details',()=>{for(const [label,path,original] of [["龜鹿膏","product-guilu-gao.html","我想了解龜鹿膏100g的使用與購買方式。"],["龜鹿飲30cc玻璃罐","product-guilu-drink-30cc.html","我想了解龜鹿飲30cc玻璃罐的使用、交期與購買方式。"],["龜鹿飲180cc鋁袋","product-guilu-drink-180cc.html","我想了解龜鹿飲180cc鋁袋的使用、交期與購買方式。"],["鹿茸粉","product-luerong-fen.html","我想了解鹿茸粉75g的使用與購買方式。"]]){const msg='我從仙加味官網'+label+'商品頁進來，'+original;const page=read(path);assert.equal(page.split('data-line-message="'+msg+'"').length-1,2);assert.equal(page.split('href="'+url(msg)+'"').length-1,2);assertEntrySourceLastmod(path);}});


test('homepage four starting points retain existing destinations and disclose trial shipping at entry',()=>{const html=read('index.html');const quick=html.match(/<section class="section home-choice-section" id="home-quick-start"[\s\S]*?<\/section>/)?.[0];assert.ok(quick);const actual=[...quick.matchAll(/<a class="home-quick-entry[^"]*" href="([^"]+)">/g)].map(x=>x[1]);assert.deepEqual(actual,['trial.html','choose.html','knowledge.html','faq.html']);assert.match(quick,/3 罐試喝品免費，運費自付/);assert.match(html,/@media\(max-width:760px\)\s*\{\s*body\[data-page="home"\] #home-quick-start \.home-quick-entry-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(html,/#home-quick-start \.home-quick-entry\{min-height:70px/);assert.match(html,/#home-quick-start \.home-quick-entry__detail\{[^}]*font-size:14px/);assert.ok(html.includes('id="home-product-carousel"'));assert.ok(html.includes('data-line-message="我從仙加味官網進來，想詢問產品、試喝、購買或合作。"'));});


test('chooser shows both drink sizes together with script-free product, trial and portion routes',()=>{
  const html=read('choose.html');
  const comparison=html.match(/<section class="section choose-drink-compare" id="choose-drink-compare"[\s\S]*?<\/section>/)?.[0];
  assert.ok(comparison);
  assert.match(html,/<a href="#choose-drink-compare">比較龜鹿飲兩種包裝/);
  assert.match(comparison,/<h3>30cc 玻璃罐<\/h3>[\s\S]*?<strong>30cc／罐<\/strong>[\s\S]*?href="product-guilu-drink-30cc.html"/);
  assert.match(comparison,/<h3>180cc 鋁袋<\/h3>[\s\S]*?<strong>180cc／包<\/strong>[\s\S]*?href="product-guilu-drink-180cc.html"/);
  assert.ok(visibleInternalLinkText(comparison,'trial.html').some(label=>labels30ccTrial(label)&&label.includes('運費')),'the comparison must visibly link to 30cc trial conditions and shipping fees');
  assert.match(comparison,/href="faq.html#faq-product-portions"/);
  assert.match(html,/id="choose-current-filters"/);
  assert.match(html,/id="choose-current-products"/);
});


test('trial quote and fast handoff require prepaid delivery, not COD; structured page agrees',()=>{
  for(const path of ['trial.html','trial-line.html']){
    const html=read(path),view=html.split('<body')[1];
    assert.match(view,/運費須先付款，不使用貨到付款/);
    assert.match(view,/7-11店到店60元/);
    assert.match(view,/郵局宅配100元/);
    assert.match(view,/每位顧客、電話及地址限申請一次/);
    assert.match(view,/5～7個工作天/);
    assert.ok(view.includes('href="'+url(trial)+'"'));
  }
  const html=read('trial.html');
  assert.match(html,/<h3>確認收件資料與運費<\/h3>[\s\S]*?先付運費。不使用貨到付款/);
  assert.match(html,/收件資料及運費付款確認後安排製作/);
  const ld=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.match(ld.description,/運費須先付，不使用貨到付款/);
});
test('legacy public card alias points straight to official links and preserves query/anchor',()=>{
  const html=read('zheng-tong.html');
  assert.match(html,/http-equiv="refresh" content="0;url=links.html"/);
  assert.match(html,/rel="canonical" href="https:\/\/ts15825868\.github\.io\/xianjiawei\/links\.html"/);
  assert.match(html,/<a href="links.html">/);
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  let got;
  vm.runInNewContext(script,{location:{search:'?utm_source=card',hash:'#contact',replace:href=>{got=href}}});
  assert.equal(got,'links.html?utm_source=card#contact');
});


test('trial link source guard rejects lookalike destinations and 180cc trial labels',()=>{
  const html='<a href="trial.html?wrong=1">30cc 試喝</a><a hidden href="trial.html">30cc 試喝</a><a href="trial.html">180cc 試喝</a><a href="trial.html">試喝僅限 <strong>30cc</strong> 玻璃罐</a>';
  const labels=visibleInternalLinkText(html,'trial.html');
  assert.deepEqual(labels,['180cc 試喝','試喝僅限 30cc 玻璃罐']);
  assert.deepEqual(labels.filter(labels30ccTrial),['試喝僅限 30cc 玻璃罐']);
  assert.equal(labels30ccTrial('30cc 或 180cc 都能試喝'),false);
});

test('homepage and own product pages expose one shortcut per customer task',()=>{
  const home=read('index.html').split('<main')[1].split('</main>')[0];
  for (const href of ['faq.html','products.html','trial.html','contact.html#business-inquiry']) {
    assert.equal(visibleInternalLinkText(home,href).length,1,href);
  }
  const catalog=read('products.html');
  for(const name of ['guilu-gao','guilu-drink-30cc','guilu-drink-180cc','luerong-fen']){
    const file='product-'+name+'.html';
    const page=read(file);
    const content=page.split('<main')[1].split('</main>')[0];
    const afterBreadcrumb=content.replace(/<nav[^>]*aria-label="麵包屑"[^>]*>[\s\S]*?<\/nav>/,'');
    assert.deepEqual(visibleInternalLinkText(content,'#complete-info'),['看成分、用法與保存']);
    assert.equal(visibleInternalLinkText(afterBreadcrumb,'products.html').length,1,file);
    assert.equal(visibleInternalLinkText(content,'choose.html').length,1,file);
    assert.match(page,/<h3 id="product-ingredients">成分<\/h3>/);
    assert.equal(visibleInternalLinkText(catalog,file+'#product-ingredients').length,1,file);
    if(name.includes('drink')){
      assert.deepEqual(visibleInternalLinkText(content,'choose.html#choose-drink-compare'),['並排比較 30cc 和 180cc']);
      assert.equal(visibleInternalLinkText(content,'trial.html').length,1);
    }
  }
});

test('FAQ is a distinct menu destination and not a secondary trial link',()=>{
  const core=read('site-core-v410.js'), faq=read('faq.html'), knowledge=read('knowledge.html');
  assert.match(core,/\{ href: "faq.html", label: "常見問題", keys: \["faq"\] \}/);
  assert.doesNotMatch(core,/href: "knowledge.html"[^\n]+"faq"/);
  assert.match(faq,/<h1>常見問題<\/h1>/);
  assert.match(faq,/<details[^>]+id="faq-product-portions"/);
  assert.doesNotMatch(faq,/<nav class="breadcrumb"[^\n]+knowledge\.html/);
  assert.deepEqual(visibleInternalLinkText(knowledge,'faq.html'),['查看全部問答']);
  assert.deepEqual(visibleInternalLinkText(knowledge,'trial.html'),['看試喝方式']);
});

test('guide puts six product types first with separate storage and still points to the current product pages',()=>{
  const s=read('guide.html');
  for (const id of ['usage-drink','usage-paste','usage-powder','usage-soup','usage-tea','usage-snack','xjw-guide-part-3']){
    assert.equal((s.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
    assert.equal(visibleInternalLinkText(s,'#'+id).length,1,id);
  }
  for (const slug of ['guilu-drink-30cc','guilu-drink-180cc','guilu-gao','luerong-fen','er-zhen-bao','four-treasures','danshen-tea','jinan-siwuyin','guilu-vitality','baumann-ginseng-loquat','sun-e-ginseng-citrus']){
    assert.ok(visibleInternalLinkText(s,'product-'+slug+'.html').length,slug);
  }
  assert.match(s,/100～300mL溫熱水/);
  assert.match(s,/每份 3 公克不是建議食用量/);
});

test('all knowledge pages expose the same ordered section nav and only mark the current page',()=>{
  const pages=['knowledge','guide','recipes','why-guilu','hanfang-baike','ingredients','video','sources'];
  for(const name of pages){
    const s=read(name+'.html');
    const nav=s.match(/<nav class="knowledge-section-nav"[^>]*>[\s\S]*?<\/nav>/g);
    assert.equal(nav?.length,1,name);
    assert.deepEqual([...nav[0].matchAll(/href="([^"]+)"/g)].map(x=>x[1]),pages.map(x=>x+'.html'),name);
    assert.deepEqual([...nav[0].matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map(x=>x[1]),[name+'.html'],name);
    assert.match(s,/<main[^>]+xjw-knowledge-series/);
    assert.doesNotMatch(s,/<div class="xjw-page-map__back"><a href="knowledge.html">回知識專區<\/a>/);
  }
  assert.match(read('knowledge.html'),/id="knowledge-library"/);
  assert.match(read('faq.html'),/<h1>常見問題<\/h1>/); // FAQ keeps its own global menu entry.
});

test('every active product leads to evidence-bounded ingredient explanations', () => {
  const ingredientPage = read('ingredients.html');
  const authority = JSON.parse(read('public-product-master.json'));
  const partnerCatalog = JSON.parse(read('partner-catalog.json'));
  const activeOwn = authority.products.map(product => new URL(product.page).pathname.split('/').pop());
  const activePartner = partnerCatalog.products.filter(product => product.public === true).map(product => product.page);
  const ingredientUrl = 'ingredients.html#ingredient-role-guide';
  assert.match(ingredientPage, /id="ingredient-role-guide"/);
  for (const path of [...activeOwn, ...activePartner]) {
    assert.ok(read(path).includes(ingredientUrl), path + ' links to glossary');
  }
  assert.match(authority.currentSupplyPolicy.rule, /向生技公司直接採購的原廠成品/);
  for (const path of ['product-er-zhen-bao.html', 'product-four-treasures.html']) {
    const page = read(path);
    assert.match(page, /仙加味精選的原廠膏湯塊/);
    assert.doesNotMatch(page, /仙加味自製膏湯塊|是純龜鹿膠/);
    assert.match(page, /<li>葡萄糖胺<\/li>\s*<li>鯊魚軟骨素<\/li>/);
    assert.match(page, /盒上為原廠建議售價。<a href="https:\/\/line\.me\/R\/oaMessage\/%40762jybnm\//);
  }
  assert.match(ingredientPage, /product-baumann-ginseng-loquat\.html#complete-info/);
  assert.match(ingredientPage, /product-sun-e-ginseng-citrus\.html#complete-info/);
});

test('treasure pages keep the original disclosures without republishing figures or daily usage estimates', () => {
  const catalog = JSON.parse(read('partner-catalog.json'));
  for (const [id, path] of [
    ['royalherb-erzhenbao-64', 'product-er-zhen-bao.html'],
    ['uboss-sizhenbao', 'product-four-treasures.html'],
  ]) {
    const product = catalog.products.find(p => p.id === id);
    const page = read(path);
    assert.equal(product.public, true);
    assert.equal(product.nutritionPerServing, undefined);
    assert.doesNotMatch(product.usage.join(' '), /64天|64次|每日適量/);
    assert.doesNotMatch(page, /64天|64次|每份約9\.3公克|<table\b/);
    assert.ok(page.includes('href="images/catalog-real-owner-v20261019/' + id + '-back.png"'));
    assert.match(page, /嬰幼兒、孕婦/);
    assert.match(page, /<h3>產品責任保險<\/h3>/);
  }
  const four = read('product-four-treasures.html');
  assert.match(four, /href="#nutrition-label"/);
  assert.match(four, /<figure id="nutrition-label"[^>]*><a[^>]*href="images\/catalog-real-owner-v20261019\/uboss-sizhenbao-back\.png"/);
  assert.doesNotMatch(read('brand-facts.html'), /每盒64塊、每份約9\.3公克/);
});

test('plain-language ingredient guide links shoppers to labeled products and filters the live card content', () => {
  const page = read('hanfang-baike.html');
  const glossary = read('ingredients.html');
  const card = id => page.match(new RegExp('<article[^>]*id="' + id + '"[^>]*>[\\s\\S]*?</article>'))?.[0] || '';
  for (const [id, pages] of [
    ['ingredient-glucosamine',['product-er-zhen-bao.html','product-four-treasures.html','product-guilu-vitality.html']],
    ['ingredient-shark-cartilage',['product-er-zhen-bao.html','product-four-treasures.html']],
    ['ingredient-gelatin',['product-baumann-ginseng-loquat.html','product-sun-e-ginseng-citrus.html']],
    ['ingredient-citric-acid',['product-sun-e-ginseng-citrus.html']],
  ]) {
    assert.ok(card(id), id);
    for (const link of pages) assert.ok(card(id).includes('href="' + link), id + ' links the label-backed product');
    assert.doesNotMatch(card(id), /改善關節|修復軟骨|補鈣|促進鈣吸收|補充膠原蛋白/);
  }
  assert.ok(glossary.includes('hanfang-baike.html#ingredient-glucosamine'));
  assert.ok(glossary.includes('hanfang-baike.html#ingredient-shark-cartilage'));
  const events = {};
  const query = { value: '', addEventListener: (_,fn) => events.input=fn };
  const status = {};
  const help = { hidden: true };
  const clear = { addEventListener: (name,fn) => events[name==='click'?'clear':name]=fn };
  const quick = Array.from(page.matchAll(/data-ingredient-query="([^"]+)"/g),([,name])=>({
    dataset:{ingredientQuery:name},attrs:{},
    addEventListener(event,fn){assert.equal(event,'click');this.click=fn;},
    setAttribute(name,value){this.attrs[name]=value;}
  }));
  assert.equal(quick.length,6);
  const panel = { hidden: true, querySelectorAll(selector){assert.equal(selector,'[data-ingredient-query]');return quick;} };
  const location = { hash: '' };
  const entries = Array.from(page.matchAll(/<article([^>]*)>([\s\S]*?)<\/article>/g))
    .filter(([,attrs,body]) => attrs.includes('card reveal') && body.includes('ingredient-products__links'))
    .map(([,attrs,body]) => ({
      id: attrs.match(/id="([^"]+)"/)?.[1], textContent: body.replace(/<[^>]+>/g,' '),
      style: {}, scrollIntoView() { this.scrolled = true; },
      querySelectorAll() { return [...body.matchAll(/<a href="([^"]+)"/g)].map(([,href]) => ({getAttribute: () => href})); },
    }));
  vm.runInNewContext(page.match(/<script id="ingredient-filter-script">([\s\S]*?)<\/script>/)[1], {
    document:{ getElementById:id=>({'ingredient-query':query,'ingredient-search':panel,'ingredient-results':status,'ingredient-clear':clear,'ingredient-search-help':help}[id]), querySelectorAll:selector=>{assert.equal(selector,'#ingredient-cards > article');return entries;} },
    addEventListener:(name,fn)=>events[name]=fn, location,
  });
  assert.equal(panel.hidden,false);
  assert.equal(entries.length,32);
  query.value='葡萄糖胺 龜鹿活力飲'; events.input();
  assert.deepEqual(entries.filter(e=>!e.hidden).map(e=>e.id),['ingredient-glucosamine']);
  const matching = text => {
    query.value=text; events.input();
    return entries.map((entry,i)=>entry.hidden ? -1 : i).filter(i=>i>=0);
  };
  assert.ok(matching('上裕花旗參冰橙檸檬軟糖').length>0);
  assert.deepEqual(matching('上裕花旗參冰橙檸檬軟糖'), matching('上裕花旗參冰橙檸檬爽喉軟糖'));
  assert.deepEqual(matching('台灣丹參'), matching('臺灣丹參'));
  assert.ok(matching('台灣丹參').length>0);
  assert.deepEqual(matching('四珍寶精華膏湯塊'), matching('四珍寶'));
  query.value='不存在的食品'; events.input();
  assert.match(status.textContent,/找不到/);
  assert.equal(help.hidden,false);
  const quickGlucosamine=quick.find(b=>b.dataset.ingredientQuery==='葡萄糖胺');
  quickGlucosamine.click();
  assert.equal(query.value,'葡萄糖胺');
  assert.equal(quickGlucosamine.attrs['aria-pressed'],'true');
  assert.equal(help.hidden,true);
  assert.deepEqual(entries.filter(e=>!e.hidden).map(e=>e.id),['ingredient-glucosamine']);
  events.clear();assert.equal(query.value,'');assert.ok(entries.every(e=>!e.hidden));
  assert.ok(quick.every(b=>b.attrs['aria-pressed']==='false'));
  query.value='不存在的食品';events.input();
  location.hash='#ingredient-gelatin'; events.hashchange();
  assert.equal(query.value,'');
  assert.ok(entries.find(e=>e.id==='ingredient-gelatin').scrolled);
  assert.match(status.textContent,/32/);
  assert.match(read('faq.html'),/官方 LINE 查詢/);
  assert.doesNotMatch(read('faq.html'),/歷史優惠價|診所個別報價/);
});

test('ingredient explainers show distinct facts and package names without attached research links', () => {
  const page=read('hanfang-baike.html');
  const find=id=>page.match(new RegExp('<article[^>]+id="'+id+'"[^>]*>[\\s\\S]*?</article>'))?.[0];
  const shark=find('ingredient-shark-cartilage');
  const glucose=find('ingredient-glucosamine');
  assert.match(shark,/長鏈成分/);
  assert.match(shark,/二珍寶、四珍寶的成分表都標示為「鯊魚軟骨素」/);
  assert.doesNotMatch(shark,/https?:\/\/|研究中|商品功效/);
  assert.match(glucose,/胺基糖/);
  assert.doesNotMatch(glucose,/軟骨素/);
  assert.doesNotMatch(glucose,/https?:\/\//);
  assert.match(find('ingredient-chenpi'),/油室/);
  for (const id of ['ingredient-gelatin','ingredient-citric-acid','ingredient-mint','ingredient-red-date','ingredient-deer-velvet','ingredient-tea','ingredient-goji']) {
    assert.ok(find(id), id);
    assert.doesNotMatch(find(id),/https?:\/\//);
  }
});

test('all listed product pages explain ingredients plainly and preserve a separate navigation path', () => {
  const own = JSON.parse(read('public-product-master.json')).products.map(p=>new URL(p.page).pathname.split('/').pop());
  const partner = JSON.parse(read('partner-catalog.json')).products.filter(p=>p.public === true).map(p=>p.page);
  const pages = [...new Set([...own,...partner])];
  assert.equal(pages.length,11);
  for(const page of pages){
    const html=read(page);
    const copy=[...html.matchAll(/<p data-ingredient-plain>([\s\S]*?)<\/p>/g)];
    assert.equal(copy.length,1,page);
    assert.ok(copy[0][1].length>30,page);
    assert.doesNotMatch(copy[0][1],/<a\b|https?:\/\/|修復軟骨|補鈣|改善關節|抗發炎|治療|保證/,page);
    assert.ok(html.includes('ingredients.html#ingredient-role-guide'),page);
  }
  const tea=read('product-danshen-tea.html');
  const variants=[...tea.matchAll(/<article class="product-variant card reveal" id="jianfeng-[^"]+">([\s\S]*?)<\/article>/g)];
  assert.equal(variants.length,6);
  for(const [,html] of variants)assert.equal((html.match(/data-ingredient-variant-note/g)||[]).length,1);
  assert.doesNotMatch(read('hanfang-baike.html'),/class="source-note">資料：/);
});

test('product and tea notes come before ingredient lists while the searchable encyclopedia uses responsive cards', () => {
  for (const page of ['product-guilu-gao.html','product-guilu-drink-30cc.html','product-guilu-drink-180cc.html','product-luerong-fen.html','product-jinan-siwuyin.html','product-guilu-vitality.html','product-four-treasures.html','product-er-zhen-bao.html','product-baumann-ginseng-loquat.html','product-sun-e-ginseng-citrus.html']){
    const html=read(page);
    assert.match(html,/<p data-ingredient-plain>[^]*?<\/p><ul class="list"><li>/,page);
  }
  assert.equal((read('product-danshen-tea.html').match(/<p data-ingredient-variant-note>[^]*?<\/p><ul class="list"><li>/g)||[]).length,6);
  assert.match(read('hanfang-baike.html'),/找原料，看懂成分/);
  assert.match(read('site.css'),/#ingredient-cards > \.card\s*\{[^}]*border-radius/);
  assert.match(read('site.css'),/@media \(max-width: 560px\)\s*\{\s*\.xjw-knowledge-series #ingredient-cards \{grid-template-columns: minmax\(0, 1fr\)/);
});

test('ingredient guide quick links open each ingredient group and use the same glossary definitions', () => {
  const guide = read('ingredients.html');
  const library = read('hanfang-baike.html');
  const options = guide.match(/<nav class="ingredient-guide-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || '';
  const targets = [...options.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
  assert.deepEqual(targets, ['guide-ingredients-guilu', 'guide-ingredients-tea', 'guide-ingredients-candy']);
  for (const id of targets) assert.equal(guide.split('id="' + id + '"').length - 1, 1);
  for (const key of ['ingredient-glucosamine','ingredient-shark-cartilage']) {
    const definition = library.match(new RegExp('id="' + key + '"><h3>[^<]+</h3><p>([^<]+)</p>'))?.[1];
    assert.ok(definition);
    assert.ok(guide.includes(definition + ' <a href="hanfang-baike.html#' + key + '">'));
  }
  assert.equal((guide.match(/class="ingredient-guide-links"/g) || []).length, 7);
  assert.match(guide, /成分名稱、順序與注意事項，以各款實品包裝為準/);
});


test('FAQ, contact and ingredient search expose direct human help independently of normal product entry',()=>{
  const faq=read('faq.html'),contact=read('contact.html'),ingredients=read('hanfang-baike.html');
  const help='https://line.me/R/oaMessage/%40762jybnm/?'+encodeURIComponent('找客服');
  const nav=faq.match(/<nav class="faq-quick-links"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.equal((nav.match(/<a /g)||[]).length,7);
  assert.ok(nav.includes('class="faq-human-help" href="'+help+'"'));
  assert.ok(faq.includes('id="faq-no-results" hidden><a class="faq-search-help" href="'+help+'"'));
  assert.ok(faq.includes('.faq-quick-links a.faq-human-help{min-height:48px'));
  assert.ok(contact.includes('href="'+help+'" rel="noopener noreferrer" target="_blank">用 LINE 找客服</a>'));
  assert.match(faq,/開啟 LINE 後送出「找客服」/);
  assert.match(contact,/開啟 LINE 後送出「找客服」/);
  const ingredientHelp=ingredients.match(/<div id="ingredient-search-help" hidden>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(ingredientHelp);
  assert.ok(ingredientHelp.includes('href="'+help+'" target="_blank" rel="noopener noreferrer">用 LINE 找客服</a>'));
  assert.match(ingredientHelp,/開啟 LINE 後送出「找客服」/);
  assert.doesNotMatch(ingredientHelp,/產品差異/);

});

test('LINE hydration preserves specific accessible action names and all original destination messages',()=>{
  const s=read('site-core-v410.js');
  const routeStart=s.indexOf('function normalizeLineMessage(');
  const routeEnd=s.indexOf('function pageLineMessage(',routeStart);
  const helperStart=s.indexOf('function preserveLineLinkName(');
  const helperEnd=s.indexOf('function renderCurrentPage(',helperStart);
  function link(textContent,attrs={},lineMessage){
    return {textContent,attrs:{...attrs},dataset:{lineMessage},
      getAttribute(name){return this.attrs[name]??null;},
      setAttribute(name,value){this.attrs[name]=value;}};
  }
  const products=link('LINE 商品諮詢',{'aria-label':'用 LINE 詢問仙加味產品'},'看產品');
  const order=link('前往 LINE 詢問／下單',{'aria-label':'前往仙加味官方 LINE 詢問或下單'},'購買清單');
  const plain=link('用 LINE 找客服',{},'找客服');
  const labelled=link('',{'aria-labelledby':'support-caption'},'找客服');
  const icon=link('',{},'申請試喝');
  const doc={querySelectorAll(selector){return ({
    '[data-line-message]':[products,order,plain],
    '[data-line-url]':[labelled,icon]
  })[selector]??[];}};
  const context={document:doc,getLineId:()=> '@762jybnm',escapeAttribute:String,escapeHtml:String};
  vm.runInNewContext(s.slice(routeStart,routeEnd)+'\n'+s.slice(helperStart,helperEnd)+'\nthis.hydrate=hydrateStaticFields;this.button=lineButton;',context);
  context.hydrate();
  assert.equal(products.attrs['aria-label'],'用 LINE 詢問仙加味產品');
  assert.equal(order.attrs['aria-label'],'前往仙加味官方 LINE 詢問或下單');
  assert.notEqual(products.attrs['aria-label'],order.attrs['aria-label']);
  assert.equal(plain.getAttribute('aria-label'),null);
  assert.equal(labelled.getAttribute('aria-label'),null);
  assert.equal(labelled.getAttribute('aria-labelledby'),'support-caption');
  assert.equal(icon.getAttribute('aria-label'),'將開啟仙加味官方 LINE');
  for(const a of [products,order,plain,labelled,icon]){
    assert.equal(a.href,url(a.dataset.lineMessage));
    assert.equal(a.target,'_blank');
    assert.match(a.rel,/noopener/);
  }
  const button=context.button('申請試喝','申請試喝');
  assert.match(button,/>申請試喝<\/a>/);
  assert.doesNotMatch(button,/aria-label=/);
  assert.ok(button.includes('href="'+url('申請試喝')+'"'));
  assert.match(s,/link\.setAttribute\("aria-label", "LINE 詢問產品"\)/);
});

test('not-found recovery provides direct human service, FAQ and usable navigation without script',()=>{
  const html=read('404.html'),body=html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(html,/<meta name="robots" content="noindex,follow"/);
  assert.match(html,/<base href="\/xianjiawei\/"/);
  assert.deepEqual(visibleInternalLinkText(body,'index.html'),['回首頁']);
  assert.deepEqual(visibleInternalLinkText(body,'products.html'),['看產品總覽']);
  assert.deepEqual(visibleInternalLinkText(body,'faq.html'),['看常見問題']);
  assert.deepEqual(visibleInternalLinkText(body,url('找客服')),['用 LINE 找客服']);
  assert.ok(body.includes('data-line-message="找客服" href="'+url('找客服')+'"'));
  assert.match(body,/開啟 LINE 後送出「找客服」/);
  assert.match(body,/@762jybnm/);
  assert.doesNotMatch(body,/我在網站找不到頁面，想詢問仙加味產品/);
  assert.match(html,/\.hero-actions \.btn:focus-visible\{outline:3px/);
  assert.match(html,/body\[data-page="404"\] \.hero-actions \.btn\{width:100%;min-height:48px/);
});


async function runChooseSearchFixture(options={}) {
  class Element {
    constructor(tag) { this.tagName=tag; this.children=[]; this.dataset={}; this.attrs={}; this.handlers={}; this.style={}; this.value=''; this.hidden=false; this.textContent=''; this.classList={toggle:()=>{}}; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children=children; }
    setAttribute(key,value) { this.attrs[key]=value; }
    addEventListener(event,handler) { this.handlers[event]=handler; }
    dispatch(event, extra={}) { this.handlers[event]?.(extra); }
    querySelectorAll(selector) { return this.children.filter(child=>selector==='button' && child.tagName==='button'); }
    focus() { this.focused=true; }
  }
  const ids=Object.fromEntries(['choose-current-products','choose-current-filters','choose-current-status','choose-current-search','choose-current-query','choose-current-reset'].map(id=>[id,new Element('div')]));
  const search=ids['choose-current-search'],query=ids['choose-current-query'],reset=ids['choose-current-reset'];
  search.hidden=true;
  const quick=new Element('a'); quick.dataset.chooseCategory='drink';
  const fixtures={'public-product-master.json':JSON.parse(read('public-product-master.json')),'partner-catalog.json':JSON.parse(read('partner-catalog.json'))};
  let resume; const delayed=new Promise(resolve=>{resume=resolve;});
  const fakeDocument={getElementById:id=>ids[id],querySelectorAll:s=>s==='[data-choose-category]'?[quick]:[],querySelector:()=>null,createElement:tag=>new Element(tag)};
  vm.runInNewContext(read('site-choose-current-catalog.js'),{document:fakeDocument,location:{href:'https://example.com/choose.html'},URL,window:{},fetch:async key=>{await delayed;if(options.failOwn&&key==='public-product-master.json'||options.failPartner&&key==='partner-catalog.json')throw Error('network');return {ok:true,json:async()=>fixtures[key]};}});
  if(options.earlyClick)quick.dispatch('click');
  resume(); await new Promise(resolve=>setImmediate(resolve));
  const cards=()=>ids['choose-current-products'].children.map(card=>card.children[0]?.attrs?.['aria-label']);
  const status=()=>ids['choose-current-status'].textContent;
  const filter=key=>ids['choose-current-filters'].children.find(button=>button.dataset.category===key);
  const type=value=>{query.value=value;query.dispatch('input');};
  return {search,query,reset,quick,cards,status,filter,type,ids};
}
test('choose page has one accessible local product search and clear control',()=>{
  const h=read('choose.html');
  assert.match(h,/id="choose-current-search" class="choose-current-search" hidden/);
  assert.match(h,/<label for="choose-current-query">搜尋商品<\/label>/);
  assert.match(h,/id="choose-current-query" type="search"/);
  assert.match(h,/#choose-current-query\{[^}]*min-height:48px/);
  assert.match(h,/#choose-current-reset\{[^}]*min-height:48px/);
});
test('choose search handles exact catalog authority, normalized sizes, zero results and reset',async()=>{
  const f=await runChooseSearchFixture();
  assert.equal(f.search.hidden,false);
  assert.equal(f.cards().length,11);
  assert(f.cards().every(Boolean));
  f.filter('powder').dispatch('click');f.type('３０ ＣＣ');assert.equal(f.filter('all').attrs['aria-pressed'],'true');assert.deepEqual(f.cards(),['查看龜鹿飲30cc玻璃罐商品介紹']);
  f.type('180 cc');assert.deepEqual(f.cards(),['查看龜鹿飲180cc鋁袋商品介紹']);
  f.type('花旗參 軟糖');assert.equal(f.cards().length,2);
  f.filter('drink').dispatch('click');assert.equal(f.cards().length,0);assert.match(f.status(),/找不到符合/);
  f.reset.dispatch('click');assert.equal(f.cards().length,11);assert.equal(f.query.value,'');assert.equal(f.query.focused,true);assert.equal(f.filter('all').attrs['aria-pressed'],'true');
  f.type('鹿茸粉');assert.equal(f.cards().length,1);
  let prevented=false; f.query.dispatch('keydown',{key:'Escape',preventDefault:()=>{prevented=true;}});
  assert(prevented);assert.equal(f.cards().length,11);
  f.type('丹參茶');f.quick.dispatch('click');assert.equal(f.query.value,'');assert.equal(f.filter('drink').attrs['aria-pressed'],'true');assert.equal(f.cards().length,4);
});
test('choose quick selection during load is honored and partial source warnings persist',async()=>{
  const f=await runChooseSearchFixture({earlyClick:true,failPartner:true});assert.equal(f.filter('drink').attrs['aria-pressed'],'true');assert.equal(f.cards().length,2);assert.match(f.status(),/部分商品資料暫未載入/);
  f.type('不存在');assert.equal(f.cards().length,0);assert.match(f.status(),/部分商品資料暫未載入/);assert.match(f.status(),/找不到符合/);
  f.reset.dispatch('click');assert.equal(f.cards().length,4);assert.match(f.status(),/部分商品資料暫未載入/);assert.doesNotMatch(f.status(),/共 4 項正式公開商品/);
  const g=await runChooseSearchFixture({failOwn:true,failPartner:true});assert.equal(g.search.hidden,true);assert.equal(g.ids['choose-current-products'].children[0].href,'products.html');assert.match(g.status(),/暫時無法載入/);
});

test('public catalog search normalizes only known aliases and true equivalent volume units; exact number boundary',()=>{
 const {terms,match}=require('../site-catalog-search.js');
 const own=JSON.parse(read('public-product-master.json')).products;
 const partner=JSON.parse(read('partner-catalog.json')).products.filter(p=>p.public===true&&p.image&&p.page);
 const items=[...own.map(p=>[p.name,p.specification,p.form]),...partner.map(p=>[p.displayName||p.name,p.size,p.form||p.category])];
 const query=q=>items.filter(p=>match(p.join(' '),terms(q))).map(p=>p[0]);
 for(const [q,n] of [['180ml','龜鹿飲180cc鋁袋'],['１８０ ｍＬ','龜鹿飲180cc鋁袋'],['30 毫升','龜鹿飲30cc玻璃罐'],['龜鹿飲 180 毫升','龜鹿飲180cc鋁袋'],['龜鹿高','龜鹿膏'],['鹿容粉','鹿茸粉'],['30cc','龜鹿飲30cc玻璃罐']])assert.deepEqual(query(q),[n]);
 assert.equal(query('龟鹿').length,4);assert.deepEqual(query('130ml'),[]);
 assert.equal(match('130cc玻璃罐',terms('30ml')),false);
 assert.equal(match('130cc玻璃罐',terms('30cc玻璃罐')),false);
 assert.equal(match('1800cc',terms('180ml')),false);
 assert.equal(match('60毫升 × 12入／盒',terms('60ml')),true);
 assert.equal(match('1 × 30cc',terms('30ml')),true);
 assert.equal(match('1 × 30cc',terms('130ml')),false);
 assert.equal(match('75g／罐',terms('75 g')),true);
 assert.equal(match('四珍寶',terms('四珍寶')),true);
 for(const page of ['choose.html','products.html'])assert.match(read(page),/site-catalog-search\.js\?v=20261230-search-v1/);
});

test('formal media trial helper leaves broad inquiries untouched and preserves explicit referral sources and action names',()=>{
  const source=read('site-formal-media-v20260810.js');
  const start=source.indexOf('function fixTrialLineEntries()'),end=source.indexOf('\nfixDmEntry();',start);
  assert.ok(start>=0&&end>start);
  const generic='我從仙加味官網進來，想詢問產品、試喝、購買或合作。';
  const referral='我是經親友介紹認識仙加味，想申請龜鹿飲30cc試喝組。';
  const cases=[
    [generic,'前往官方 LINE',url(generic),false],
    ['','官方 LINE｜詢問試喝資格與配送','https://lin.ee/sHZW7NkR',false],
    ['想了解試喝資格及配送','詢問試喝',url('想了解試喝資格及配送'),false],
    [trial,'加入官方 LINE 申請試喝',url(trial),true],
    [referral,'親友介紹我來・申請試喝',url(referral),true],
    ['申請試喝','前往 LINE 申請試喝',url('申請試喝'),true],
    ['','加入官方 LINE 申請試喝','https://lin.ee/sHZW7NkR',true],
    ['取消申請試喝','取消申請試喝',url('取消申請試喝'),false],
    ['想詢問如何申請試喝','詢問如何申請試喝',url('想詢問如何申請試喝'),false]];
  const anchors=cases.map(([message,visible,href])=>({
    dataset:{lineMessage:message},textContent:visible,href,target:'',rel:'',attributes:{},
    setAttribute(name,value){this.attributes[name]=value;},getAttribute(name){return this.attributes[name]??null;}
  }));
  vm.runInNewContext(source.slice(start,end)+'\nfixTrialLineEntries();fixTrialLineEntries();',{
    document:{querySelectorAll:()=>anchors},LINE_TRIAL:url('申請試喝')
  });
  for(const [i,[message,visible,originalHref,apply]] of cases.entries()){
    const a=anchors[i];
    assert.equal(Boolean(a.dataset.trialDirectLine),apply,visible);
    assert.equal(a.href,apply?url(message||'申請試喝'):originalHref,visible);
    assert.equal(a.getAttribute('aria-label'),null,visible+' keeps visible accessible name');
    assert.equal(a.target,apply?'_blank':'',visible);
  }
});


test('trial FAQ keeps one clear answer, original search phrases and direct official links',()=>{
  const html=read('faq.html');
  const results=html.match(/id="faq-results"([\s\S]*?)<\/div><aside/)[1];
  const cards=[...results.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(m=>m[0]);
  const trial=cards.filter(card=>/<summary>[^<]*試喝[^<]*<\/summary>/.test(card));
  assert.equal(trial.length,1);
  assert.match(trial[0],/<summary>龜鹿飲30cc怎麼申請試喝？<\/summary>/);
  for(const phrase of ['我要試喝','可以試喝嗎','如何詢問試喝','如何申請試喝','怎麼申請試喝'])assert.ok(trial[0].match(/data-faq-phrases="([^"]+)"/)[1].split('|').includes(phrase));
  assert.match(trial[0],/href="trial.html">龜鹿飲30cc｜試喝規則/);
  assert.match(trial[0],/href="https:\/\/lin\.ee\/sHZW7NkR"[^>]*>官方 LINE｜詢問試喝資格與配送/);
  const rendered=trial[0].match(/<p>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g,'');
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find(x=>x['@type']==='FAQPage');
  assert.equal(schema.mainEntity.find(x=>x.name==='龜鹿飲30cc怎麼申請試喝？').acceptedAnswer.text,rendered);
  assert.match(rendered,/由客服確認資格與安排/);
});

test('one checkout FAQ preserves both former questions, relevant information, LINE link and concierge aliases',()=>{
  const html=read('faq.html');
  const results=html.match(/id="faq-results"([\s\S]*?)<\/div><aside/)[1];
  const cards=[...results.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(m=>m[0]);
  const group=cards.filter(card=>/<summary>[^<]*(網路購買|直接結帳)[^<]*<\/summary>/.test(card));
  assert.equal(group.length,1);
  const question='商品出現在官網，就代表能直接網路購買嗎？',old='官網上的商品都可以直接結帳嗎？';
  assert.match(group[0],/<summary>商品出現在官網，就代表能直接網路購買嗎？<\/summary>/);
  assert.match(group[0],/href="https:\/\/lin\.ee\/sHZW7NkR"[^>]*>官方 LINE/);
  const aliases=group[0].match(/data-faq-phrases="([^"]+)"/)[1].split('|');
  const rendered=group[0].match(/<p>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g,'');
  for(const phrase of ['不是每款都能直接網購','商品介紹','規格','使用方式','供貨','價格','購買方式','官方 LINE']) assert.ok(rendered.includes(phrase),phrase);
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find(x=>x['@type']==='FAQPage');
  assert.equal(schema.mainEntity.find(x=>x.name===question).acceptedAnswer.text,rendered);
  assert.ok(!schema.mainEntity.some(x=>x.name===old));
  const {buildKnowledge,searchKnowledge,conversationalAnswer}=require('../site-concierge.js');
  const knowledge=buildKnowledge(null,null,null,[{id:'public-test-checkout',question,aliases,text:rendered}]);
  for(const term of [question,old,'官網可以直接結帳嗎','能直接網路購買嗎']){
    const faq=searchKnowledge(knowledge,term,'faq').faq;
    assert.deepEqual(faq.map(x=>x.question),[question]);
    const typed=conversationalAnswer(knowledge,'','',term);
    assert.match(typed.text,/官方 LINE/);
    assert.ok(typed.links.some(x=>x.href.includes('%40762jybnm')));
  }
  const a=conversationalAnswer(knowledge,'','faq:public-test-checkout','');
  assert.equal(a.title,question);
  assert.equal(a.text,rendered);
  assert.ok(a.links.some(x=>x.href.includes('%40762jybnm')));
});
