#!/usr/bin/env python3
from pathlib import Path
from current_product_authority import current_public_ids, current_media_ids
import json
import re
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
BASE='https://ts15825868.github.io/xianjiawei/'
CURRENT_30='每日 1–2 罐'
PUBLIC_IDS=current_public_ids(ROOT)
DEFERRED=('柒玄茶・龜鹿調飲粉','qixuan-guilu-drink-powder')
EXPECTED_SPECS={
 'guilu-gao':'100g／罐','guilu-drink-30':'30cc／罐（小玻璃罐）','guilu-drink-180':'180cc／包（鋁袋）',
 'luerong-fen':'75g／罐'
}
MEDIA_PRODUCT_PAGES={'product-guilu-gao.html','product-guilu-drink-30cc.html','product-guilu-drink-180cc.html','product-guilu-tangkuai.html','product-guilu-jiao.html','product-luerong-fen.html'}
PRODUCT_PAGE_IDS={
 'product-guilu-gao.html':'guilu-gao',
 'product-guilu-drink-30cc.html':'guilu-drink-30',
 'product-guilu-drink-180cc.html':'guilu-drink-180',
 'product-guilu-tangkuai.html':'guilu-tangkuai',
 'product-guilu-jiao.html':'guilu-jiao',
 'product-luerong-fen.html':'luerong-fen'
}
FORBIDDEN_PUBLIC=['台興山產有限公司','公司電話','公司地址','台北市萬華區西昌街 52 號','台北市萬華區西昌街52號']

def read(rel): return (ROOT/rel).read_text(encoding='utf-8')
def sitemap_pages():
    root=ET.fromstring(read('sitemap.xml'));ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'};pages=[]
    for loc in root.findall('s:url/s:loc',ns):
        url=(loc.text or '').strip()
        if url.startswith(BASE):
            path=url[len(BASE):] or 'index.html'
            if path.endswith('/'):path+='index.html'
            if path.endswith('.html'):pages.append(path)
    return sorted(set(pages))

def main():
    master=json.loads(read('public-product-master.json'));products={p.get('id'):p for p in master.get('products') or []}
    media=json.loads(read('data/product-media-authority.json'));media_products=media.get('products') or {}
    assert master.get('authority')=='user-confirmed-current','公開母資料不是目前使用者確認權威'
    assert master.get('productCount')==len(PUBLIC_IDS) and list(products)==PUBLIC_IDS,'公開母資料必須符合目前母資料官網產品'
    for pid,spec in EXPECTED_SPECS.items():assert products[pid].get('specification')==spec,f'{pid}規格未同步'
    assert re.match(r'^每日\s*1[～–-]2\s*罐', str(products['guilu-drink-30'].get('usage',[None])[0] or '')),'30cc用法未同步目前正式值'
    assert products['guilu-drink-180'].get('usage',[None])[0]=='每日一包','180cc用法不是每日一包'

    disclosure=json.loads(read('config/public-content-policy.json'))['businessDisclosure']
    approved_identity=f"{disclosure['salesEntityName']}｜統一編號：{disclosure['uniformBusinessNumber']}"
    assert approved_identity in read('contact.html'),'聯絡頁缺法定營業人資訊'
    pages=sitemap_pages();assert pages,'sitemap沒有公開HTML頁'
    missing=[p for p in pages if not (ROOT/p).is_file()];assert not missing,f'sitemap指向不存在頁面：{missing}'
    for page in pages:
        source=read(page)
        for phrase in FORBIDDEN_PUBLIC:assert phrase not in source,f'{page}公開頁出現禁止公司／內部資訊：{phrase}'
        assert '統一編號' not in source.replace(approved_identity,''),f'{page}出現未核對營業人資訊'
        for phrase in DEFERRED:assert phrase not in source,f'{page}重新公開目前暫不放官網的柒玄茶'
        for phrase in ['龜鹿飲30cc玻璃瓶','30cc／瓶','小玻璃瓶']:assert phrase not in source,f'{page}仍含30cc舊稱：{phrase}'
        if page in MEDIA_PRODUCT_PAGES:
            assert '<section class="product-detail-hero">' in source,f'{page}缺產品主視覺區'
            hero=source.split('<section class="product-detail-hero">',1)[1].split('</section>',1)[0]
            assert any(row.get('mainImage') and row['mainImage'] in hero for row in media_products.values()),f'{page}主視覺未使用目前正式原照主圖'
            assert 'images/dm-final/' not in hero,f'{page}把詳細DM誤用為產品主視覺'
            assert 'images/dm-final/' not in source,f'{page}外層HTML不得直接嵌入正式詳細DM；DM只可由查看介紹Modal載入'
            has_modal_intro = '查看介紹' in hero and 'data-product-intro' in hero
            has_inpage_details = 'id="complete-info"' in source and bool(re.search(r'<a\b[^>]*\bhref="#complete-info"[^>]*>\s*(?:查看完整產品資訊|看成分、用法與保存)\s*</a>', hero))
            assert has_modal_intro or has_inpage_details,f'{page}缺有效的產品詳情入口（跳窗或頁內資訊）'
            pid=PRODUCT_PAGE_IDS[page]
            media_row=media_products.get(pid) or {}
            main_image=str(media_row.get('mainImage') or '')
            assert main_image.startswith(('images/product-main/','images/catalog-')) and main_image.endswith(('.png','.jpg','.webp')) and (ROOT/main_image).is_file(),f'{page}媒體權威主圖不是現行有效原照 PNG／JPG／WebP'
            details=media_row.get('detailImages') or []
            assert details and all(
                str(x).startswith(('images/dm-final/','images/catalog-'))
                and '..' not in Path(str(x)).parts
                and Path(str(x)).suffix.lower() in ('.webp','.jpg','.jpeg','.png')
                and (ROOT/str(x)).is_file()
                for x in details
            ),f'{page}媒體權威未登記最新版可追溯原照詳細圖'
        if page=='product-guilu-gao.html':
            assert '食用時間可依個人使用習慣與作息時間安排' in source
            for retired in ['早上＋下午','早上+下午','每日早上及下午各一小匙','早晚各一小匙']:assert retired not in source,f'龜鹿膏詳頁仍含舊固定時段：{retired}'
            assert '食用時間可依個人使用習慣與作息時間安排' in source,'龜鹿膏目前用法未同步'
        if page=='product-guilu-tangkuai.html':
            assert '75g／盒｜8塊裝' in source and '每塊約9.375g' in source
            assert '300g／盒' not in source and '600g／盒' not in source
        if page=='product-guilu-jiao.html':assert '600g （1斤）／盒｜32塊裝' in source and re.search(r'每塊約18\.75\s*g',source)
        if page=='product-guilu-drink-30cc.html':
            for phrase in ['30cc／罐','龜鹿飲30cc玻璃罐']:assert phrase in source,f'30cc正式頁缺：{phrase}'
            assert all(phrase in products[pid].get('package','') for phrase in ('小玻璃罐','裸罐','無貼紙')), '30cc包裝資料不完整'
            assert not any(phrase in source for phrase in ('裸罐','無貼紙','沒有貼紙')), '30cc公開介紹應使用玻璃罐'
            assert re.search(r'每日\s*1[～–-]2\s*罐', source),'30cc詳頁用法未同步'
        if page=='product-guilu-drink-180cc.html':assert '180cc／包' in source and '鋁袋' in source and '每日一包' in source

    # 首頁允許品牌文案不直接寫「六項」，但六個正式產品入口與 product-main 主圖必須齊全。
    home=read('index.html')
    assert all(media_products[pid]['mainImage'] in home for pid in PUBLIC_IDS) and home.count('href="product-')>=len(PUBLIC_IDS),'index.html未維持最新公開產品入口／主圖'
    for phrase in DEFERRED:assert phrase not in home,f'index.html仍含暫緩產品'
    for page in ['products.html','guide.html']:
        source=read(page)  # 品項數由目前母資料與實際產品卡驗收，不強制歷史六項文案。
        for phrase in DEFERRED:assert phrase not in source,f'{page}仍含暫緩產品'

    core=read('site-core-v410.js')
    for marker in ['modal-gallery__item','modal-preview__spec','data-product-page-direct','LINE 詢問／下單']:
        assert marker in core,f'查看介紹Modal缺必要結構：{marker}'
    contact=read('contact.html');assert 'lin.ee/sHZW7NkR' in contact,'聯絡頁缺官方LINE'
    print(f'PASS public boundary: {len(pages)} pages respect current public product authority, compact previews, direct detail navigation and deferred product boundaries.')

if __name__=='__main__':main()

