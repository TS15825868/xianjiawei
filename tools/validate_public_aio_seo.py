#!/usr/bin/env python3
from __future__ import annotations

import json
import re
from html.parser import HTMLParser
from pathlib import Path
from current_product_authority import current_public_ids, current_media_ids
from urllib.parse import urlparse
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
BASE='https://ts15825868.github.io/xianjiawei/'
CURRENT_30='每日 1–2 罐'
PUBLIC_IDS=current_public_ids(ROOT)
DEFERRED=('柒玄茶・龜鹿調飲粉','qixuan-guilu-drink-powder')
SPECS={
 'guilu-gao':'100g／罐','guilu-drink-30':'30cc／罐（小玻璃罐）','guilu-drink-180':'180cc／包（鋁袋）',
 'luerong-fen':'75g／罐'
}
STRUCTURED={'knowledge.html','hanfang-baike.html','video.html','sources.html','ingredients.html','quality.html','why-guilu.html'}
PRIMARY={'index.html','products.html','choose.html','guide.html','faq.html','trial.html','brand.html','product-guilu-gao.html','product-guilu-drink-30cc.html','product-guilu-drink-180cc.html','product-guilu-tangkuai.html','product-guilu-jiao.html','product-luerong-fen.html'}

class HeadParser(HTMLParser):
    def __init__(self):
        super().__init__();self.title='';self.in_title=False;self.metas=[];self.links=[];self.jsonld=[];self.in_json=False;self.buffer=[];self.lang='';self.h1=0;self.ids=set()
    def handle_starttag(self,tag,attrs):
        d={str(k).lower():str(v or '') for k,v in attrs}
        if d.get('id'):self.ids.add(d['id'])
        if tag=='html':self.lang=d.get('lang','')
        elif tag=='title':self.in_title=True
        elif tag=='meta':self.metas.append(d)
        elif tag=='link':self.links.append(d)
        elif tag=='script' and d.get('type','').lower()=='application/ld+json':self.in_json=True;self.buffer=[]
        elif tag=='h1':self.h1+=1
    def handle_endtag(self,tag):
        if tag=='title':self.in_title=False
        elif tag=='script' and self.in_json:self.jsonld.append(''.join(self.buffer).strip());self.in_json=False;self.buffer=[]
    def handle_data(self,data):
        if self.in_title:self.title+=data
        if self.in_json:self.buffer.append(data)

def meta(p,name='',prop=''):
    for item in p.metas:
        if name and item.get('name','').lower()==name.lower():return item.get('content','').strip()
        if prop and item.get('property','').lower()==prop.lower():return item.get('content','').strip()
    return ''
def canonical(p):
    for item in p.links:
        if 'canonical' in item.get('rel','').lower().split():return item.get('href','').strip()
    return ''
def read(rel):return (ROOT/rel).read_text(encoding='utf-8')
def load(rel):return json.loads(read(rel))
def fail(errors,msg):errors.append(msg)

def main():
    errors=[]
    ns={'sm':'http://www.sitemaps.org/schemas/sitemap/0.9'};tree=ET.parse(ROOT/'sitemap.xml');urls=[n.text.strip() for n in tree.findall('.//sm:loc',ns) if n.text]
    if not urls:fail(errors,'sitemap.xml沒有公開網址')
    if len(urls)!=len(set(urls)):fail(errors,'sitemap.xml包含重複網址')
    lastmod={n.findtext('sm:loc', namespaces=ns):n.findtext('sm:lastmod', default='', namespaces=ns) for n in tree.findall('sm:url',ns)}
    for url in urls:
        if not url.startswith(BASE):fail(errors,f'sitemap非正式網域：{url}');continue
        filename=Path(urlparse(url).path).name or 'index.html';path=ROOT/filename
        if not path.exists():fail(errors,f'sitemap指向不存在頁面：{filename}');continue
        if path.suffix.lower()!='.html':continue
        source=path.read_text(encoding='utf-8');p=HeadParser();p.feed(source)
        if p.lang!='zh-Hant-TW':fail(errors,f'{filename} lang不是zh-Hant-TW')
        if not p.title.strip():fail(errors,f'{filename}缺title')
        if not meta(p,name='description'):fail(errors,f'{filename}缺meta description')
        if 'noindex' in meta(p,name='robots').lower():fail(errors,f'{filename}不應是sitemap中的noindex頁面')
        for raw in p.jsonld:
            try:json.loads(raw)
            except json.JSONDecodeError as exc:fail(errors,f'{filename} JSON-LD無效：{exc}')
        if canonical(p)!=f'{BASE}{filename}':fail(errors,f'{filename} canonical錯誤')
        if p.h1!=1:fail(errors,f'{filename} H1數量應為1，目前{p.h1}')
        for marker in DEFERRED:
            if marker in source:fail(errors,f'{filename}重新公開暫緩產品：{marker}')
        if '30cc玻璃瓶' in source or '小玻璃瓶' in source or '30cc／瓶' in source:fail(errors,f'{filename}仍含30cc舊稱')
        if filename in STRUCTURED and not p.jsonld:fail(errors,f'{filename}缺WebPage JSON-LD')
        if filename in PRIMARY:
            if not meta(p,name='ai-summary'):fail(errors,f'{filename}缺ai-summary')
            for label,value in [('og:title',meta(p,prop='og:title')),('og:description',meta(p,prop='og:description')),('og:image',meta(p,prop='og:image'))]:
                if not value:fail(errors,f'{filename}缺{label}')
            if not p.jsonld:fail(errors,f'{filename}缺JSON-LD')
            for i,raw in enumerate(p.jsonld,1):
                try:json.loads(raw)
                except json.JSONDecodeError as exc:fail(errors,f'{filename} JSON-LD #{i}無效：{exc}')

    master=load('public-product-master.json');mb={p.get('id'):p for p in master.get('products') or []}
    if master.get('authority')!='user-confirmed-current':fail(errors,'public-product-master不是目前使用者確認權威')
    if master.get('productCount')!=len(PUBLIC_IDS) or list(mb)!=PUBLIC_IDS:fail(errors,'public-product-master與目前自有品牌公開產品權威不一致')
    for pid,spec in SPECS.items():
        if mb.get(pid,{}).get('specification')!=spec:fail(errors,f'public-product-master規格錯誤：{pid}')
    normalize_usage=lambda value: re.sub(r'\s+', '', value.translate(str.maketrans({'～':'-', '–':'-', '〜':'-', '~':'-'})))
    dose=next((re.search(r'每日\s*\d+(?:\s*[～–〜~-]\s*\d+)?\s*罐',text) for text in mb.get('guilu-drink-30',{}).get('usage',[]) if '每日' in text),None)
    if not dose:fail(errors,'public-product-master 30cc缺少目前每日用量')
    current_30=dose.group(0) if dose else ''
    if (mb.get('guilu-drink-180',{}).get('usage') or [None])[0]!='每日一包':fail(errors,'public-product-master 180cc用法不是每日一包')

    for rel in ['ai-answers.json','geo-data.json','catalog-public.json','content/public-post-library.json']:
        text=read(rel)
        for marker in DEFERRED:
            if marker in text:fail(errors,f'{rel}重新把暫緩產品放到公開AI/GEO/貼文層：{marker}')
    for marker in ['龜鹿膏','龜鹿飲30cc玻璃罐',current_30,'龜鹿飲180cc鋁袋','每日一包','鹿茸粉']:
        if normalize_usage(marker) not in normalize_usage(read('llms.txt')):fail(errors,f'llms.txt缺少：{marker}')

    answers=load('ai-answers.json')
    if not answers.get('updatedAt') or answers.get('updatedAt')<'2026-10-05':fail(errors,'ai-answers.json未標示最新AEO檢視日期')
    by_id={a.get('id'):a for a in answers.get('answers') or []}
    for aid in ['difference-gao-drink','first-time-choice','drink-30-vs-180','drink-shipping','gao-use','trial-30cc','drink-direct-use','line-contact']:
        item=by_id.get(aid)
        if not item:fail(errors,f'ai-answers缺AEO核心題：{aid}');continue
        if not item.get('shortAnswer'):fail(errors,f'ai-answers核心題缺shortAnswer：{aid}')
        if not str(item.get('sourceUrl') or '').startswith(BASE):fail(errors,f'ai-answers核心題缺正式sourceUrl：{aid}')
    if (answers.get('officialContact') or {}).get('lineId')!='@762jybnm':fail(errors,'ai-answers官方LINE ID錯誤')
    if len(by_id)!=len(answers.get('answers') or []):fail(errors,'ai-answers 包含重複答案 ID')
    if lastmod.get(BASE+'ai-answers.json','') < answers.get('updatedAt',''):fail(errors,'sitemap 的 AI 問答日期早於答案更新日期')
    for item in by_id.values():
        aid=item.get('id')
        src=str(item.get('sourceUrl') or '')
        # Cite only public same-site HTML with an existing exact anchor if supplied.
        parsed=urlparse(src)
        rel=parsed.path.removeprefix('/xianjiawei/')
        if not src.startswith(BASE) or parsed.query or '/' in rel or BASE+rel not in urls or not rel.endswith('.html') or not (ROOT/rel).is_file():
            fail(errors,f'ai-answers {aid}缺可索引正式來源頁：{src}');continue
        source=HeadParser();source.feed(read(rel))
        if parsed.fragment and parsed.fragment not in source.ids:fail(errors,f'ai-answers {aid}來源錨點不存在：{src}')
    health=by_id.get('individual-health-referral',{})
    support=by_id.get('existing-order-support',{})
    rules='\n'.join(answers.get('responseRules') or [])
    for marker in ['直接向合格醫師或藥師諮詢','立即就醫','119','不要等待客服回覆']:
        if marker not in health.get('answer','') or marker not in rules:fail(errors,f'AI健康問答與安全規則不一致：{marker}')
    if '不主動將顧客直接導向醫師' in rules or '再視需要轉介' in health.get('shortAnswer',''):fail(errors,'AI健康問答不得要求先經過客服再轉介')
    for marker in ['不用重新申請試喝或重新下單','找客服','勿在公開留言提供','@762jybnm']:
        if marker not in support.get('answer',''):fail(errors,f'AI 已申請／已下單客服答覆缺：{marker}')
    for filename, date_field in [('llms.txt','最後檢視'),('llms-full.txt','最後更新')]:
        machine=read(filename)
        for marker in ['https://www.facebook.com/XJW00702569','直接向合格醫師或藥師諮詢','不要等待客服回覆','不需再申請或下單','不是主機根目錄 robots.txt']:
            if marker not in machine:fail(errors,f'{filename}缺現行引用規範：{marker}')
        reviewed=re.search(rf'{date_field}：(\d{{4}}-\d{{2}}-\d{{2}})', machine)
        if not reviewed or lastmod.get(BASE+filename,'') < reviewed.group(1):fail(errors,f'{filename}的sitemap日期未同步已檢視內容')

    geo=load('geo-data.json')
    graph=geo.get('@graph') or []
    org=next((x for x in graph if x.get('@type')=='Organization'),{})
    website=next((x for x in graph if x.get('@type')=='WebSite'),{})
    if not website.get('dateModified') or website.get('dateModified')<'2026-10-05':fail(errors,'geo-data WebSite dateModified未更新')
    same_as=set(org.get('sameAs') or [])
    for url in ['https://www.instagram.com/xianjiawei.tw/','https://www.threads.net/@xianjiawei.tw','https://lin.ee/sHZW7NkR']:
        if url not in same_as:fail(errors,f'geo-data缺官方實體連結：{url}')

    robots=read('robots.txt')
    if 'User-agent: OAI-SearchBot' not in robots or 'Allow: /' not in robots:fail(errors,'robots.txt未明確允許OAI-SearchBot')

    gao=read('product-guilu-gao.html')
    for retired in ['早上＋下午','早上+下午','每日早上及下午各一小匙','早晚各一小匙']:
        if retired in gao:fail(errors,f'龜鹿膏詳頁仍含舊固定時段：{retired}')
    if '食用時間可依個人使用習慣與作息時間安排' not in gao:fail(errors,'龜鹿膏快捷標籤未同步目前使用方式')

    if errors:
        print('\n'.join('ERROR '+e for e in errors));return 1
    print(f'PASS AIO/AEO/SEO/GEO: {len(urls)} sitemap URLs, {len(PUBLIC_IDS)} own-brand AI knowledge products, direct-answer authority, current social entity graph, project robots policy declared (host-root live audit separate), current 30cc use, deferred product absent from public AI surfaces.')
    return 0

if __name__=='__main__':raise SystemExit(main())

