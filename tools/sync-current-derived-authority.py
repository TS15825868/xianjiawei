#!/usr/bin/env python3
from __future__ import annotations
import json
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
MASTER=ROOT/'public-product-master.json'
REQUIRED_CURRENT_IDS=['guilu-gao','guilu-drink-30','guilu-drink-180','luerong-fen']
DEFERRED_ID='qixuan-guilu-drink-powder'
# Current user-confirmed product master, not a hard-coded historic dosage string,
# is the source for derived public-catalog normalization.
WRITE='--write' in sys.argv


def dump(path,data):
    text=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if WRITE: path.write_text(text,encoding='utf-8')
    return text

def normalize_product(item,master_by):
    pid=item.get('id')
    source=master_by.get(pid)
    if not source: return item
    out=dict(item)
    out['name']=source['name']
    for key in ['specification','size','spec']:
        if key in out or key=='specification': out[key]=source['specification']
    if source.get('package'): out['package']=source['package']
    if source.get('ingredients'): out['ingredients']=list(source['ingredients'])
    if source.get('usage'):
        out['usage']=list(source['usage'])
        out['usagePrimary']=source['usage'][0]
        if 'usage_primary' in out: out['usage_primary']=source['usage'][0]
        adjustment=source.get('usageAdjustment') or next((x for x in source['usage'][1:] if isinstance(x,str) and '調整' in x),'')
        if adjustment: out['usageAdjustment']=adjustment
        else: out.pop('usageAdjustment',None)
    if source.get('storage'): out['storage']=list(source['storage'])
    if source.get('usageTiming'): out['usageTiming']=source['usageTiming']
    if source.get('detail'): out['detailUnitApprox']=source['detail']
    return out

def normalize_file(path,master_by,public_ids):
    if not path.exists(): return
    data=json.loads(path.read_text(encoding='utf-8'))
    products=data.get('products')
    if isinstance(products,list):
        local_by={x.get('id'):x for x in products}
        data['products']=[normalize_product(local_by.get(pid,{'id':pid}),master_by) for pid in public_ids]
    elif isinstance(products,dict):
        data['products']={pid:normalize_product({'id':pid,**products.get(pid,{})},master_by) for pid in public_ids}
    if 'knowledgeProductIds' in data: data['knowledgeProductIds']=list(public_ids)
    if 'knowledgeProductCount' in data: data['knowledgeProductCount']=len(public_ids)
    if 'officialProductIds' in data: data['officialProductIds']=list(public_ids)
    if 'officialProductCount' in data: data['officialProductCount']=len(public_ids)
    if 'productCount' in data: data['productCount']=len(public_ids)
    if 'knowledge_product_ids' in data: data['knowledge_product_ids']=list(public_ids)
    if 'approved_media_product_ids' in data: data['approved_media_product_ids']=list(public_ids)
    if 'approvedMediaProductCount' in data: data['approvedMediaProductCount']=len(public_ids)
    if 'approvedMediaProductIds' in data: data['approvedMediaProductIds']=list(public_ids)
    if isinstance(data.get('runtime'),dict):
        for key in ('knowledgeProductCount','approvedMediaProductCount','productCount'):
            if key in data['runtime']: data['runtime'][key]=len(public_ids)
    if path.name=='product-master.json':
        data['authorityScope']="相容資料鏡像；目前公開最高文字權威為 public-product-master.json。公開產品清單與數量依該母資料動態同步；本檔不得覆蓋公開母資料，也不得由舊固定產品數重新加入暫緩對外產品。"
        policy=data.get('compatibilityPolicy')
        if not isinstance(policy,dict): raise SystemExit('product-master.json 缺少相容政策')
        policy['knowledgeProducts']=len(public_ids)
        policy['approvedMediaProducts']=len(public_ids)
    text=dump(path,data)
    if DEFERRED_ID in text: raise SystemExit(f'{path.name}仍含暫緩對外產品')

def main():
    master=json.loads(MASTER.read_text(encoding='utf-8'))
    ids=[str(p.get('id') or '').strip() for p in master.get('products') or [] if str(p.get('id') or '').strip()]
    if master.get('authority')!='user-confirmed-current' or not ids or master.get('productCount')!=len(ids) or len(set(ids))!=len(ids):
        raise SystemExit('public-product-master.json目前公開產品權威／productCount不一致')
    for pid in REQUIRED_CURRENT_IDS:
        if pid not in ids: raise SystemExit(f'目前核心公開產品缺失：{pid}')
    if DEFERRED_ID in ids: raise SystemExit('暫緩產品不得由舊固定產品數重新加入官網')
    if set(ids) & {'guilu-jiao','guilu-tangkuai'}: raise SystemExit('暫緩產品不得回流公開')
    by={p['id']:p for p in master['products']}
    public_ids=ids
    usage30=by['guilu-drink-30'].get('usage')
    if not isinstance(usage30,list) or not usage30 or not isinstance(usage30[0],str) or not usage30[0].strip():
        raise SystemExit('30cc最新正式用法缺失；請核對 user-confirmed-current 產品母資料')
    adjustment=by['guilu-drink-30'].get('usageAdjustment') or next((x for x in usage30[1:] if isinstance(x,str) and '調整' in x),'')
    for rel in ['data.json','catalog-public.json','product-master.json','assets/data/official-products.json','config/official-products.json']:
        normalize_file(ROOT/rel,by,public_ids)
    # Metadata and public AI overview derive from the same current product list.
    for rel in ['content/public-post-library.json','content/post-bank-current-authority-v20260809.json','content/public-content-policy.json','content/ai-brand-control-v20260807.json','content/visual-production-spec-current.json']:
        data=json.loads((ROOT/rel).read_text(encoding='utf-8'))
        def update_counts(value):
            if isinstance(value,dict):
                for key,item in list(value.items()):
                    if key in ['productCount','knowledgeProductCount','knowledgeProducts','knowledge_product_count']: value[key]=len(public_ids)
                    elif key in ['approvedMediaProductCount','approvedMediaProducts','approved_media_product_count']: value[key]=len(public_ids)
                    else: update_counts(item)
            elif isinstance(value,list):
                for item in value: update_counts(item)
        update_counts(data)
        facts=data.get('productAuthority',{}).get('canonicalFacts',{})
        if 'guiluDrink30' in facts:
            if adjustment: facts['guiluDrink30']['usageAdjustment']=adjustment
            else: facts['guiluDrink30'].pop('usageAdjustment',None)
        if 'guilu-drink-30' in (data.get('products') or {}):
            if adjustment: data['products']['guilu-drink-30']['usageAdjustment']=adjustment
            else: data['products']['guilu-drink-30'].pop('usageAdjustment',None)
        dump(ROOT/rel,data)
    for rel in ['assets/data/official-products.json','config/official-products.json','ai-answers.json','geo-data.json']:
        text=(ROOT/rel).read_text(encoding='utf-8')
        if DEFERRED_ID in text: raise SystemExit(f'{rel}仍含暫緩對外產品')
    print(f'PASS current public derived authority: {len(public_ids)} products, 30cc source usage={usage30[0]}, deferred product excluded; mode={"write" if WRITE else "check"}.')

if __name__=='__main__': main()
