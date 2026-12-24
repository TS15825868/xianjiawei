const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const all=JSON.parse(read('partner-catalog.json')).products;
const approved=all.filter(p=>p.public===true);
// The source-specific CTA landed on 2026-11-20; later content edits are valid.
const partnerCtaIntroduced='2026-11-20';
const todayTaipei=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
const sitemapEntries=[...read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([,entry])=>entry);
const LINE='https://line.me/R/oaMessage/%40762jybnm/?';
test('all seven approved public partner products have the exact opt-in LINE source on two CTAs',()=>{
  assert.equal(approved.length,7);
  for(const p of approved){
    const message='我從仙加味官網'+p.displayName+'商品頁進來，想了解'+p.displayName+'的規格與購買方式。';
    const url=LINE+encodeURIComponent(message);
    const page=read(p.page);
    assert.equal(page.split('data-line-message="'+message+'" href="'+url+'"').length-1,2,p.id);
    assert(!page.includes('href="https://lin.ee/sHZW7NkR"'),p.id+' generic entry remains');
    assert(page.includes('<h1>'+p.displayName+'</h1>'),p.id+' name');
    assert(page.includes('site.js?'),p.id+' normal runtime');
    const target=new URL(url);
    assert.equal(target.protocol,'https:');
    assert.equal(target.hostname,'line.me');
    assert.equal(target.pathname,'/R/oaMessage/%40762jybnm/');
    assert.equal(decodeURIComponent(target.search.slice(1)),message);
    const loc='<loc>https://ts15825868.github.io/xianjiawei/'+p.page+'</loc>';
    const entries=sitemapEntries.filter(entry=>entry.includes(loc));
    assert.equal(entries.length,1,p.id+' canonical sitemap entry');
    const dates=[...entries[0].matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map(([,date])=>date);
    assert.equal(dates.length,1,p.id+' exactly one sitemap lastmod');
    const [date]=dates;
    assert.match(date,/^\d{4}-\d{2}-\d{2}$/,p.id+' ISO sitemap lastmod');
    const instant=new Date(date+'T00:00:00Z');
    assert(!Number.isNaN(instant.getTime())&&instant.toISOString().slice(0,10)===date,p.id+' real sitemap lastmod');
    assert(date>=partnerCtaIntroduced&&date<=todayTaipei,p.id+' sitemap lastmod must be within the published content period');
  }
});
test('deferred products stay deferred, original own brand and trial links remain',()=>{
  const publicIds=new Set(approved.map(p=>p.id));
  assert.equal(publicIds.size,7);
  for(const p of all.filter(p=>p.public!==true))assert(!publicIds.has(p.id));
  assert(read('tools/test-website-entry-source.cjs').includes('four product pages preserve exact opt-in source'));
  assert(read('trial.html').includes('龜鹿飲30cc試喝組'));
});
