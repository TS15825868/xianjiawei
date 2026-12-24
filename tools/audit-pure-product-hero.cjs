"use strict";
// 檢查最新「已確認原廠/使用者實拍」產品圖片，來源可追溯；不鎖定舊版路徑。
const fs=require("node:fs");
const vm=require("node:vm");
const crypto=require("node:crypto");
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const source=read("images/catalog-pure-v20261017/manifest.json");
const origin=read("images/catalog-user-original-v20261017/source-integrity.json");
const owner=read("ops/owner-approved-nine-packages-20261017.json");
const release=read("data/owner-final-product-photo-release-v20261017.json");
const luerongVerification=read("data/luerong-fen-current-label-photo-verification-20261225.json");
const own=read("public-product-master.json").products;
const partner=read("partner-catalog.json").products.filter(p=>p.public===true);
const authoritySource=fs.readFileSync("site-product-media-authority.js","utf8");
const context={window:{}};
vm.runInNewContext(authoritySource,context,{timeout:1500});
const media=context.window.XJW_PRODUCT_MEDIA_AUTHORITY;
const home=fs.readFileSync("index.html","utf8");
const listing=fs.readFileSync("products.html","utf8");
const trial=fs.readFileSync("trial.html","utf8");
const css=fs.readFileSync("site.css","utf8");
const errors=[];
const check=(ok,msg)=>{if(!ok)errors.push(msg);};
const normalized=value=>String(value||"").split("?")[0];
const approvedOwner=new Map();
for(const [id,v] of Object.entries(release.photoOriginals||{}))approvedOwner.set(v.image,{id,sha:v.publishedSha256,sourceSha:v.sourceSha256});
for(const item of release.fiveTeaRectifications||[])approvedOwner.set(item.straightenedMain,{id:item.product,sha:item.publishedSha256,original:item.originalSource});
const ownProductIds=new Set(own.map(p=>p.id));
const current=[...own.map(p=>({id:p.id,page:new URL(p.page,"https://ts15825868.github.io/xianjiawei/").pathname.split("/").pop(),image:media.mainImage(p.id)})),
  ...partner.map(p=>({id:p.id,page:p.page,image:p.image}))];
const verified=new Set();
const verifyPhoto=(id,path)=>{
  const image=normalized(path);
  check(image.startsWith("images/")&&!/(\/staging\/|\/design-review\/)/.test(image),id+" main path is not a reviewed image");
  if(!image.startsWith("images/")||!fs.existsSync(image)){check(false,id+" image missing "+image);return;}
  const data=fs.readFileSync(image);
  const webp=data.subarray(0,4).toString()==="RIFF"&&data.subarray(8,12).toString()==="WEBP";
  const png=data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  check(data.length>30000&&(webp||png),id+" main file has invalid image header/size");
  const digest=crypto.createHash("sha256").update(data).digest("hex");
  const newEvidence=read("images/catalog-real-owner-v20261019/manifest.json").products[id];
  const delivered=newEvidence && Object.values(newEvidence).find(e=>e.path===image);
  const ownerEntry=approvedOwner.get(image);
  const pureEntry=source.items.find(x=>x.file===image);
  const userEntry=origin.photos.find(x=>x.file===image&&x.id===id);
  if(delivered){
    check(digest===delivered.sha256,id+" delivered real photo SHA mismatch");
  }else if(image.startsWith("images/partner-products/20261113/")){
    const m=read("images/partner-products/20261113/manifest.json");
    const e=m.derivatives.find(x=>x.id===id&&x.path===image);
    check(!!e&&e.packagePixelsPreserved===true&&e.redrawn===false&&digest===e.sha256&&fs.existsSync(e.source),id+" current original photo derivative evidence missing");
    if(e&&fs.existsSync(e.source))check(crypto.createHash("sha256").update(fs.readFileSync(e.source)).digest("hex")===e.sourceSha256,id+" actual original source hash differs");
  }else if(id==="luerong-fen"&&image==="images/catalog-clean-studio-v20261016-v5/luerong-fen-closed-detail.webp"){
    // The only primary-use exception is a complete already-public jar photo matching the current label.
    // Verify exact immutable pixels and source chain, not a directory-wide relaxation.
    const v=luerongVerification,photo=v.currentPhoto,src=v.source,old=v.supersededPrimary;
    const hash=file=>crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    check(v.schema==="xjw-current-label-matched-existing-photo-v1"&&v.productId===id&&v.role==="current-public-primary-complete-sealed-jar",id+" current-label verification scope mismatch");
    check(photo.path===image&&photo.sha256==="f507493dab13b6936d9de47f789d201033bf984747e9683de58bc68f9067d634"&&digest===photo.sha256&&data.length===69636&&photo.bytes===69636&&photo.width===1122&&photo.height===1402,id+" verified closed jar byte/hash mismatch");
    const gallery=read(photo.manifest).items.find(e=>e.file===image);
    check(gallery?.kind==="sealed-original-container-only"&&gallery.source===src.cutoutPath&&src.cutoutPath==="images/product-cutout-review/luerong-fen.png",id+" verified gallery original source mismatch");
    const cutout=read(src.cutoutManifest).products?.find(e=>e.id===id)||null;
    check(!!cutout&&cutout.path===src.cutoutPath&&cutout.sourcePixelsUnchanged===true&&cutout.sourceSha256===src.cutoutSha256&&src.cutoutSha256==="d1ff289ce779cd9d0dead94dde43343156eb39d767aa5d647f38f8ef1f8290b7"&&hash(src.cutoutPath)===src.cutoutSha256,id+" cutout provenance mismatch");
    check(src.originalPath==="images/luerong-fen.jpg"&&src.originalSha256==="40146214e6995cefdcf970649bb4f6d2fd560ff5928e9d268ef5236655125268"&&hash(src.originalPath)===src.originalSha256,id+" original photo hash mismatch");
    check(old.path==="images/catalog-owner-final-v20261017/luerong-fen-main.webp"&&old.sha256==="9436e65382641086ae9dcc7d7008788f3a243224201e8480c94dd5b75dbe3685"&&hash(old.path)===old.sha256&&release.photoOriginals[id]?.publishedSha256===old.sha256,id+" historical owner photo/release must remain unchanged");
  }else if(ownerEntry){
    check(digest===ownerEntry.sha,id+" current owner-approved image SHA mismatch");
    if(ownerEntry.sourceSha){
      const original=owner.photos[ownerEntry.id]; // 丹參系列與玫瑰果品項共用同一張經核准的系列代表實拍
      check(!!original&&original.sha256===ownerEntry.sourceSha,id+" owner-provided source SHA not recorded correctly");
    }else if(ownerEntry.original){
      check(fs.existsSync(ownerEntry.original),id+" prior true photographic tea front no longer present");
    }
  }else if(userEntry){
    check(digest===userEntry.mediaSha256,id+" owner-original photo hash mismatch");
    check(/^[0-9a-f]{64}$/.test(userEntry.originalSha256),id+" unverified uploaded source");
  }else if(pureEntry){
    check(pureEntry.preserved===true&&pureEntry.redrawn===false&&fs.existsSync(pureEntry.source),id+" photographed source missing or redrawn");
  }else check(false,id+" photographed packaging provenance not found; add new source evidence instead of locking old version");
};
for(const p of current){
  check(!verified.has(p.id),"duplicate published ID "+p.id);
  verified.add(p.id);
  const image=normalized(p.image);
  verifyPhoto(p.id,image);
  const detail=fs.existsSync(p.page)?fs.readFileSync(p.page,"utf8"):"";
  for(const [name,html] of [["catalog",listing],["detail",detail],["media authority",authoritySource]]){
    check(html.includes(image),p.id+" "+name+" does not show approved full package");
  }
  // 首頁只需具有核准自有商品的非 JS 備援，合作商品完整性由商品總覽與詳情檢查。
  if (own.slice(0,4).some(item=>item.id===p.id)) check(home.includes(image),p.id+" approved homepage fallback photo missing");
  check(media.mainImage(p.id)===image,p.id+" runtime catalog mismatch");
}
const correctedPath=luerongVerification.currentPhoto.path;
const correctedUrl="https://ts15825868.github.io/xianjiawei/"+correctedPath;
const publicOwn=read("data.json").products.find(x=>x.id==="luerong-fen");
const publicCatalog=read("catalog-public.json").products.find(x=>x.id==="luerong-fen");
check(media.mainImage("luerong-fen")===correctedPath&&read("data/product-media-authority.json").products["luerong-fen"].mainImage===correctedPath,"luerong-fen current label role not active");
check(publicOwn?.image===correctedPath&&["image","imageUrl","image_url"].every(key=>publicCatalog?.[key]===correctedUrl),"luerong-fen current catalog mirrors diverge");
const productHtml=fs.readFileSync("product-luerong-fen.html","utf8");
for(const marker of ["property=\"og:image\" content=\"","name=\"twitter:image\" content=\"","\"image\":\""]){
  check(productHtml.includes(marker+correctedUrl+"\""),"luerong-fen metadata image does not match: "+marker);
}
check(JSON.stringify(read("geo-data.json")).includes(correctedUrl),"luerong-fen GEO image does not match");
for(const path of ["site.js","site-product-image-safety.js","site-choose-current-catalog.js","site-product-media-authority.js","data/product-media-authority.json","index.html","products.html","product-luerong-fen.html","catalog-public.json","data.json","geo-data.json"]){
  const contents=fs.readFileSync(path,"utf8");check(contents.includes(correctedPath)&&!contents.includes(luerongVerification.supersededPrimary.path),"luerong-fen stale current display reference "+path);
}
const tea=partner.find(p=>p.id==="danshen-tea-collection");
check(tea&&tea.variants?.length===6,"all six tea variants must remain independent");
if(tea){
 const details=fs.readFileSync(tea.page,"utf8");
 for(const v of tea.variants||[]){
   check(v.id&&v.image,"tea variant missing ID/photo");
   verifyPhoto(v.id,v.image);
   check(details.includes(v.image),v.id+" not linked in formal tea detail page");
   check(media.mainImage(v.id)===v.image,v.id+" variant/photo authority mismatch");
 }
}
for(const id of ["guilu-drink-30","guilu-drink-180"]){
 const currentPath=media.mainImage(id);
 check(trial.includes(currentPath),"trial photo mismatch for current approved "+id);
}
check(css.includes("catalog-owner-final-v20261017/") && css.includes("object-fit:contain") && css.includes("#F7F4ED"),
      "current complete pack style missing for approved carton photos");
for(const old of ["images/partner-products/scenes-v20261016/four-treasures-front-scene.webp",
 "images/partner-products/scenes-v20261016/er-zhen-bao-royalherb-original-scene.webp"]){
 check(!home.includes(old)&&!listing.includes(old),"old decorative image linked "+old);
}
if(errors.length){
 console.error(errors.map(e=>"FAIL "+e).join("\n"));
 process.exitCode=1;
}else console.log("PASS "+current.length+" public SKUs + 6 tea packages: authentic SHA-tracked images, full package CSS and current trial routes");
