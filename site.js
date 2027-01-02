"use strict";

/* 仙加味全站穩定啟動器｜2026-09-13 production performance v15
 * 正式資料 → 產品圖 → DM → 核心；其餘視覺／守門／Modal 為附加層。
 * 不使用 document.write；單一附加層失敗不阻塞主內容。
 * 已由頁面載入的同一路徑 CSS／JS 不重抓、不重跑，避免版本參數不同造成重複請求。
 * data.json 逾時／失敗時使用目前已確認官網產品安全備援；正式產品清單仍以 public-product-master.json 為權威。
 * public-product-master.json 為官網公開產品文字最高權威；柒玄茶目前不放官網。
 */
(function () {
  if (window.__XJW_SITE_WRAPPER_V6__) return;
  window.__XJW_SITE_WRAPPER_V6__ = true;

  // Public concierge is independent of the main UI and loads its knowledge only on demand.
  const concierge = document.createElement("script");
  concierge.src = new URL("site-concierge.js?v=20270102-intent-1", document.currentScript.src).href;
  concierge.async = true;
  document.head.appendChild(concierge);

  const analytics = document.createElement("script");
  analytics.src = new URL("site-analytics.js?v=20261204-guide-filter-coverage-v1", document.currentScript.src).href;
  analytics.async = true;
  document.head.appendChild(analytics);

  const VERSION = "20261109-readable-controls-v11";
  const PRODUCT_MEDIA_AUTHORITY = `site-product-media-authority.js?v=20261225-luerong-label-photo-v1`;
  const AUTHORITY = `site-product-data-authority.js?v=${VERSION}`;
  const PRODUCT_DISPLAY = `site-customer-display-v20260812.js?v=${VERSION}`;
  const DM_AUTHORITY = `site-dm-authority-v20260811.js?v=${VERSION}`;
  const CORE = `site-core-v410.js?v=${VERSION}&catalog-display=20261113-unified&entry-source=20261118&footer-copy=20261128&section-nav=20261206&faq-entry=1&line-accessible-name=20261227&main-bypass=20270102`;
  const MEDIA_MODAL = `site-media-modal-final-v20260814.js?v=${VERSION}&layout-jump=3`;
  const SAFETY = `site-product-image-safety.js?v=20261225-luerong-label-photo-v1&detail-preservation=v7`;
  const VARIANTS = `site-official-product-variants.js?v=${VERSION}`;
  const PUBLIC_CLEANUP = `site-public-content-cleanup-v20260809.js?v=${VERSION}`;
  const IMAGE_RETIREMENT = `site-public-image-retirement-v20260812.js?v=${VERSION}`;
  const MASCOT = `site-mascot-placement-v20260812.js?v=${VERSION}`;
  const STABILITY = `site-stability-v20260814.js?v=${VERSION}`;
  const CURRENT_GAO_TIMING = "食用時間可依個人使用習慣與作息時間安排";

  const STYLES = ["site.css?v=20261109-readable-controls-v7"];

  const SAFE_DATA = Object.freeze({
    version: `${VERSION}-fallback`,
    authorityScope: "current-website-products-and-approved-media; public-product-master.json is current website text authority",
    brand: "仙加味",
    lineId: "@762jybnm",
    get officialProductIds(){return this.products.map(product=>product.id);},
    get officialProductCount(){return this.products.length;},
    get knowledgeProductCount(){return this.products.length;},
    get approvedMediaProductCount(){return this.products.filter(product=>product.image).length;},
    products: [
      {id:"guilu-drink-30",series:"仙加味・龜鹿",name:"龜鹿飲30cc玻璃罐",displayName:"龜鹿飲30cc玻璃罐",size:"30cc／罐（小玻璃罐）",image:`images/catalog-owner-final-v20261017/guilu-drink-30-main.webp?v=${VERSION}`,description:"30cc 玻璃罐，開罐即飲，適合外出攜帶或先試小份量。",ingredients:["水","鹿角萃取物","龜板萃取物","枸杞","紅棗","黃耆","粉光蔘"],usage:["每日 1～2 罐，可依個人需求調整","可依個人需求調整","可隔水加熱或溫熱飲用","避免冰飲","第一次嘗試或還不熟悉味道時，可先少量食用。","選購 11 罐，以每次 1 罐計共 11 次；每天 1 罐為 11 天，每天 2 罐為 5 整天另 1 罐"],usagePrimary:"每日 1～2 罐，可依個人需求調整",storage:["未開封置於陰涼乾燥處","避免高溫與日光直射","開罐後請儘速飲用完畢"],purpose:"輕巧即飲",fit:"希望方便即飲或外出攜帶的人",page:"product-guilu-drink-30cc.html",detailPage:"product-guilu-drink-30cc.html"},
      {id:"guilu-drink-180",series:"仙加味・龜鹿",name:"龜鹿飲180cc鋁袋",displayName:"龜鹿飲180cc鋁袋",size:"180cc／包（鋁袋）",image:`images/catalog-owner-final-v20261017/guilu-drink-180-main.webp?v=${VERSION}`,description:"180cc鋁袋即飲型態，維持正式狹長鋁袋比例。",ingredients:["水","鹿角萃取物","龜板萃取物","枸杞","紅棗","黃耆","粉光蔘"],usage:["每日一包","可隔水加熱或溫熱飲用","避免冰飲","第一次嘗試或還不熟悉味道時，可先少量食用。","選購 11 包，以每天 1 包換算，可喝 11 天"],usagePrimary:"每日一包",storage:["未開封置於陰涼乾燥處","避免高溫與日光直射","開封後請儘速飲用完畢"],purpose:"完整份量即飲",fit:"偏好180cc份量或居家安排的人",page:"product-guilu-drink-180cc.html",detailPage:"product-guilu-drink-180cc.html"},
      {id:"guilu-gao",series:"仙加味・龜鹿",name:"龜鹿膏",displayName:"龜鹿膏",size:"100g／罐",image:`images/catalog-owner-final-v20261017/guilu-gao-main.webp?v=${VERSION}`,description:"100g罐裝膏狀型態，可直接取用或以溫熱水化開。",ingredients:["鹿角萃取物","龜板萃取物","枸杞","紅棗","黃耆","粉光蔘"],usage:[CURRENT_GAO_TIMING,"一般每次取約一顆玻璃小彈珠大小，依產品標示及個人飲食習慣適量調整","第一次嘗試或還不熟悉味道時，可先少量食用。","可直接食用，或加入約100～300mL溫熱水化開；水量越多口感越清淡","日常可每日一次，亦可依標示及個人習慣安排早上、下午各一次","100g／罐，使用次數與天數依實際取用量及頻率而異，非開封保存期限"],usagePrimary:CURRENT_GAO_TIMING,storage:["未開封置於陰涼乾燥處","開罐後密封冷藏"],purpose:"日常安排",fit:"想依自己的生活節奏安排取用的人",page:"product-guilu-gao.html",detailPage:"product-guilu-gao.html"},
      {id:"luerong-fen",series:"仙加味",name:"鹿茸粉",displayName:"鹿茸粉",size:"75g／罐",image:`images/catalog-clean-studio-v20261016-v5/luerong-fen-closed-detail.webp`,description:"75g罐裝鹿茸粉，可依日常習慣自行搭配溫熱飲品。",ingredients:["鹿茸"],usage:["使用時間可依個人使用習慣與作息時間安排","第一次嘗試或還不熟悉味道時，可先少量食用。","依個人習慣及包裝標示取適量","加入溫開水、牛奶、豆漿或其他飲品攪拌均勻，可依飲品量調整濃淡","75g／罐，使用次數與天數依實際取用量及頻率而異"],storage:["置於陰涼乾燥處","使用後密封保存"],purpose:"粉狀自行搭配",fit:"習慣自行搭配溫熱飲品的人",page:"product-luerong-fen.html",detailPage:"product-luerong-fen.html"}
    ],
    combos: [], recommend: [], recipes: [], videos: [], faqs: [], pageContent: {},
    runtime:{productTextAuthority:"public-product-master.json",get knowledgeProductCount(){return SAFE_DATA.products.length;},get approvedMediaProductCount(){return SAFE_DATA.approvedMediaProductCount;},productMainImageSource:"images/catalog-pure-v20261017/",productDetailImageSource:"images/dm-final/",deferredWebsiteProduct:"qixuan-guilu-drink-powder",guiluGaoUsageTiming:CURRENT_GAO_TIMING}
  });

  function cleanAssetPath(value){
    try{return new URL(value,document.baseURI).pathname.replace(/^.*\/xianjiawei\//,"").replace(/^\//,"");}
    catch{return String(value||"").split("?")[0].replace(/^\.\//,"").replace(/^\//,"");}
  }
  function installFailsafeStyle(){
    if(document.getElementById("xjw-stability-failsafe"))return;
    const style=document.createElement("style");
    style.id="xjw-stability-failsafe";
    style.textContent=`.reveal{opacity:1!important;transform:none!important;visibility:visible!important}.site-header:empty{min-height:64px;background:#f7f4ed;border-bottom:1px solid rgba(11,31,59,.08)}`;
    document.head.appendChild(style);
  }
  function loadStyles(){
    // Page HTML is the approved CSS cache authority. Do not silently replace a
    // newer stylesheet with the bootstrap's emergency fallback on startup.
    const existing=document.querySelector('link[rel="stylesheet"][href^="site.css"]');
    if(existing){
      const declared=existing.getAttribute('href')||'';
      if(/^site\.css\?v=[A-Za-z0-9._-]+$/.test(declared))return;
      existing.setAttribute('href',STYLES[0]);
      return;
    }
    const link=document.createElement("link");link.rel="stylesheet";link.href=STYLES[0];
    document.head.appendChild(link);
  }
  function installEmergencyHeader(){
    const header=document.getElementById("site-header");
    if(!header||header.children.length)return;
    header.dataset.xjwEmergency="1";
    header.innerHTML=`<div class="header-inner"><a class="brand-mark" href="index.html" aria-label="仙加味首頁"><img src="images/logo.png?v=${VERSION}" alt="仙加味" decoding="async"><span class="brand-mark__copy"><span class="brand-mark__name">仙加味</span><span class="brand-mark__tagline">補養，是一種節奏。</span></span></a><a class="btn btn-outline" href="products.html">產品</a></div>`;
  }
  function loadScript(src,timeoutMs=5000){
    const clean=cleanAssetPath(src);
    const existing=[...document.scripts].find(script=>script.src&&cleanAssetPath(script.getAttribute("src")||script.src)===clean);
    if(existing)return Promise.resolve({src,ok:true,skipped:true});
    return new Promise(resolve=>{
      const script=document.createElement("script");let settled=false;
      const finish=ok=>{if(settled)return;settled=true;clearTimeout(timer);if(!ok)script.remove();resolve({src,ok});};
      const timer=setTimeout(()=>{console.warn("仙加味資源載入逾時，已略過：",src);finish(false);},timeoutMs);
      script.src=src;script.async=false;script.onload=()=>finish(true);script.onerror=()=>{console.warn("仙加味資源載入失敗，已略過：",src);finish(false);};
      document.head.appendChild(script);
    });
  }
  function isDataRequest(input){
    const raw=typeof input==="string"?input:String(input?.url||"");
    try{return /(?:^|\/)data\.json(?:[?#]|$)/i.test(new URL(raw,location.href).pathname);}catch{return false;}
  }
  function safeDataResponse(reason){
    console.warn("仙加味資料改用安全備援：",reason);
    document.documentElement.dataset.xjwDataMode="fallback";
    return new Response(JSON.stringify(SAFE_DATA),{status:200,headers:{"Content-Type":"application/json; charset=utf-8","X-XJW-Fallback":"1"}});
  }
  function installDataFetchTimeout(){
    if(window.__XJW_DATA_FETCH_TIMEOUT_V6__)return;
    window.__XJW_DATA_FETCH_TIMEOUT_V6__=true;
    const previousFetch=window.fetch.bind(window);
    window.fetch=async function(input,init){
      if(!isDataRequest(input))return previousFetch(input,init);
      window.__XJW_DATA_REQUESTED__=true;let timer=null;
      try{
        const request=previousFetch(input,init);
        const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("data.json timeout")),5000);});
        const response=await Promise.race([request,timeout]);
        if(!response?.ok)return safeDataResponse(`HTTP ${response?.status||"error"}`);
        document.documentElement.dataset.xjwDataMode="live";return response;
      }catch(error){return safeDataResponse(error?.message||"request failed");}
      finally{if(timer)clearTimeout(timer);}
    };
  }
  function ensureCoreBooted(attempt=0){
    if(document.body?.classList.contains("ux-v410")||window.__XJW_SITE_INITIALIZED__)return;
    if(document.readyState!=="loading"&&typeof window.initSite==="function"){
      try{
        const result=window.initSite();
        if(result&&typeof result.catch==="function")result.catch(error=>console.warn("仙加味核心備援啟動失敗",error));
        return;
      }catch(error){console.warn("仙加味核心備援啟動失敗",error);}
    }
    if(attempt<30)setTimeout(()=>ensureCoreBooted(attempt+1),100);
  }
  const PAGE=String(document.body?.dataset?.page||location.pathname.split("/").pop()?.replace(/\.html$/i,"")||"home").trim();
  const PRODUCT_DATA_PAGES=new Set(["products","product-detail","trial","dm"]);
  const PRODUCT_UI_PAGES=new Set(["home","products","choose","combo","recipes","why-guilu","product-detail","trial","dm","dm-retired"]);
  const VARIANT_PAGES=new Set(["products","product-detail"]);
  const MASCOT_PAGES=new Set(["choose","faq"]);
  const CLEANUP_PAGES=new Set(["home","products","knowledge","video"]);
  const RETIREMENT_PAGES=new Set(["home","products","product-detail","trial","combo","guide","contact"]);
  const assetName=src=>String(src||"").split("?")[0].split("/").pop();

  function criticalAddons(page){
    const scripts=[STABILITY];
    if(PRODUCT_UI_PAGES.has(page))scripts.push(MEDIA_MODAL,SAFETY);
    if(VARIANT_PAGES.has(page))scripts.push(VARIANTS);
    if(MASCOT_PAGES.has(page))scripts.push(MASCOT);
    return scripts;
  }
  function deferredAddons(page){
    const scripts=[];
    if(CLEANUP_PAGES.has(page))scripts.push(PUBLIC_CLEANUP);
    if(RETIREMENT_PAGES.has(page))scripts.push(IMAGE_RETIREMENT);
    return scripts;
  }
  function scheduleDeferredScripts(sources){
    if(!sources.length)return;
    const run=()=>Promise.all(sources.map(src=>loadScript(src))).catch(error=>console.warn("仙加味延後模組載入失敗",error));
    const idle=()=>{"requestIdleCallback" in window?requestIdleCallback(run,{timeout:1800}):run();};
    const schedule=()=>setTimeout(idle,1500);
    if(document.readyState==="complete")schedule();
    else window.addEventListener("load",schedule,{once:true});
  }
  async function boot(){
    document.documentElement.dataset.xjwRuntimeLoading=VERSION;
    document.documentElement.dataset.xjwPagePlan=PAGE;
    installFailsafeStyle();loadStyles();installEmergencyHeader();
    await Promise.all([loadScript(PRODUCT_MEDIA_AUTHORITY,8000),loadScript(AUTHORITY,8000)]);
    const preCore=PRODUCT_DATA_PAGES.has(PAGE)?[PRODUCT_DISPLAY,DM_AUTHORITY]:[];
    document.documentElement.dataset.xjwPreCoreAddons=preCore.map(assetName).join(",");
    if(preCore.length)await Promise.all(preCore.map(src=>loadScript(src,8000)));
    installDataFetchTimeout();
    let coreResult=await loadScript(CORE,10000);
    if(!coreResult.ok) coreResult=await loadScript(`${CORE}&retry=1`,10000);
    if(!coreResult.ok) throw new Error("仙加味核心程式載入失敗");
    ensureCoreBooted();
    const critical=criticalAddons(PAGE);
    const deferred=deferredAddons(PAGE);
    document.documentElement.dataset.xjwCriticalAddons=critical.map(assetName).join(",");
    document.documentElement.dataset.xjwDeferredAddons=deferred.map(assetName).join(",");
    if(critical.length)await Promise.all(critical.map(src=>loadScript(src)));
    scheduleDeferredScripts(deferred);
    document.documentElement.dataset.xjwRuntime=VERSION;delete document.documentElement.dataset.xjwRuntimeLoading;
    document.querySelectorAll(".reveal").forEach(element=>element.classList.add("show"));
  }
  boot().catch(error=>{
    console.error("仙加味網站啟動器發生未預期錯誤",error);
    document.querySelectorAll(".reveal").forEach(element=>element.classList.add("show"));
    document.documentElement.dataset.xjwRuntime=`${VERSION}-fallback`;
  });
})();

