/* 仙加味官網智慧管家 v1 — deterministic, public knowledge only, no inference API or message storage. */
(function (root) {
  "use strict";
  const HELP = "https://line.me/R/oaMessage/%40762jybnm/?" + encodeURIComponent("找客服");
  const GENERAL = Object.freeze([
    ["choose","商品怎麼選"], ["trial","申請免費試喝"], ["price","價格與購買"], ["delivery","配送與取貨"], ["brand","認識仙加味"], ["help","找人工客服"]
  ]);
  const PRODUCT = Object.freeze([
    ["ingredients","成分是什麼"], ["use","如何食用"], ["storage","怎麼保存"], ["compare","商品有什麼差別"], ["price","價格與購買"], ["help","找人工客服"]
  ]);
  const normalize = s => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s，。、！？?！：:／\/（）()]/g,"");
  const route = (label, href) => ({label,href});
  const handoff = route("用 LINE 找客服", HELP);
  const fallback = (message="官網知識庫目前無法確認這個問題，歡迎透過官方 LINE 由專人協助。") =>
    ({title:"讓專人協助您", text:message, links:[handoff,route("看常見問題","faq.html")]});
  function publicPage(value) {
    if (typeof value !== "string") return null;
    const m = value.match(/^(?:https:\/\/ts15825868\.github\.io\/xianjiawei\/)?(product-[a-z0-9-]+\.html)$/);
    return m ? m[1] : null;
  }
  const ownAliases = {
    "guilu-gao":["龜鹿膏"],"guilu-drink-30":["龜鹿飲30cc","30cc玻璃罐","30cc小玻璃罐","30cc"],
    "guilu-drink-180":["龜鹿飲180cc","180cc鋁袋","180cc"],"luerong-fen":["鹿茸粉"]
  };
  const partnerAliases = {"uboss-sizhenbao":["四珍寶"],"royalherb-erzhenbao-64":["二珍寶"],"guilu-vitality":["龜鹿活力飲"],"danshen-tea-collection":["丹參茶包","丹參茶系列"],"jinan-sisheng-siwuyin":["參仲四物飲"]};
  function cleanArray(value) {return Array.isArray(value) && value.every(x => typeof x === "string" && x.length > 0 && x.length <= 300) ? value : [];}
  function buildKnowledge(master, faq, partners) {
    const list = [];
    if (master && master.authority==="user-confirmed-current" && master.brand?.name==="仙加味" && Array.isArray(master.products) && master.productCount===master.products.length) {
      for(const p of master.products){
        const page=publicPage(p.page);
        if(!page || typeof p.id!=="string" || typeof p.name!=="string" || typeof p.specification!=="string") continue;
        list.push({id:p.id,name:p.name,page,own:true,spec:p.specification,ingredients:cleanArray(p.ingredients),usage:cleanArray(p.usage),storage:cleanArray(p.storage),aliases:[p.name,...(ownAliases[p.id]||[])]});
      }
    }
    if (Array.isArray(partners?.products)) {
      for(const p of partners.products){
        // No hidden, grouped variants, prescription items, seller data, nutrition or price fields.
        const page=publicPage(p.page);
        if(p.public!==true || !page || p.groupedIn || typeof p.id!=="string" || typeof p.name!=="string" || list.some(x=>x.page===page)) continue;
        if(typeof p.size!=="string" || !p.size.trim()) continue;
        list.push({id:p.id,name:p.displayName||p.name,page,own:false,spec:p.size,ingredients:cleanArray(p.ingredients),usage:[],storage:[],aliases:[p.name,p.displayName,...(partnerAliases[p.id]||[])].filter(x=>typeof x==="string"&&x)});
      }
    }
    const answers=new Map();
    if(faq?.brand==="仙加味" && faq.sourceOfTruth==="public-product-master.json" && Array.isArray(faq.answers)){
      for(const a of faq.answers) if(typeof a.id==="string" && typeof a.answer==="string" && a.answer.length<=1800) answers.set(a.id,a.answer);
    }
    return {products:list,answers};
  }
  function answer(knowledge, key, contextId, input=""){
    const products=knowledge?.products||[], answers=knowledge?.answers||new Map();
    const current = products.find(p=>p.id===contextId);
    const q=normalize(input);
    // Safety and human handoff have priority over product matches and convenient food answers.
    if(q && /(?:胸痛|呼吸困難|喘不過氣|昏倒|意識不清|大量出血)/.test(q)) return {title:"請先尋求緊急醫療協助",text:"如有急迫危險症狀，請立即就醫或撥打119。",links:[]};
    if(q && /(?:治療|療效|功效|改善|痊癒|醫療|生病|疾病|慢性病|糖尿|高血壓|腎病|腎臟|肝病|癌|過敏|孕婦|懷孕|哺乳|幼兒|小孩|兒童|寵物|毛孩|狗|貓|手術|藥物|服藥|吃藥|西藥|抗凝血|副作用|禁忌|體質|症狀|疼痛|血糖|血壓|關節炎|失眠)/.test(q))
      return {title:"個人適用性請先確認",text:"我可以協助查詢產品成分、規格與一般食用方式。若涉及個人健康、用藥或是否適合食用，請先諮詢醫師或藥師，商品資訊可由仙加味人工客服協助。",links:[handoff]};
    if(q && /(?:訂單|訂購了|退款|退貨|換貨|客訴|取消|物流單號|查單|未收到|欠款|付款|轉帳|驗證碼|密碼|信用卡|地址|電話|身分證|個資)/.test(q)) return fallback("訂單、付款、售後與個別問題請由官方 LINE 專人處理；此處不用輸入個人資料。");
    let p=current;
    if(q){
      const matches=products.filter(x=>x.aliases.some(a=>normalize(a)&&q.includes(normalize(a)))).sort((a,b)=>Math.max(...b.aliases.map(x=>normalize(x).length))-Math.max(...a.aliases.map(x=>normalize(x).length)));
      if(matches.length===1)p=matches[0];
      if(matches.length>1 || /(?:差別|差異|差在哪|比較|怎麼選|哪個|哪種|不同)/.test(q)) {
        if(q.includes("30cc")&&q.includes("180cc")) key="drinkCompare";
        else if(q.includes("龜鹿膏")&&q.includes("龜鹿飲")) key="gaoCompare";
        else if(q.includes("龜鹿飲")&&!q.includes("龜鹿膏")) key="drinkCompare";
        else if(/(?:差別|差異|差在哪|比較|怎麼選|哪個|哪種|不同)/.test(q)) key="compare";
        else return fallback("您提到不同商品，可以先查看商品比較，再選擇一款詢問詳細資訊。");
      }
      else if(/(?:試喝|試飲)/.test(q)) key="trial";
      else if(/(?:價格|價錢|多少錢|優惠|折扣|怎麼買|購買|庫存|有貨|售價|下單)/.test(q)) key="price";
      else if(/(?:出貨|寄送|宅配|物流|配送|取貨|面交|營業|開門)/.test(q)) key="delivery";
      else if(/(?:客服|聯絡|真人|人工|line)/.test(q)) key="help";
      else if(/(?:商家|批發|經銷|合作|通路)/.test(q)) key="business";
      else if(/(?:品牌|萬華|故事|仙加味是什麼)/.test(q)) key="brand";
      else if(/(?:成分|原料|配方|含有|含什麼)/.test(q)) key="ingredients";
      else if(/(?:保存|冷藏|冷凍|保存期限|放多久|開封)/.test(q)) key="storage";
      else if(/(?:怎麼吃|怎麼喝|怎麼用|食用|用法|使用|加熱|微波|泡法|多少量|一天|搭配|料理)/.test(q)) key="use";
      else if(/(?:規格|容量|淨重|有哪些|產品介紹)/.test(q)) key="products";
      else return fallback();
      // Only apply page context to generic prompts, never silently answer for an unknown named product.
      if(!matches.length && ["ingredients","use","storage"].includes(key)){
        if(/^(?:這款|這個|此款|商品|產品|它|請問|想問)*(?:成分是什麼|成分|原料|配方|怎麼吃|怎麼喝|怎麼用|如何食用|使用方式|一般用法|用法|怎麼保存|保存方式|開封後怎麼保存|可以加熱嗎|可以微波嗎|可以搭配料理嗎|一天吃多少)$/.test(q)) p=current;
        else p=null;
      }
      // Generic 龜鹿飲 with no specific size is not an unambiguous product request.
      if(!matches.length&&q.includes("龜鹿飲")&&["ingredients","use","storage"].includes(key)) p=undefined;
    }
    const linkFor=x=>route("查看 "+x.name,x.page);
    const faq=(id,fallbackText,target,label)=>({title:label,text:answers.get(id)||fallbackText,links:[route("查看完整說明",target),handoff]});
    switch(key){
      case "ingredients":
        if(!p)return {title:"先選擇想了解的商品",text:"請在上方選擇商品，就能查看已確認的原料資訊。",links:[route("看商品總覽","products.html")]};
        return {title:p.name+"｜成分",text:p.ingredients.length?p.ingredients.join("、")+"。成分及標示以實際產品包裝為準。":"完整配方請查看商品頁或詢問客服。",links:[linkFor(p),route("原料與飲食知識","hanfang-baike.html"),handoff]};
      case "use":
        if(q.includes("微波") && (p?.id==="guilu-drink-180"||q.includes("龜鹿飲"))) {
          return faq("warm-use","請勿直接微波產品包裝，溫熱方式請看正式使用指南。","guide.html","龜鹿飲溫熱方式");
        }
        if(!p)return {title:"先選擇商品",text:"各款商品的使用方式不同。請選擇商品後再詢問，或直接查看使用與保存指南。",links:[route("看使用指南","guide.html")]};
        return {title:p.name+"｜使用方式",text:p.own&&p.usage.length?p.usage.join("。").replace(/。。/g,"。")+"。請依實際產品標示及個人飲食習慣調整。":"請依該款實際包裝標示及商品頁一般使用方式；需要進一步確認可聯絡客服。",links:[linkFor(p),route("料理搭配","recipes.html"),handoff]};
      case "storage":
        if(!p)return {title:"先選擇商品",text:"開封及未開封保存方式依產品包裝不同，請先選擇商品。",links:[route("看使用與保存","guide.html")]};
        return {title:p.name+"｜保存",text:p.own&&p.storage.length?p.storage.join("；")+"。":"請查看本商品頁的保存說明，並依實際包裝標示保存。",links:[linkFor(p),route("看使用與保存","guide.html"),handoff]};
      case "products":
        if(p)return {title:p.name,text:"規格："+p.spec+"。完整資料見正式商品頁。",links:[linkFor(p),handoff]};
        return faq("all-products","可從商品總覽了解現有自有產品與合作商品。","products.html","看全部商品");
      case "compare":
      case "choose":
        if(p?.own&&p.id==="guilu-gao") return faq("difference-gao-drink","龜鹿膏與龜鹿飲是不同型態，可依使用習慣選擇。","choose.html","龜鹿膏與龜鹿飲");
        if(p?.own&&p.id.startsWith("guilu-drink-")) return faq("drink-30-vs-180","30cc 為玻璃罐，180cc 為鋁袋。","choose.html#choose-drink-compare","龜鹿飲包裝比較");
        return faq("first-time-choice","可依日常使用習慣與包裝型態選擇，實際資料請見商品頁。","choose.html","商品怎麼選");
      case "drinkCompare":return faq("drink-30-vs-180","30cc 為玻璃罐，180cc 為鋁袋。","choose.html#choose-drink-compare","龜鹿飲容量與包裝");
      case "gaoCompare":return faq("difference-gao-drink","龜鹿膏與龜鹿飲是不同型態。","choose.html","龜鹿膏與龜鹿飲");
      case "trial":
        // A failed/invalid data fetch never asserts an old trial offer.
        if(!answers.has("trial-30cc"))return {title:"請先查看正式試喝說明",text:"目前無法確認試喝條件，請先查看正式試喝頁的運費、申請方式及資格。",links:[route("看運費與申請試喝","trial.html"),handoff]};
        return {title:"30cc 試喝方式",text:answers.get("trial-30cc"),links:[route("看運費與申請試喝","trial.html"),handoff]};
      case "price":return {title:"價格及購買方式",text:"目前售價、活動、庫存與訂購方式以仙加味官方 LINE 即時回覆為準。",links:[...(p?[linkFor(p)]:[route("看商品總覽","products.html")]),handoff]};
      case "delivery":
        if(p?.own&&p.id.startsWith("guilu-drink-")) return faq("drink-shipping","實際製作與配送請由官方 LINE 確認。","faq.html","龜鹿飲出貨方式");
        return faq("business-hours","配送、取貨與面交請由官方 LINE 確認。","contact.html","配送與取貨");
      case "brand":return faq("brand-story","仙加味是從台北萬華起家的現代漢方生活品牌。","brand.html","認識仙加味");
      case "business":return faq("business-cooperation","商家合作請透過官方 LINE 洽詢。","contact.html#business-inquiry","商家合作");
      case "help":return {title:"人工客服",text:"開啟 LINE 後送出「找客服」，再告訴我們您想詢問的內容。官方帳號：@762jybnm。",links:[handoff]};
      default:return fallback();
    }
  }
  if(typeof module==="object"&&module.exports){module.exports={buildKnowledge,answer,publicPage,normalize,HELP,GENERAL,PRODUCT};return;}
  if(!root.document || root.document.getElementById("xjw-concierge-launcher"))return;
  const doc=root.document, script=doc.currentScript;
  if(!script?.src||!doc.body)return;
  const base=new URL("./",script.src);
  const pages=new Set(["home","products","product-detail","choose","guide","faq","brand","contact","trial","recipes","knowledge","ingredients","hanfang-baike","why-guilu","combo","video","craft","quality","brand-origin","brand-facts","sources","404","dm"]);
  if(!pages.has(String(doc.body.dataset.page||"")) && !/\/product-[a-z0-9-]+\.html$/.test(location.pathname))return;
  if(typeof root.HTMLDialogElement==="undefined" || typeof root.HTMLDialogElement.prototype.showModal!=="function")return;
  const style=doc.createElement("style");style.id="xjw-concierge-style";style.textContent=`
    #xjw-concierge-entry{position:static;background:#f7f4ed;border-bottom:1px solid #e0d5c2;padding:8px max(18px,env(safe-area-inset-left));}
    #xjw-concierge-entry .xjwc-entry-inner{max-width:1296px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box}
    #xjw-concierge-entry .xjwc-entry-copy{color:#0b1f3b;font-size:15px;line-height:1.5;font-weight:650}
    #xjw-concierge-launcher{position:static;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:9px 16px;border-radius:12px;background:#0b1f3b;color:#fffdf7;border:1px solid #b08a47;font-family:inherit;font-weight:700;font-size:16px;line-height:1.4;cursor:pointer}
    #xjw-concierge-launcher:focus-visible,#xjw-concierge :focus-visible{outline:3px solid #b08a47;outline-offset:3px}
    #xjw-concierge{position:fixed;margin:0;inset:auto max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) auto;box-sizing:border-box;width:min(440px,calc(100% - 28px));max-width:none;max-height:min(84vh,720px);padding:0;border:1px solid #b08a47;border-radius:22px;background:#f7f4ed;color:#0b1f3b;box-shadow:0 14px 50px #0b1f3b33;overflow:hidden;font-family:inherit}
    #xjw-concierge[open]{display:flex;flex-direction:column}#xjw-concierge::backdrop{background:#0b1f3b66}
    #xjw-concierge *{box-sizing:border-box}#xjw-concierge h2,#xjw-concierge h3,#xjw-concierge p{margin:0}
    #xjw-concierge .xjwc-head{flex:none;background:#0b1f3b;color:#fffdf7;padding:16px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px}
    #xjw-concierge .xjwc-head h2{color:#fffdf7;font-size:21px;line-height:1.4}#xjw-concierge .xjwc-head p{font-size:14px;color:#f7f4ed;margin-top:3px}#xjw-concierge .xjwc-close{min-width:48px;min-height:48px;font-size:23px;color:#0b1f3b;border:1px solid #b08a47;border-radius:12px;background:#fffdf7;cursor:pointer}
    #xjw-concierge .xjwc-main{overflow:auto;overscroll-behavior:contain;padding:18px;min-height:0;flex:1 1 auto;display:flex;flex-direction:column;gap:14px;-webkit-overflow-scrolling:touch}#xjw-concierge .xjwc-main>*{flex-shrink:0}
    #xjw-concierge .xjwc-intro{font-size:16px;line-height:1.65}#xjw-concierge .xjwc-context{padding:12px 14px;background:#fff;border:1px solid #d8c69f;border-radius:12px}
    #xjw-concierge .xjwc-context label{display:block;font-size:14px;font-weight:700;margin-bottom:5px}
    #xjw-concierge select,#xjw-concierge input{width:100%;min-height:48px;border:1px solid #a9afbb;border-radius:10px;background:#fff;color:#0b1f3b;font:inherit;font-size:16px;padding:9px}
    #xjw-concierge .xjwc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    #xjw-concierge .xjwc-q,#xjw-concierge .xjwc-link,#xjw-concierge .xjwc-retry{width:100%;min-height:52px;padding:10px;border:1px solid #d8c69f;border-radius:11px;background:#fffdf7;color:#0b1f3b;font-family:inherit;font-weight:700;font-size:15px;line-height:1.45;text-align:left;cursor:pointer;text-decoration:none;display:flex;align-items:center;justify-content:space-between;gap:8px}
    #xjw-concierge .xjwc-q:hover,#xjw-concierge .xjwc-link:hover{border-color:#682023;color:#682023}
    #xjw-concierge .xjwc-source-status{padding:12px;border:1px solid #d8c69f;border-radius:12px;background:#fffdf7;display:grid;gap:8px}
    #xjw-concierge .xjwc-source-status p{font-size:15px;line-height:1.55}
    #xjw-concierge .xjwc-answer{padding:15px;border:1px solid #d8c69f;border-radius:14px;background:#fff;scroll-margin-top:12px}
    #xjw-concierge .xjwc-answer h3{font-size:18px;color:#0b1f3b;margin-bottom:9px}#xjw-concierge .xjwc-answer p{font-size:16px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
    #xjw-concierge .xjwc-links{display:grid;gap:8px;margin-top:12px}#xjw-concierge .xjwc-link[href^="https://line.me/"]{background:#0b1f3b;color:#fffdf7}
    #xjw-concierge .xjwc-form{padding:14px;border:1px solid #d8c69f;border-radius:12px;background:#fffdf7;display:grid;gap:8px;min-width:0}#xjw-concierge .xjwc-inputrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
    #xjw-concierge .xjwc-send{min-height:48px;min-width:64px;background:#682023;color:#fffdf7;border:1px solid #b08a47;border-radius:10px;font-family:inherit;font-weight:700;font-size:16px;cursor:pointer}
    #xjw-concierge .xjwc-note{font-size:13px;line-height:1.55;color:#525e6e}#xjw-concierge [hidden]{display:none!important}
    /* Use the actual visible viewport rather than the intrinsic height of
       native dialogs in iOS in-app browsers. Only the content scrolls; the
       header stays reachable and the form cannot compress the quick cards. */
    @media(max-width:560px), (max-height:500px) and (max-width:1000px){
      #xjw-concierge{inset:var(--xjwc-viewport-top,0px) 0 auto 0;width:100%;height:100vh;height:100dvh;height:var(--xjwc-viewport-height,100dvh);max-height:none;min-height:0;border:0;border-radius:0;padding:0;box-shadow:none}
      #xjw-concierge .xjwc-head{padding:12px max(16px,env(safe-area-inset-right)) 12px max(16px,env(safe-area-inset-left))}
      #xjw-concierge .xjwc-head h2{font-size:20px}
      #xjw-concierge .xjwc-main{padding:14px max(16px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));gap:12px}
      #xjw-concierge .xjwc-context{padding:10px 12px}
      #xjw-concierge .xjwc-intro{line-height:1.55}
      #xjw-concierge-entry{padding:8px 16px}#xjw-concierge-launcher{min-height:48px;padding-inline:12px}#xjw-concierge-entry .xjwc-entry-copy{font-size:14px}
    }
    @media(max-width:340px){#xjw-concierge .xjwc-grid{grid-template-columns:1fr}#xjw-concierge-entry .xjwc-entry-inner{gap:8px}#xjw-concierge-entry{padding:8px 12px}}
  `;doc.head.append(style);
  const launch=doc.createElement("button");launch.type="button";launch.id="xjw-concierge-launcher";launch.textContent="✦ 智慧管家";launch.setAttribute("aria-haspopup","dialog");launch.setAttribute("aria-controls","xjw-concierge");
  const dialog=doc.createElement("dialog");dialog.id="xjw-concierge";dialog.setAttribute("aria-labelledby","xjwc-title");
  dialog.innerHTML=`<header class="xjwc-head"><div><h2 id="xjwc-title">仙加味智慧管家</h2><p>官網知識問答・隨時查詢</p></div><button class="xjwc-close" type="button" aria-label="關閉智慧管家">×</button></header>
    <div class="xjwc-main"><p class="xjwc-intro">選擇商品，再點選想了解的問題。</p>
    <div class="xjwc-context"><label for="xjwc-product">想了解哪款商品？</label><select id="xjwc-product"><option value="">全部商品與服務</option></select></div>
    <div class="xjwc-grid" role="group" aria-label="快速詢問"></div>
    <div class="xjwc-source-status" hidden><p role="status"></p><button type="button" class="xjwc-retry">重新載入資料 ›</button><a class="xjwc-link" href="products.html">查看商品總覽 ›</a></div>
    <section class="xjwc-answer" aria-live="polite" aria-atomic="true" tabindex="-1" hidden><h3></h3><p></p><div class="xjwc-links"></div></section>
    <form class="xjwc-form"><label for="xjwc-question" class="xjwc-note">也可以輸入想詢問的問題</label><div class="xjwc-inputrow"><input id="xjwc-question" type="text" maxlength="120" autocomplete="off" placeholder="例如：龜鹿膏怎麼吃？"><button class="xjwc-send" type="submit">詢問</button></div><p class="xjwc-note">依官網公開資料回答，不是醫療建議。問題不會傳送或儲存；請勿輸入個人資料、密碼或驗證碼。</p></form></div>`;
  // An entry in the page flow keeps underlying content completely unobscured.
  // The existing floating LINE button and sticky navigation remain unchanged.
  const entry=doc.createElement("div");entry.id="xjw-concierge-entry";
  const entryInner=doc.createElement("div");entryInner.className="xjwc-entry-inner";
  const entryCopy=doc.createElement("span");entryCopy.className="xjwc-entry-copy";entryCopy.textContent="購買前先了解";
  entryInner.append(entryCopy,launch);entry.append(entryInner);
  const header=doc.querySelector("#site-header"),main=doc.querySelector("main");
  if(header)header.insertAdjacentElement("afterend",entry);
  else if(main)main.before(entry);
  else doc.body.prepend(entry);
  doc.body.append(dialog);
  const close=dialog.querySelector(".xjwc-close"), select=dialog.querySelector("select"), grid=dialog.querySelector(".xjwc-grid"), result=dialog.querySelector(".xjwc-answer"), input=dialog.querySelector("input"), form=dialog.querySelector("form");
  const status=dialog.querySelector(".xjwc-source-status"),retry=status.querySelector(".xjwc-retry");
  status.querySelector("a").href=new URL("products.html",base).href;
  const sources=[
    {name:"public-product-master.json",valid:x=>buildKnowledge(x,null,null).products.length>0},
    {name:"ai-answers.json",valid:x=>buildKnowledge(null,x,null).answers.size>0},
    {name:"partner-catalog.json",valid:x=>buildKnowledge(null,null,x).products.length>0}
  ].map(x=>({...x,data:null,attempts:0,failed:false}));
  let knowledge=buildKnowledge(null,null,null), task=null, responseVersion=0, userSelected=false;
  const pageFile=location.pathname.split("/").pop();
  function renderQuick(){
    grid.replaceChildren();
    const keys=select.value?PRODUCT:GENERAL;
    for(const [key,label] of keys){
      const b=doc.createElement("button");b.type="button";b.className="xjwc-q";b.dataset.question=key;b.textContent=label;
      const arrow=doc.createElement("span");arrow.setAttribute("aria-hidden","true");arrow.textContent="›";b.append(arrow);
      b.addEventListener("click",()=>respond(key));grid.append(b);
    }
  }
  function display(a){
    result.hidden=false;result.querySelector("h3").textContent=a.title;result.querySelector("p").textContent=a.text;const links=result.querySelector(".xjwc-links");links.replaceChildren();
    for(const l of a.links){const el=doc.createElement("a");el.className="xjwc-link";el.href=new URL(l.href,base).href;el.textContent=l.label;
      if(l.href===HELP){el.target="_blank";el.rel="noopener noreferrer";}links.append(el);}
    if(dialog.open){result.focus({preventScroll:true});result.scrollIntoView({block:"nearest",behavior:"auto"});}
  }
  async function respond(key,q=""){
    const version=++responseVersion, selection=select.value;
    if(key!=="help"&&(task||sources.some(x=>x.attempts===0))){
      result.hidden=false;result.querySelector("h3").textContent="正在準備公開商品資料…";result.querySelector("p").textContent="請稍候，也可直接選擇找人工客服。";result.querySelector(".xjwc-links").replaceChildren();
      await load(false);
    }
    if(!dialog.open||version!==responseVersion)return;
    const a=answer(knowledge,key,selection||select.value,q);
    if(sources.some(x=>x.failed)&&/^先選擇/.test(a.title)){
      display({title:"部分商品資料暫時無法載入",text:"請查看商品總覽的正式資料，也可以直接找 LINE 人工客服。",links:[route("查看商品總覽","products.html"),handoff]});
    }else display(a);
  }
  async function getJson(name){
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),6000);
    try{const r=await fetch(new URL(name,base),{signal:ctl.signal,credentials:"same-origin",cache:"no-cache"});if(!r.ok)throw Error("unavailable");return await r.json();}
    catch{return null;}finally{clearTimeout(timer);}
  }
  function renderStatus(loading=false){
    const missing=sources.filter(x=>x.failed);
    status.hidden=!missing.length;
    if(!missing.length)return;
    const hasData=knowledge.products.length>0||knowledge.answers.size>0;
    status.querySelector("p").textContent=loading?"正在重新載入未取得的資料…":hasData?"部分資料暫時無法載入，已取得的資料仍可查詢。":"商品與問答資料暫時無法載入，可查看商品總覽或使用 LINE 客服。";
    retry.hidden=!missing.some(x=>x.attempts<2);
    retry.disabled=loading;
  }
  function load(allowRetry=false){
    if(task)return task;
    const pending=sources.filter(x=>x.attempts===0||(allowRetry&&x.failed&&x.attempts<2));
    if(!pending.length)return Promise.resolve();
    const retryFocused=doc.activeElement===retry;
    renderStatus(true);
    task=Promise.all(pending.map(async x=>{
      x.attempts++;
      const data=await getJson(x.name);
      let valid=false;try{valid=x.valid(data);}catch{}
      x.failed=!valid;
      if(valid)x.data=data;
    })).then(()=>{
      knowledge=buildKnowledge(...sources.map(x=>x.data));
      const selected=select.value;
      select.replaceChildren(new Option("全部商品與服務",""));
      for(const x of knowledge.products) select.add(new Option(x.name,x.id));
      const contextual=knowledge.products.find(x=>x.page===pageFile);
      select.value=knowledge.products.some(x=>x.id===selected)?selected:(!userSelected?(contextual?.id||""):"");
      renderQuick();renderStatus();
      if(dialog.open&&retryFocused&&(status.hidden||retry.hidden))select.focus({preventScroll:true});
    }).finally(()=>{task=null;});
    return task;
  }
  retry.addEventListener("click",()=>load(true));
  // Some iOS embedded browsers report a smaller visible rectangle than vh.
  // Read it only while the modal is open; the CSS fallback works otherwise.
  const viewport=root.visualViewport;
  function syncViewport(){
    if(!dialog.open||!viewport)return;
    const h=Math.floor(viewport.height),t=Math.max(0,Math.round(viewport.offsetTop));
    if(Number.isFinite(h)&&h>0)dialog.style.setProperty("--xjwc-viewport-height",h+"px");
    if(Number.isFinite(t))dialog.style.setProperty("--xjwc-viewport-top",t+"px");
  }
  launch.addEventListener("click",()=>{dialog.showModal();syncViewport();viewport?.addEventListener("resize",syncViewport);viewport?.addEventListener("scroll",syncViewport);renderQuick();load(true);close.focus();});
  close.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{viewport?.removeEventListener("resize",syncViewport);viewport?.removeEventListener("scroll",syncViewport);responseVersion++;input.value="";result.hidden=true;launch.focus();});
  select.addEventListener("change",()=>{userSelected=true;responseVersion++;result.hidden=true;renderQuick();});
  form.addEventListener("submit",e=>{e.preventDefault();const q=input.value.trim();if(!q)return;input.value="";respond("",q);});
  renderQuick();
})(typeof globalThis!=="undefined"?globalThis:this);
