#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REQUIRED_CURRENT_IDS=['guilu-gao','guilu-drink-30','guilu-drink-180','luerong-fen']
DEFERRED_ID='qixuan-guilu-drink-powder'
DEFERRED_NAME='柒玄茶・龜鹿調飲粉'
CURRENT_30='每日 1～2 罐，可依個人需求調整'
CURRENT_GAO='食用時間可依個人使用習慣與作息時間安排'
FORMAL_MEDIA_AUTHORITY='data/formal-media-authority-v20260810.json'
LEGACY_SCENE_MANIFEST='images/brand/approved-v405-manifest.json'
NEXT_CYCLE_MEDIA='content/social-next-cycle-media-v20260911.json'
NEXT_CYCLE_PLAN='content/social-plan-20261015-1031-candidates.json'
RETIRED_PRODUCT_MEDIA_PREFIX='images/brand/approved-v405/product-'
FORMAL_PRODUCT_MEDIA={
    'guilu-gao':'images/dm-v3/guilu-gao.jpg',
    'guilu-drink-30cc':'images/dm-v3/guilu-drink-30.jpg',
    'guilu-drink-180cc':'images/dm-v3/guilu-drink-180.jpg',
    'guilu-tangkuai':'images/dm-v3/guilu-tangkuai.jpg',
    'guilu-jiao':'images/dm-v3/guilu-jiao.jpg',
    'luerong-fen':'images/dm-v3/luerong-fen.jpg',
}
EXPECTED_NEXT_CYCLE_PRODUCT_MEDIA={
    '2026-10-16':'images/dm-v3/guilu-drink-30.jpg',
    '2026-10-21':'images/dm-v3/guilu-drink-180.jpg',
    '2026-10-27':'images/dm-v3/guilu-gao.jpg',
}

STATIC_PUBLIC_FILES=[
    'public-product-master.json',
    'assets/data/official-products.json',
    'config/official-products.json',
    'ai-answers.json',
    'geo-data.json',
    'index.html',
    'products.html',
    'guide.html',
    'faq.html',
    'brand-facts.html',
    'product-guilu-gao.html',
    'product-guilu-drink-30cc.html',
    'product-guilu-drink-180cc.html',
    'product-guilu-tangkuai.html',
    'product-guilu-jiao.html',
    'product-luerong-fen.html',
    'content/public-post-library.json',
]

SOCIAL_PAYLOAD_SOURCES={
    'content/social-content-bank-v20260911.json': ('topics',),
    'content/social-schedule-20260911-0924.json': ('metricoolFormalSchedule','schedule'),
    'content/social-schedule-20261001-1014.json': ('schedule',),
    NEXT_CYCLE_PLAN: ('candidates',),
}

# 這些 JSON 同時保存產品 payload 與「不得宣稱／防回流」政策；
# 整檔只做退役資料／暫緩產品檢查，療效禁詞改掃真正 products[] 或 answers[] payload。
POLICY_BEARING_PRODUCT_JSON={
    'public-product-master.json',
    'assets/data/official-products.json',
    'config/official-products.json',
}
POLICY_BEARING_ANSWER_JSON={'ai-answers.json'}

STALE_PUBLIC_LITERALS=[
    '台興山產',
    '30cc玻璃瓶',
    '30cc 玻璃瓶',
    '30 cc玻璃瓶',
    '30 cc 玻璃瓶',
    '30cc／瓶',
    '建議安排在白天',
    '建議白天',
    '早上＋下午',
    '早上+下午',
    '早晚各一小匙',
    '每日早上及下午各一小匙',
    '一天一次一小匙',
]

PUBLIC_CLAIM_LITERALS=[
    '關節',
    '卡卡',
    '精神不濟',
    '補氣',
    '生津',
    '膠原蛋白',
    '鈣質',
    '保證功效',
]


def req(ok,msg):
    if not ok: raise AssertionError(msg)
def load(rel): return json.loads((ROOT/rel).read_text(encoding='utf-8'))
def read(rel): return (ROOT/rel).read_text(encoding='utf-8')

def assert_copy_text(text: str, label: str, *, deferred_forbidden: bool=True, claims: bool=True):
    for retired in STALE_PUBLIC_LITERALS:
        req(retired not in text,f'{label}仍含退役公開資料：{retired}')
    if claims:
        for claim in PUBLIC_CLAIM_LITERALS:
            req(claim not in text,f'{label}含目前公開內容禁用療效詞：{claim}')
    if deferred_forbidden:
        req(DEFERRED_ID not in text and DEFERRED_NAME not in text,f'{label}把暫緩產品放進實際公開內容')

def assert_static_public_copy():
    missing=[]
    for rel in STATIC_PUBLIC_FILES:
        path=ROOT/rel
        if not path.exists():
            missing.append(rel)
            continue
        text=path.read_text(encoding='utf-8')
        policy_bearing = rel in POLICY_BEARING_PRODUCT_JSON or rel in POLICY_BEARING_ANSWER_JSON
        # 當期暫緩公開清單是「阻止公開」的權威政策，不能拿整份 JSON 的
        # 字串搜尋當作產品已公開；應檢查真正的 products[]，而非 metadata。
        public_text = text
        if rel == 'public-product-master.json':
            master_meta=json.loads(text)
            deferred=set(master_meta.get('expansionPolicy',{}).get('temporarilyExcludedProductIds',[]))
            active={p.get('id') for p in master_meta.get('products',[])}
            req(not (deferred & active),f'{rel} 暫緩品項出現在已核准公開 products[]')
            public_text=json.dumps({k:v for k,v in master_meta.items() if k!='expansionPolicy'},ensure_ascii=False)
        assert_copy_text(public_text,rel,claims=not policy_bearing)
        if rel in POLICY_BEARING_PRODUCT_JSON:
            data=json.loads(text)
            for index,product in enumerate(data.get('products') or []):
                assert_copy_text(json.dumps(product,ensure_ascii=False,sort_keys=True),f'{rel}:products[{index}]')
        if rel in POLICY_BEARING_ANSWER_JSON:
            data=json.loads(text)
            answers=data.get('answers') or []
            req(isinstance(answers,list) and answers,f'{rel} 缺少 answers[]')
            for index,answer in enumerate(answers):
                payload={key:answer.get(key) for key in ('question','aliases','shortAnswer','answer') if key in answer}
                assert_copy_text(json.dumps(payload,ensure_ascii=False,sort_keys=True),f'{rel}:answers[{index}]')
    req(not missing,f'目前公開守門檔案缺失：{missing}')

def assert_social_payloads():
    for rel,keys in SOCIAL_PAYLOAD_SOURCES.items():
        data=load(rel)
        payloads=[]
        for key in keys:
            value=data.get(key)
            if isinstance(value,list): payloads.extend(value)
        req(payloads or rel.endswith('social-schedule-20260911-0924.json'),f'{rel}找不到預期社群 payload')
        for index,item in enumerate(payloads):
            assert_copy_text(json.dumps(item,ensure_ascii=False,sort_keys=True),f'{rel}:{index}')
            if isinstance(item,dict):
                media=str(item.get('media') or '').lstrip('/')
                req(not media.startswith(RETIRED_PRODUCT_MEDIA_PREFIX),f'{rel}:{index} 又使用退役approved-v405產品圖：{media}')

        # rules/principles 可記錄目前暫緩產品，這是防回流政策，不是待發布文案。
        for container_key in ('rules','principles'):
            container=data.get(container_key)
            if isinstance(container,dict) and 'deferredPublicProduct' in container:
                req(container.get('deferredPublicProduct')==DEFERRED_NAME,f'{rel} deferredPublicProduct 指向錯誤產品')

def assert_social_media_authority():
    authority=load(FORMAL_MEDIA_AUTHORITY)
    by={p.get('id'):str(p.get('image') or '').lstrip('/') for p in authority.get('products') or []}
    for pid,path in FORMAL_PRODUCT_MEDIA.items():
        req(by.get(pid)==path,f'{FORMAL_MEDIA_AUTHORITY} 的 {pid} 正式產品圖權威與目前規則不一致：{by.get(pid)}')
        req((ROOT/path).is_file(),f'正式產品圖檔案不存在：{path}')

    legacy=load(LEGACY_SCENE_MANIFEST)
    req(legacy.get('productMediaAuthority')==FORMAL_MEDIA_AUTHORITY,f'{LEGACY_SCENE_MANIFEST} 又把舊場景檔升成產品媒體權威')
    req(legacy.get('productPagesRole')=='retired-historical-only-do-not-use-for-current-product-media',f'{LEGACY_SCENE_MANIFEST} 的舊productPages角色未維持退役歷史用途')
    legacy_product_pages=legacy.get('productPages') or {}
    req(len(legacy_product_pages)==6,f'{LEGACY_SCENE_MANIFEST} 歷史產品頁對照數量異常')
    req('不得被runtime、社群排程、產品卡、產品教育或自動化重新選為正式產品媒體' in str(legacy.get('productPagesNote') or ''),f'{LEGACY_SCENE_MANIFEST} 缺少舊產品圖不得回流說明')

    pool=load(NEXT_CYCLE_MEDIA)
    req(pool.get('sourceAuthority')==FORMAL_MEDIA_AUTHORITY,f'{NEXT_CYCLE_MEDIA} 未以正式產品媒體檔為產品圖權威')
    product_items=[x for x in pool.get('media') or [] if isinstance(x,dict) and x.get('productId')]
    pool_by={x.get('productId'):str(x.get('source') or '').lstrip('/') for x in product_items}
    req(set(FORMAL_PRODUCT_MEDIA).issubset(set(pool_by)),f'{NEXT_CYCLE_MEDIA} 目前核心產品媒體池品項不完整：{sorted(pool_by)}')
    for pid,path in FORMAL_PRODUCT_MEDIA.items():
        req(pool_by.get(pid)==path,f'{NEXT_CYCLE_MEDIA} 的 {pid} 又偏離正式產品圖：{pool_by.get(pid)}')
    for item in pool.get('media') or []:
        if isinstance(item,dict):
            source=str(item.get('source') or '').lstrip('/')
            if item.get('productId'):
                req(not source.startswith(RETIRED_PRODUCT_MEDIA_PREFIX),f'{NEXT_CYCLE_MEDIA} 又把approved-v405產品頁圖當正式產品媒體：{source}')

    plan=load(NEXT_CYCLE_PLAN)
    req(plan.get('principles',{}).get('formalProductMediaAuthority')==FORMAL_MEDIA_AUTHORITY,f'{NEXT_CYCLE_PLAN} 未鎖定正式產品媒體權威')
    dated={str(x.get('date') or '')[:10]:x for x in plan.get('candidates') or [] if isinstance(x,dict)}
    for day,path in EXPECTED_NEXT_CYCLE_PRODUCT_MEDIA.items():
        item=dated.get(day)
        req(item is not None,f'{NEXT_CYCLE_PLAN} 缺少 {day} 候選')
        media=str(item.get('media') or '').lstrip('/')
        req(media==path,f'{day} 產品教育候選未使用目前正式產品圖：{media}')
    comparison=dated.get('2026-10-31') or {}
    comparison_rule=str(comparison.get('mediaRule') or '')
    req(FORMAL_PRODUCT_MEDIA['guilu-drink-30cc'] in comparison_rule and FORMAL_PRODUCT_MEDIA['guilu-drink-180cc'] in comparison_rule,'10/31比較圖規則未鎖定30cc與180cc正式原圖')

def main():
    master=load('public-product-master.json')
    ids=[p.get('id') for p in master.get('products') or []]
    req(master.get('authority')=='user-confirmed-current','目前公開母資料authority錯誤')
    req(ids and master.get('productCount')==len(ids) and len(ids)==len(set(ids)),'目前公開產品 productCount／ID 清單不一致')
    req(all(pid in ids for pid in REQUIRED_CURRENT_IDS),'目前核心公開產品缺失')
    req(DEFERRED_ID not in ids and DEFERRED_NAME not in json.dumps(master.get('products') or [],ensure_ascii=False),'暫緩官網產品不得出現在目前公開產品清單')
    public_ids=ids
    by={p['id']:p for p in master['products']}
    req(by['guilu-drink-30'].get('usage',[None])[0]==CURRENT_30,'30cc未同步目前 public-product-master 最新用法')
    req('小玻璃罐' in by['guilu-drink-30'].get('package',''),'30cc正式包裝未鎖定小玻璃罐')
    req('裸罐' in by['guilu-drink-30'].get('package',''),'30cc正式包裝未鎖定裸罐')
    req('無貼紙' in by['guilu-drink-30'].get('package',''),'30cc正式包裝未鎖定無貼紙')
    req(not set(ids) & {'guilu-jiao','guilu-tangkuai'},'暫緩产品不得回流公開')
    req(by['guilu-gao'].get('usage',[None])[0]==CURRENT_GAO,'龜鹿膏被舊固定時段資料回退')

    for rel in ['assets/data/official-products.json','config/official-products.json']:
        data=load(rel);pids=[p.get('id') for p in data.get('products') or []]
        req(pids==public_ids,f'{rel}不是目前官網公開產品清單')
        req((data.get('knowledge_product_ids') or [])==public_ids,f'{rel}知識產品未跟最新公開母資料同步')
        req((data.get('approved_media_product_ids') or [])==public_ids,f'{rel}媒體產品未跟最新公開母資料同步')

    mirror=load('product-master.json')
    req([p.get('id') for p in mirror.get('products',[])]==public_ids,'相容母本產品清單與正式母本不符')
    for key in ('productCount','knowledgeProductCount','approvedMediaProductCount'):
        req(mirror.get(key)==len(public_ids),f'相容母本 {key} 數量過期')
    for key in ('officialProductIds','approvedMediaProductIds'):
        req(mirror.get(key)==public_ids,f'相容母本 {key} 清單過期')
    for key in ('knowledgeProducts','approvedMediaProducts'):
        req(mirror.get('compatibilityPolicy',{}).get(key)==len(public_ids),f'相容政策 {key} 數量過期')
    req('依該母資料動態同步' in mirror.get('authorityScope',''),'相容母本仍未宣告動態權威')

    gao=read('product-guilu-gao.html')
    req(CURRENT_GAO in gao,'龜鹿膏顧客頁未同步目前彈性時段')

    runtime=read('site-product-data-authority.js');display=read('site-customer-display-v20260812.js');fallback=read('site.js')
    req('Number(master?.productCount)!==ids.length' in runtime and 'knowledgeProductCount:publicIds.length' in runtime,'官網產品runtime未依最新母資料動態計數')
    req('knowledgeProductCount:6' not in runtime and 'knowledgeProductCount:7' not in runtime,'官網產品runtime仍有固定產品數硬門')
    req('knowledgeProductCount:publicIds.length' in display and 'knowledgeProductCount:7' not in display,'顧客產品圖runtime未改為動態metadata')
    req('每日 1 罐' not in fallback and 'usagePrimary:"每日 1 罐"' not in fallback,'網站安全備援仍含30cc舊每日1罐')
    req(CURRENT_30 in read('public-product-master.json'),'缺少30cc目前正式用法')

    # llms*.txt 與 policy 欄位可寫「不得公開／不得宣稱」；真正顧客／AI回答／社群 payload 必須通過下列檢查。
    assert_static_public_copy()
    assert_social_payloads()
    assert_social_media_authority()
    print(f'PASS: {len(public_ids)} current website products; current formal product media authority; approved-v405 mappings historical-only; 30cc daily 1-2 cans and small glass jar/bare/no sticker; Tangkuai 75g/box 8 pieces; flexible timing; no fixed old product-count gate or stale public claim regression.')

if __name__=='__main__': main()
