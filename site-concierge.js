/* 仙加味官網智慧管家 v2 — conversational public knowledge, ephemeral session only, no inference API. */
(function (root) {
  "use strict";
  const HELP = "https://line.me/R/oaMessage/%40762jybnm/?" + encodeURIComponent("找客服");
  const LINE_AI = "https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("訂購與試喝");
  const LINE_TRIAL = "https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent("申請試喝");
  const GENERAL = Object.freeze([
    ["choose","商品怎麼選"], ["trial","申請免費試喝"], ["price","價格與購買"], ["delivery","配送與取貨"], ["brand","認識仙加味"], ["help","找人工客服"]
  ]);
  const PRODUCT = Object.freeze([
    ["ingredients","成分是什麼"], ["use","如何食用"], ["storage","怎麼保存"], ["compare","商品有什麼差別"], ["price","價格與購買"], ["help","找人工客服"]
  ]);
  const MEDIA=Object.freeze({"guilu-gao":"images/catalog-owner-final-v20261017/guilu-gao-main.webp","guilu-drink-30":"images/catalog-owner-final-v20261017/guilu-drink-30-main.webp","guilu-drink-180":"images/catalog-owner-final-v20261017/guilu-drink-180-main.webp","luerong-fen":"images/catalog-clean-studio-v20261016-v5/luerong-fen-closed-detail.webp","jinan-sisheng-siwuyin":"images/catalog-owner-final-v20261017/jinan-sisheng-siwuyin-main.webp","danshen-tea-collection":"images/catalog-owner-final-v20261017/danshen-tea-collection-main.webp","guilu-vitality":"images/catalog-owner-final-v20261017/guilu-vitality-main.webp","uboss-sizhenbao":"images/catalog-real-owner-v20261019/uboss-sizhenbao-front.png","royalherb-erzhenbao-64":"images/catalog-real-owner-v20261019/royalherb-erzhenbao-64-front.png","jianfeng-rose-fruit-tea":"images/catalog-owner-final-v20261017/danshen-tea-collection-main.webp","jianfeng-leisure-tea":"images/catalog-owner-final-v20261017/tea-leisure-main.webp","jianfeng-wudahan-tea":"images/catalog-owner-final-v20261017/tea-wudahan-main.webp","jianfeng-fiber-tea":"images/catalog-owner-final-v20261017/tea-fiber-main.webp","jianfeng-white-tea":"images/catalog-owner-final-v20261017/tea-white-main.webp","jianfeng-refresh-tea":"images/catalog-owner-final-v20261017/tea-refresh-main.webp","baumann-ginseng-loquat":"images/partner-products/20261113/baumann-ginseng-loquat-main.webp","sun-e-ginseng-citrus":"images/partner-products/20261113/sun-e-ginseng-citrus-main.webp"});
  const normalize = s => String(s || "").normalize("NFKC").toLowerCase().replace(/(\d+)\s*(?:ml|毫升|cc)(?![a-z])/g,"$1cc").replace(/[\s，。、！？?！：:／\/（）()]/g,"");
  const capacityTokens=q=>[...new Set((q.match(/\d+cc/g)||[]))];
  const capacityOccurs=(text,token)=>new RegExp("(^|[^0-9])"+token+"(?![a-z])").test(text);
  const drinkPackConflict=q=>/(?:^|[^0-9])180cc(?:是|為|的)?(?:小)?玻璃(?:罐|瓶)|(?:^|[^0-9])30cc(?:是|為|的)?鋁袋|玻璃(?:罐|瓶)(?:是|為|的)?180cc|鋁袋(?:是|為|的)?30cc/.test(q);
  const aliasMatches=(q,a)=>{const normalized=normalize(a);if(!normalized)return false;if(/^\d+cc$/.test(normalized))return capacityOccurs(q,normalized);return q.includes(normalized);};
  const route = (label, href) => ({label,href});
  const handoff = route("用 LINE 找客服", HELP);
  const sales = route("前往 LINE 智慧客服",LINE_AI), trialLine=route("前往 LINE 申請試喝",LINE_TRIAL);
  // Fixed public product commands supported by LINE OA. Never transfer the user's raw question.
  const LINE_PRODUCT_NAMES=Object.freeze({"guilu-gao":"龜鹿膏","guilu-drink-30":"龜鹿飲30cc玻璃罐","guilu-drink-180":"龜鹿飲180cc鋁袋","luerong-fen":"鹿茸粉"});
  function salesFor(p,buy=false){
    const name=p?.own&&Object.prototype.hasOwnProperty.call(LINE_PRODUCT_NAMES,p.id)?LINE_PRODUCT_NAMES[p.id]:null;
    return name?route(buy?"到 LINE 選購這款":"到 LINE 詢問這款價格","https://line.me/R/oaMessage/%40762jybnm/?"+encodeURIComponent(name+(buy?"怎麼買":"多少錢"))):sales;
  }
  const fallback = (message="官網知識庫目前無法確認這個問題，歡迎透過官方 LINE 由專人協助。") =>
    ({title:"讓專人協助您", text:message, links:[handoff,route("看常見問題","faq.html")]});
  // Local search of published titles/aliases only; no query leaves this browser.
  const SEARCH_TOPICS=Object.freeze([
    ...GENERAL,...PRODUCT.filter(x=>!GENERAL.some(y=>y[0]===x[0])),["recipe","怎麼煮・料理搭配"]
  ]);
  const SEARCH_ALIASES=Object.freeze({choose:["選","比較","推薦"],trial:["喝","試飲","試喝","免費"],price:["錢","買","價格","價錢","訂購","多少"],delivery:["寄","運費","出貨","物流"],brand:["品牌","萬華","故事"],help:["客服","人工","聯絡"],ingredients:["成分","成份","原料","配方"],use:["吃","喝","用","泡","份量","怎麼吃"],storage:["保存","冰","冷藏","開封"],compare:["比較","差異","差別"],recipe:["煮","燉","湯","料理","搭配"]});
  function searchKnowledge(knowledge,value="",scope="all"){
    const q=normalize(value).replace(/龟鹿/g,"龜鹿").replace(/成份/g,"成分").replace(/龜鹿高/g,"龜鹿膏").replace(/鹿容粉/g,"鹿茸粉");
    const capacity=capacityTokens(q);
    const matches=values=>!q||values.some(v=>{const text=normalize(v);return text.includes(q)&&capacity.every(token=>capacityOccurs(text,token));});
    const products=scope==="faq"||drinkPackConflict(q)?[]:(knowledge?.products||[]).filter(p=>matches([p.name,p.spec,...(p.aliases||[]),...(p.ingredients||[])]));
    const topics=scope==="products"?[]:SEARCH_TOPICS.filter(([id,label])=>matches([label,...(SEARCH_ALIASES[id]||[])]));
    const seen=new Set(),faq=scope==="products"?[]:(knowledge?.faqEntries||[]).filter(a=>{const key=normalize(a.question);if(seen.has(key)||!matches([a.question,...(a.aliases||[])]))return false;seen.add(key);return true;});
    return {products,topics,faq:(!q&&scope==="all")?faq.slice(0,5):faq};
  }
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
  function buildKnowledge(master, faq, partners, publicFaq=[]) {
    const list = [];
    if (master && master.authority==="user-confirmed-current" && master.brand?.name==="仙加味" && Array.isArray(master.products) && master.productCount===master.products.length) {
      for(const p of master.products){
        const page=publicPage(p.page);
        if(!page || typeof p.id!=="string" || typeof p.name!=="string" || typeof p.specification!=="string") continue;
        list.push({id:p.id,name:p.name,page,own:true,spec:p.specification,summary:typeof p.form==="string"?p.form:"",image:MEDIA[p.id]||null,ingredients:cleanArray(p.ingredients),usage:cleanArray(p.usage),storage:cleanArray(p.storage),aliases:[p.name,...(ownAliases[p.id]||[])]});
      }
    }
    if (Array.isArray(partners?.products)) {
      for(const p of partners.products){
        // No hidden, grouped variants, prescription items, seller data, nutrition or price fields.
        const page=publicPage(p.page);
        if(p.public!==true || !page || p.groupedIn || typeof p.id!=="string" || typeof p.name!=="string" || list.some(x=>x.page===page)) continue;
        if(typeof p.size!=="string" || !p.size.trim()) continue;
        list.push({id:p.id,name:p.displayName||p.name,page,own:false,spec:p.size,summary:typeof p.description==="string"&&p.description.length<=250?p.description:"",image:MEDIA[p.id]||null,ingredients:cleanArray(p.ingredients),usage:[],storage:[],aliases:[p.name,p.displayName,...(partnerAliases[p.id]||[])].filter(x=>typeof x==="string"&&x)});
      }
    }
    const answers=new Map(), faqEntries=[];
    if(faq?.brand==="仙加味" && faq.sourceOfTruth==="public-product-master.json" && Array.isArray(faq.answers)){
      for(const a of faq.answers) if(typeof a.id==="string" && typeof a.answer==="string" && a.answer.length<=1800){
        answers.set(a.id,a.answer);
        if(typeof a.question==="string")faqEntries.push({id:a.id,question:a.question,aliases:cleanArray(a.aliases),text:a.answer});
      }
    }
    const publicEntries=Array.isArray(publicFaq)?publicFaq.filter(a=>typeof a.question==="string"&&a.question.length<=100&&typeof a.text==="string"&&a.text.length<=1800):[];
    return {products:list,answers,faqEntries:[...publicEntries,...faqEntries]};
  }
  function parsePublicFaq(html,Parser){
    if(typeof html!=="string"||!Parser)return [];
    const page=new Parser().parseFromString(html,"text/html");
    if(page.body?.dataset?.page!=="faq"||!page.querySelector("#faq-results"))return [];
    return [...page.querySelectorAll("#faq-results details")].map((d,i)=>({id:"public-faq-"+i,question:d.querySelector("summary")?.textContent.trim()||"",text:[...d.querySelectorAll("p")].map(x=>x.textContent.trim()).filter(Boolean).join("\n"),aliases:(d.dataset.faqPhrases||"").split("|").filter(Boolean)})).filter(x=>x.question&&x.text);

  }
  // Safety routing only: no diagnosis, causation or assurances. Keep clause boundaries
  // so a negated symptom cannot hide a positive symptom in a following clause.
  function safetyAnswer(input){
    const raw=String(input||"").normalize("NFKC").toLowerCase().replace(/[ \t]/g,"");
    function mentioned(pattern,prevention=false){
      return [...raw.matchAll(pattern)].some(m=>{
        const prefix=raw.slice(0,m.index);
        if(/(?:不是|並非|不能|不代表)(?:完全)?(?:並沒有|沒有|並無|無|沒|未曾|未|不曾)(?:出現|發生|感到|覺得)?$/.test(prefix))return true;
        if(/(?:並沒有|沒有|並無|無|沒|未曾|未|不曾)(?:出現|發生|感到|覺得)?$/.test(prefix))return false;
        if(prevention&&/(?:避免|預防|防止|防|不要|不會|不讓|不易|防範)$/.test(prefix))return false;
        return true;
      });
    }
    if(mentioned(/胸痛|胸悶|呼吸困難|呼吸不順|喘不過氣|喉嚨腫|喉頭腫|昏倒|意識不清|大量出血/g))
      return {title:"請先尋求緊急醫療協助",text:"若您目前出現這些急迫症狀，請立即撥打119或就醫，不要等待客服回覆。",links:[]};
    if(mentioned(/頭暈|暈眩|眩暈|頭昏|心悸|皮疹|嘴唇腫|噁心|嘔吐|腹瀉|腹痛|身體不適|(?:食用|吃|喝|試喝)(?:完|了|後)(?:後)?(?:感到|覺得)?不舒服/g))
      return {title:"食用後不適請先就醫",text:"若食用後出現身體不適，請先停止食用並儘速就醫，由醫師評估原因。若出現胸悶、呼吸困難等急迫症狀，請立即撥打119。商品相關問題可由官方 LINE 人工客服協助，但請勿延誤就醫。",links:[handoff]};
    if(mentioned(/發霉|發黴|霉斑|黴斑|變質|腐敗|酸臭|異味|漏液|滲漏|膨罐|脹包|膨包|包裝破損/g,true))
      return {title:"疑似商品變質或包裝異常請先停止食用",text:"若商品有發霉、異味、包裝破損、膨脹、滲漏或疑似變質情形，請勿食用或以加熱方式繼續食用。可透過官方 LINE 由專人協助確認商品及後續處理；此處不用輸入個人資料。",links:[handoff]};
    return null;
  }
  const declinedPurchase=q=>/(?:不要|不想|不需要|不用|不必|不打算|暫不|先不)(?:再|先)?(?:下單|訂購|購買|買|結帳)/.test(q);
  const declinedTrial=q=>/(?:不要|不想|不需要|不用|不必|不打算|暫不|先不|不)(?:再|先)?(?:要|申請)?(?:試喝|試飲)/.test(q);
  // Allow an explicit trial-only request without treating the declined purchase as an order.
  const explicitTrial=q=>!declinedTrial(q)&&/(?:只想|只要|想|要|申請|如何|怎麼|可不可以|可以|能不能|能|就|也|是否)(?:要|申請)?(?:試喝|試飲)|(?:試喝|試飲)(?:嗎|如何|怎麼申請)/.test(q);
  // Only remove explicitly declined human-service phrases, never positive requests.
  const stripDeclinedHuman=q=>q.replace(/(?:我)?(?:不要|不用|不想|不需要|不需|不必|無需)(?:再|先)?(?:想要|想找|要|需要)?(?:找|聯絡|轉接|轉給|接通)?(?:真人客服|人工客服|真人|人工|客服人員|客服|專人)/g,"").replace(/^[,;、，；]+|[,;、，；]+$/g,"");
  function answer(knowledge, key, contextId, input=""){
    const products=knowledge?.products||[], answers=knowledge?.answers||new Map();
    const current = products.find(p=>p.id===contextId);
    let q=normalize(input);
    // Safety and human handoff have priority over product matches and convenient food answers.
    const safety=safetyAnswer(input);if(safety)return safety;
    if(q && /(?:治療|療效|功效|改善|痊癒|醫療|生病|疾病|慢性病|糖尿|高血壓|腎病|腎臟|肝病|癌|過敏|孕婦|懷孕|哺乳|幼兒|小孩|兒童|寵物|毛孩|狗|貓|手術|藥物|服藥|吃藥|西藥|抗凝血|副作用|禁忌|體質|症狀|疼痛|腰痠|腰酸|關節痛|膝蓋痛|血糖|血壓|關節炎|失眠)/.test(q))
      return {title:"個人適用性請先確認",text:"我可以協助查詢產品成分、規格與一般食用方式。若涉及個人健康、用藥或是否適合食用，請先諮詢醫師或藥師，商品資訊可由仙加味人工客服協助。",links:[handoff]};
    if(q && /(?:訂單|訂購了|退款|退貨|換貨|客訴|取消|物流單號|查單|(?:出貨|寄出|寄出去|寄|發貨|配送|送達|到貨)(?:了嗎|了沒|沒有|沒)|(?:還沒|尚未|未|沒有|沒)(?:出貨|寄出|發貨|送達|到貨)|未收到|(?:還沒|尚未|沒有|沒)收到|欠款|付款|匯款|轉帳|驗證碼|密碼|信用卡|地址|電話|身分證|個資)/.test(q)) return fallback("訂單、付款、售後與個別問題請由官方 LINE 專人處理；此處不用輸入個人資料。");
    // Explicit human requests and declined purchases take priority over sales keywords.
    // A status inquiry must not launch a second trial application.
    if(/(?:還沒|尚未|未|沒有|沒)(?:領到|取到|拿到|收到)(?:試喝|試飲)|(?:試喝|試飲)(?:還沒|尚未|未|沒有|沒)(?:領到|取到|拿到|收到)|(?:試喝|試飲)(?:領到了嗎|取到了嗎|拿到了嗎)/.test(q))
      return fallback("試喝領取或配送進度請由官方 LINE 專人確認；此處不用輸入個人資料。");
    const humanRequest=/(?:找|聯絡|轉接|轉給|接通|請|我要|我想要|想要|想找|需要|請問有沒有|有沒有|可以找)(?:真人|人工|客服人員|客服|專人)/;
    const humanQuery=stripDeclinedHuman(q);
    if(humanRequest.test(humanQuery)||/^(?:真人|人工|找人工客服|真人客服)$/.test(humanQuery))
      return {title:"人工客服",text:"開啟 LINE 後送出「找客服」，再告訴我們您想詢問的內容。官方帳號：@762jybnm。",links:[handoff]};
    if(q&&!humanQuery)return {title:"可以先在這裡查詢",text:"您可以直接詢問想了解的商品、使用方式或料理搭配，不需要先聯絡客服。",links:[route("看商品總覽","products.html"),route("看常見問題","faq.html")]};
    q=humanQuery;
    if(declinedPurchase(q)&&!explicitTrial(q))
      return {title:"了解，先不購買",text:"沒問題，您可以先了解商品資訊，不需要下單。若有其他問題，歡迎繼續詢問。",links:[route("看商品總覽","products.html"),handoff]};
    if(drinkPackConflict(q))return {title:"請先確認龜鹿飲包裝",text:"目前仙加味龜鹿飲為30cc玻璃罐及180cc鋁袋，請先選擇您想了解的正確包裝。",links:[route("查看商品總覽","products.html")]};
    let p=current;
    if(q){
      const matches=products.filter(x=>x.aliases.some(a=>aliasMatches(q,a))).sort((a,b)=>Math.max(...b.aliases.map(x=>normalize(x).length))-Math.max(...a.aliases.map(x=>normalize(x).length)));
      if(matches.length===1)p=matches[0];
      if(matches.length>1 || /(?:差別|差異|差在哪|比較|怎麼選|哪個|哪種|不同)/.test(q)) {
        if(q.includes("30cc")&&q.includes("180cc")) key="drinkCompare";
        else if(q.includes("龜鹿膏")&&q.includes("龜鹿飲")) key="gaoCompare";
        else if(q.includes("龜鹿飲")&&!q.includes("龜鹿膏")) key="drinkCompare";
        else if(/(?:差別|差異|差在哪|比較|怎麼選|哪個|哪種|不同)/.test(q)) key="compare";
        else return fallback("您提到不同商品，可以先查看商品比較，再選擇一款詢問詳細資訊。");
      }
      else if(/(?:試喝|試飲)/.test(q)) key="trial";
      else if(/(?:價格|價錢|多少錢|優惠|折扣|怎麼買|我要買|想買|購買|結帳|訂購|庫存|有貨|售價|下單)/.test(q)) key="price";
      else if(/(?:出貨|寄送|宅配|物流|配送|取貨|面交|營業|開門)/.test(q)) key="delivery";
      else if(/(?:客服|聯絡|真人|人工|line)/.test(q)) key="help";
      else if(/(?:商家|批發|經銷|合作|通路)/.test(q)) key="business";
      else if(/(?:品牌|萬華|故事|仙加味是什麼)/.test(q)) key="brand";
      else if(/(?:成分|原料|配方|含有|含什麼)/.test(q)) key="ingredients";
      else if(/(?:保存|冷藏|冷凍|保存期限|放多久|開封)/.test(q)) key="storage";
      else if(/(?:怎麼吃|怎麼喝|怎麼用|如何吃|如何喝|如何用|食用|用法|使用|加熱|微波|泡法|多少量|一天|搭配|料理)/.test(q)) key="use";
      else if(/(?:規格|容量|淨重|有哪些|產品介紹|介紹一下|是什麼)/.test(q)) key="products";
      else if(matches.length===1&&matches[0].aliases.some(a=>normalize(a)===q)) key="products";
      else return fallback();
      // Only apply page context to generic prompts, never silently answer for an unknown named product.
      if(!matches.length && ["ingredients","use","storage"].includes(key)){
        if(/^(?:這款|這個|此款|商品|產品|它|請問一下|請問|我想知道|想知道|想問|那|呢|所以)*(?:成分是什麼|成分|原料|配方|含什麼|怎麼吃|怎麼喝|怎麼用|如何吃|如何喝|如何用|如何食用|食用方式|使用方式|一般用法|用法|怎麼保存|保存方式|開封後怎麼保存|可以加熱嗎|可以微波嗎|可以搭配料理嗎|一天吃多少)(?:呢|嗎|呀|啊)?$/.test(q)) p=current;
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
        return {title:p.name+"｜使用方式",text:p.own&&p.usage.length?p.usage.map(x=>"• "+x.replace(/。$/,"")).join("\n")+"。\n請依實際產品標示及個人飲食習慣調整。":"請依該款實際包裝標示及商品頁一般使用方式；需要進一步確認可聯絡客服。",links:[linkFor(p),route("料理搭配","recipes.html"),handoff]};
      case "storage":
        if(!p)return {title:"先選擇商品",text:"開封及未開封保存方式依產品包裝不同，請先選擇商品。",links:[route("看使用與保存","guide.html")]};
        return {title:p.name+"｜保存",text:p.own&&p.storage.length?p.storage.join("；")+"。":"請查看本商品頁的保存說明，並依實際包裝標示保存。",links:[linkFor(p),route("看使用與保存","guide.html"),handoff]};
      case "products":
        if(p)return {title:p.name,text:"規格："+p.spec+"。"+(p.summary?p.summary.replace(/。$/,"")+"。":"")+"完整資料見正式商品頁。",links:[linkFor(p),handoff]};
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
        if(!answers.has("trial-30cc"))return {title:"請先查看正式試喝說明",text:"目前無法確認試喝條件，請先查看正式試喝頁的運費、申請方式及資格。",links:[route("看運費與申請試喝","trial.html"),trialLine,handoff]};
        return {title:"30cc 試喝方式",text:answers.get("trial-30cc"),links:[route("看運費與申請試喝","trial.html"),trialLine,handoff]};
      case "price":return {title:"價格及購買方式",text:(p?.own?"您正在詢問「"+p.name+"」。":"")+"目前售價、活動、庫存與訂購方式以仙加味官方 LINE 即時回覆為準。您可前往 LINE 智慧客服選購或查詢；開啟後仍需自行送出訊息。",links:[salesFor(p),...(p?[linkFor(p)]:[route("看商品總覽","products.html")]),handoff]};
      case "delivery":
        if(p?.own&&p.id.startsWith("guilu-drink-")) return faq("drink-shipping","實際製作與配送請由官方 LINE 確認。","faq.html","龜鹿飲出貨方式");
        return faq("business-hours","配送、取貨與面交請由官方 LINE 確認。","contact.html","配送與取貨");
      case "brand":return faq("brand-story","仙加味是從台北萬華起家的現代漢方生活品牌。","brand.html","認識仙加味");
      case "business":return faq("business-cooperation","商家合作請透過官方 LINE 洽詢。","contact.html#business-inquiry","商家合作");
      case "help":return {title:"人工客服",text:"開啟 LINE 後送出「找客服」，再告訴我們您想詢問的內容。官方帳號：@762jybnm。",links:[handoff]};
      default:return fallback();
    }
  }
  // Narrow, explicitly supported spelling variants; never fuzzy-match unknown medicines.
  const RECOMMEND=Object.freeze([["recommend-portable","方便攜帶、少量即飲","guilu-drink-30"],["recommend-home","居家飲用、完整份量","guilu-drink-180"],["recommend-cook","想沖泡或搭配料理","guilu-gao"],["recommend-powder","偏好粉末調飲","luerong-fen"]]);
  function conversationalAnswer(knowledge, contextId, key="", input=""){
    const products=knowledge?.products||[]; let q=normalize(input).replace(/龟鹿/g,"龜鹿").replace(/成份/g,"成分").replace(/幾多錢/g,"多少錢").replace(/如何食用/g,"怎麼吃").replace(/龜鹿高/g,"龜鹿膏").replace(/鹿容粉/g,"鹿茸粉").replace(/怎麼呷/g,"怎麼吃").replace(/怎吃/g,"怎麼吃").replace(/怎喝/g,"怎麼喝").replace(/怎麼食用/g,"怎麼吃").replace(/怎麼使用/g,"怎麼用").replace(/什麼成分/g,"成分").replace(/如何保存/g,"怎麼保存").replace(/多少前/g,"多少錢").replace(/多少塊錢/g,"多少錢").replace(/價位/g,"價格");
    const keywords={"吃":"怎麼吃","吃法":"怎麼吃","食用":"怎麼吃","食用方法":"怎麼吃","喝":"怎麼喝","喝法":"怎麼喝","使用":"怎麼用","用":"怎麼用","用法":"怎麼用","用量":"一天吃多少","煮":"怎麼煮","燉":"怎麼煮","料理":"怎麼煮","搭配":"怎麼煮","保存":"怎麼保存","冷藏":"怎麼保存","價":"多少錢","錢":"多少錢","買":"我要買","訂":"訂購","運費":"運費多少","寄":"配送","試飲":"試喝","配方":"成分"};
    q=keywords[q]||q;
    const current=products.find(p=>p.id===contextId);
    const matches=q?products.filter(p=>p.aliases.some(a=>aliasMatches(q,a))):[];
    const plain=safetyAnswer(input)||answer(knowledge,key,contextId,q);
    const safeguard=/^(?:請先尋求緊急醫療協助|個人適用性請先確認|食用後不適請先就醫|疑似商品變質或包裝異常請先停止食用|人工客服|了解，先不購買)$/.test(plain.title)||/此處不用輸入個人資料/.test(plain.text);
    if(safeguard)return {...plain,contextId:current?.id||"",cards:[],choices:[]};
    q=stripDeclinedHuman(q);
    if(plain.title==="可以先在這裡查詢")return {...plain,contextId:current?.id||"",cards:[],choices:[],clarify:[["choose","商品怎麼選"],["ingredients","商品成分"],["use","怎麼吃・怎麼用"],["recipe","怎麼煮・料理搭配"],["price","購買與價格"],["delivery","配送與取貨"]]};
    if(drinkPackConflict(q))return {...plain,contextId:"",cards:[],choices:products.filter(p=>p.id.startsWith("guilu-drink-")).map(p=>p.id)};
    // Explicit package-size inquiries must not inherit the previous product or skip
    // a required selection. Ordinary amount/recipe questions remain unchanged.
    const sizeQuestion=q.match(/^(?:請問一下|請問|你好|您好|我想知道|想知道|想問|我想買|想買|我想購買|想購買|我要買|購買|買)*(龜鹿飲)?(\d+cc)(?:小玻璃罐|玻璃罐|鋁袋)?(?:怎麼買|如何購買|想購買|我要買|想買|購買|訂購|下單|價格|價錢|售價|多少錢|怎麼喝|怎麼吃|怎麼用|怎麼保存|保存|成分|規格|容量|介紹)?(?:呢|嗎|呀|啊)?$/);
    if(sizeQuestion){
      const [,namedDrink,capacity]=sizeQuestion;
      const candidates=searchKnowledge(knowledge,capacity,"products").products.filter(p=>!namedDrink||p.id.startsWith("guilu-drink-"));
      if(!candidates.length)return {title:"目前已載入商品沒有相符的容量",text:namedDrink?"仙加味龜鹿飲目前公開的是30cc玻璃罐與180cc鋁袋，請選擇正確規格。":"請核對商品名稱或容量；您可搜尋其他正式商品。",links:[route("查看商品總覽","products.html")],contextId:"",cards:[],choices:namedDrink?products.filter(p=>p.id.startsWith("guilu-drink-")).map(p=>p.id):[]};
      if(candidates.length>1)return {title:"請選擇您想了解的商品",text:"此容量有不同正式品項，請先選擇其中一款，我再接著介紹或協助確認選購方式。",links:[route("查看商品總覽","products.html")],contextId:"",cards:[],choices:candidates.map(p=>p.id)};
    }
    const preferences=!matches.length&&!/(?:不要|不想|不喜歡|不方便|不需要)/.test(q)?RECOMMEND.filter(([id])=>id==="recommend-portable"&&/方便攜帶|外出攜帶|小份量|少量即飲|隨身攜帶/.test(q)||id==="recommend-home"&&/居家飲用|完整份量|大份量|在家喝/.test(q)||id==="recommend-cook"&&/想入料理|想煮湯|想搭配料理|想沖泡/.test(q)||id==="recommend-powder"&&/粉末調飲|偏好粉末|想喝粉末/.test(q)):[];
    const recommendIntent=RECOMMEND.find(([id,label])=>id===key||q===normalize(label))||(preferences.length===1?preferences[0]:null);
    const declinesTrial=declinedTrial(q);
    const wantsTrial=!declinesTrial&&(key==="trial"||/(?:試喝|試飲)/.test(q));
    const wantsBuy=!declinedPurchase(q)&&/(?:怎麼買|我要買|想買|購買|開始下單|下單|訂購|結帳)/.test(q);
    const wantsPrice=wantsBuy||/(?:價格|價錢|多少錢|優惠|折扣|售價|庫存|有貨)/.test(q);
    const recommended=products.find(x=>x.id===recommendIntent?.[2]&&x.own);
    if(wantsTrial){
      const a=answer(knowledge,"trial","");
      const selected=matches.length===1?matches[0]:(!matches.length?recommended||current:null);
      const extra=selected?.id==="guilu-drink-180"?"您詢問的是180cc鋁袋；現行試喝並非180cc鋁袋，而是30cc玻璃罐。\n":recommended?("依您描述的使用習慣，可以先認識"+recommended.name+"。試喝則是另一個選項。\n"):"";
      return {...a,text:(a.title==="30cc 試喝方式"?extra:"")+a.text,links:[...a.links,...(wantsBuy&&selected?[salesFor(selected,true)]:[])],contextId:selected?.id||"",cards:recommended&&!declinedPurchase(q)?[recommended.id]:[],choices:[]};
    }
    if(key==="purchase-shipping"||/(?:一般|購買|訂購|商品)運費/.test(q)){
      return {title:"一般商品配送運費",text:"一般商品運費依訂購商品與配送方式確認，請到官方 LINE 智慧客服詢問，不能直接套用試喝運費。",links:[sales,handoff],contextId:current?.id||"",cards:[],choices:[]};
    }
    if(/運費|郵資/.test(q)){
      return {title:"您想查一般購買還是試喝的運費？",text:"兩種配送條件不同，請選擇您想了解的類型。",links:[],contextId:matches.length===1?matches[0].id:current?.id||"",cards:[],choices:[],clarify:[["purchase-shipping","一般商品運費"],["trial","試喝運費"]]};
    }
    if(recommendIntent){const p=recommended;if(p)return {title:"依您的使用習慣，可以先了解這款",text:p.name+"，"+p.spec+"。"+(p.summary?p.summary.replace(/。$/,"")+"。":"")+"請依個人飲食習慣及包裝標示選擇。"+(wantsPrice?" 售價與訂購請前往官方 LINE，開啟後由您自行送出訊息。":""),links:[...(wantsPrice?[salesFor(p,wantsBuy)]:[]),route("查看商品",p.page),handoff],contextId:p.id,cards:[p.id],choices:[]};return {...fallback("目前商品資訊尚未確認，您可先找人工客服協助。"),contextId:"",cards:[],choices:[]};}
    if((preferences.length>1||key==="recommend"||/^(?:幫我推薦|推薦|推薦商品|有什麼推薦|不知道怎麼選|我該怎麼選|哪款適合我|想送禮|有什麼適合我|推薦一下)$/.test(q))||((key==="choose"||/^(?:商品怎麼選|產品怎麼選|怎麼選)$/.test(q))&&!current&&!matches.length))return {title:"我陪您一起選",text:"您平常比較想怎麼使用？選一個生活情境，我再陪您認識相關商品。",links:[route("看商品總覽","products.html"),handoff],contextId:"",cards:[],choices:[],clarify:RECOMMEND.map(([id,label])=>[id,label])};
    if(/^(?:你好|您好|嗨|哈囉|hello|hi|謝謝|感謝|多謝|好的|知道了|ok|了解)$/.test(q))
      return {title:"仙加味小老闆",text:/^(?:謝謝|感謝|多謝|好的|知道了|ok|了解)$/.test(q)?"不客氣！還想了解哪款商品，都可以繼續問我。":"您好！您可以直接輸入想了解的商品或問題。",links:[],contextId:current?.id||"",cards:[],choices:[]};
    if(/^(?:這個|這款|那個|那款|它)?(?:多少|幾多)$/.test(q))return {title:"您是想問價格還是食用份量？",text:"選一下，我就知道您想了解哪一項。",links:[],contextId:current?.id||"",cards:[],choices:[],clarify:[["price","查價格"],["use","食用方式與份量"]]};
    const exactFaq=(knowledge?.faqEntries||[]).find(a=>key==="faq:"+a.id||(q&&[a.question,...(a.aliases||[])].some(v=>normalize(v)===q)));
    // When a known product is explicitly selected, preserve storage details alongside the requested transaction action.
    if(matches.length===1&&wantsPrice&&/(?:保存|冷藏|冷凍|開封|放多久)/.test(q)){
      const p=matches[0], a=answer(knowledge,"storage",p.id);
      return {...a,text:a.text+"\n價格與訂購請前往官方 LINE，開啟後由您自行送出訊息。",links:[salesFor(p,wantsBuy),...a.links],contextId:p.id,cards:[],choices:[]};
    }
    // Transaction requests must open the verified LINE navigation command, not send an order.
    if(wantsPrice||/價格及購買方式/.test(plain.title)||/^(?:我要買|想買|開始下單|訂購|結帳|購買)$/.test(q)){
      // A size-less drink query must not inherit a completely different selected product.
      if(!matches.length&&q.includes("龜鹿飲"))return {title:"您想了解哪款龜鹿飲？",text:"30cc 為玻璃罐，180cc 為鋁袋。請先選擇規格，再詢問價格或選購。",links:[route("查看商品總覽","products.html")],contextId:"",cards:[],choices:products.filter(p=>p.id.startsWith("guilu-drink-")).map(p=>p.id)};
      const isFollowup=!q||/^(?:這個|這款|那個|那款|它|那)?(?:的)?(?:價格|價錢|多少錢|優惠|折扣|怎麼買|我要買|想買|購買|結帳|訂購|庫存|有貨|售價|下單|開始下單|有沒有庫存)(?:呢|嗎)?$/.test(q);
      const selected=matches.length===1?matches[0]:(!matches.length&&isFollowup?current:null);
      const a=answer(knowledge,"price",selected?.id||"");
      if(selected?.own&&/(?:怎麼買|我要買|想買|購買|開始下單|下單|訂購|結帳)/.test(q))a.links[0]=salesFor(selected,true);
      return {...a,contextId:selected?.id||"",cards:[],choices:[]};
    }

    if(declinesTrial&&/試喝/.test(plain.title))return {title:"了解，不需要試喝",text:"您也可以查看商品、選購或詢問其他問題。",links:[sales,route("看商品總覽","products.html")],contextId:matches.length===1?matches[0].id:current?.id||"",cards:[],choices:[]};
    const recipeAsked=key==="recipe"||/(?:怎麼煮|如何煮|一起煮|怎麼燉|怎麼加進湯|煮湯|燉湯|料理搭配)/.test(q);
    if(recipeAsked){
      const p=matches.length===1?matches[0]:current;
      const entries=knowledge?.faqEntries||[];
      const known=entries.find(x=>(p?.id==="guilu-gao"&&x.question.includes("龜鹿膏可以跟湯一起煮"))||(p&&["uboss-sizhenbao","royalherb-erzhenbao-64"].includes(p.id)&&x.question.includes("膏湯塊怎麼加進湯")));
      return {title:p?p.name+"｜料理搭配":"家常料理搭配",text:known?.text||"可先閱讀官方家常料理與使用指南。不同商品的使用方式各有不同，請依實際包裝標示；也可以選擇商品後再問我。",links:[route("看日常料理","recipes.html"),route("看食用方式","guide.html"),...(p?[route("查看商品",p.page)]:[])],contextId:p?.id||"",cards:[],choices:p?[]:products.slice(0,4).map(p=>p.id)};
    }
    if(exactFaq){
      // Existing authoritative trial and price actions always retain meaningful direct buttons.
      const related=/(?:購買|購買方式|訂購|價格|售價|庫存|結帳|配送|出貨|試喝|優惠|合作)/.test(exactFaq.question);
      const links=[route("看完整常見問題","faq.html")];
      if(/試喝/.test(exactFaq.question))links.push(route("看運費與申請試喝","trial.html"),trialLine);
      else if(related)links.push(sales,handoff);
      else links.push(route("商品怎麼選","choose.html"));
      return {title:exactFaq.question,text:exactFaq.text,links,contextId:matches.length===1?matches[0].id:current?.id||"",cards:[],choices:[]};
    }
    const isList=key==="products"&&!contextId||/^(?:還有(?:哪(?:些|款|種)|什麼|其他)(?:產品|商品|的)?|其他(?:商品|產品)|全部(?:商品|產品)|有什麼(?:商品|產品)|有哪些(?:商品|產品)?|商品有哪些|產品有哪些|想看(?:全部|其他)(?:商品|產品)?)$/.test(q);
    if(isList)return {title:"仙加味商品總覽",text:"可先看看以下商品，也能從商品選單查看所有公開品項。請點選想了解的商品，我會接著介紹。",links:[route("看全部商品","products.html"),handoff],contextId:"",cards:products.slice(0,4).map(p=>p.id),choices:products.slice(4).map(p=>p.id)};
    const explicitGeneric=q.includes("龜鹿飲")&&!q.includes("龜鹿膏")&&!matches.length&&!/(?:價格|價錢|多少錢|優惠|試喝|試飲|怎麼買|購買|客服|差別|差異|比較|配送|出貨)/.test(q);
    if(explicitGeneric){const choices=products.filter(p=>p.id.startsWith("guilu-drink-")).map(p=>p.id);return {title:"您想了解哪款龜鹿飲？",text:"30cc 是小玻璃罐，另有販售 180cc 鋁袋。請選擇規格，就能接著詢問。",links:[route("查看商品總覽","products.html")],contextId:"",cards:[],choices};}
    // A name by itself, or an ordinary request for an introduction, selects its exact product.
    const matched=matches.length===1?matches[0]:null;
    const isIntro=matched&&(/(?:介紹|認識|是什麼|規格|容量|淨重)/.test(q)||matched.aliases.some(a=>normalize(a)===q));
    let a=isIntro&&plain.title==="讓專人協助您"?answer(knowledge,"products",matched.id):plain;
    let next=matched?matched.id:current?.id||"";
    if(matches.length>1||/^先選擇/.test(a.title))next="";
    if(a.title==="讓專人協助您"){
      return {title:"我先確認您想了解哪一方面",text:"我還不能確認這個問題的意思。您可點選下面的方向，或補充商品名稱及想了解的內容。若仍不確定，可找官方 LINE 人工客服。",links:[handoff,route("看全部常見問題","faq.html")],contextId:matched?.id||"",cards:[],choices:[],clarify:[["choose","商品怎麼選"],["ingredients","商品成分"],["use","怎麼吃・怎麼用"],["recipe","怎麼煮・料理搭配"],["price","購買與價格"],["delivery","配送與取貨"]]};
    }
    const available=products.find(p=>p.id===next);
    const showCard=available&&(isIntro||key==="products");
    return {...a,contextId:next,cards:showCard?[available.id]:[],choices:/^先選擇/.test(a.title)?products.slice(0,4).map(p=>p.id):[]};
  }
  if(typeof module==="object"&&module.exports){module.exports={buildKnowledge,answer,conversationalAnswer,publicPage,normalize,HELP,LINE_AI,LINE_TRIAL,GENERAL,PRODUCT,salesFor,searchKnowledge};return;}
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
    #xjw-concierge-launcher .xjwc-entry-avatar{width:34px;height:34px;flex:none;border-radius:50%;border:1px solid #d8c69f;background:#e7d6ae url("images/brand/hd-v20260812/faq.png") 90% 30%/400% auto no-repeat}
    #xjw-concierge-launcher:focus-visible,#xjw-concierge :focus-visible{outline:3px solid #b08a47;outline-offset:3px}
    #xjw-concierge{position:fixed;margin:0;inset:auto max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) auto;box-sizing:border-box;width:min(440px,calc(100% - 28px));max-width:none;height:min(84vh,720px);max-height:min(84vh,720px);padding:0;border:1px solid #b08a47;border-radius:22px;background:#f7f4ed;color:#0b1f3b;box-shadow:0 14px 50px #0b1f3b33;overflow:hidden;font-family:inherit}
    #xjw-concierge[open]{display:flex;flex-direction:column}#xjw-concierge::backdrop{background:#0b1f3b66}
    #xjw-concierge *{box-sizing:border-box}#xjw-concierge h2,#xjw-concierge h3,#xjw-concierge p{margin:0}
    #xjw-concierge .xjwc-head{flex:none;background:#0b1f3b;color:#fffdf7;padding:16px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px}
    #xjw-concierge .xjwc-head h2{color:#fffdf7;font-size:21px;line-height:1.4}#xjw-concierge .xjwc-head p{font-size:14px;color:#f7f4ed;margin-top:3px}#xjw-concierge .xjwc-close{min-width:48px;min-height:48px;font-size:23px;color:#0b1f3b;border:1px solid #b08a47;border-radius:12px;background:#fffdf7;cursor:pointer}
    #xjw-concierge .xjwc-content-wrap{position:relative;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}
    #xjw-concierge .xjwc-overlay{position:absolute;inset:0;z-index:2;background:#f7f4ed;display:flex;flex-direction:column;overflow:hidden}
    #xjw-concierge .xjwc-overlay-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;flex:none;border-bottom:1px solid #d8c69f;background:#fffdf7}
    #xjw-concierge .xjwc-overlay-head h3{font-size:16px;line-height:1.4}
    #xjw-concierge .xjwc-overlay-head button{min-height:44px;padding:8px 12px;border:1px solid #d8c69f;border-radius:9px;background:#fff;color:#0b1f3b;font:inherit;font-weight:700;cursor:pointer}
    #xjw-concierge .xjwc-overlay-scroll{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px 16px;-webkit-overflow-scrolling:touch}
    #xjw-concierge .xjwc-reader-content{display:grid;gap:10px}
    #xjw-concierge .xjwc-search-open{margin-top:8px}
    #xjw-concierge .xjwc-search-panel{display:grid;gap:10px}
    #xjw-concierge .xjwc-search-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px}
    #xjw-concierge .xjwc-search-row button,#xjw-concierge .xjwc-search-tabs button{min-height:44px;padding:8px;border:1px solid #d8c69f;border-radius:10px;background:#fffdf7;color:#0b1f3b;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
    #xjw-concierge .xjwc-search-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    #xjw-concierge .xjwc-search-tabs button[aria-pressed="true"]{background:#0b1f3b;color:#fffdf7}
    #xjw-concierge .xjwc-search-results{display:grid;gap:8px}
    #xjw-concierge .xjwc-search-results h4{font-size:15px;color:#525e6e;margin:5px 0 0}
    #xjw-concierge .xjwc-search-results p{font-size:15px;color:#525e6e;line-height:1.5}
    #xjw-concierge .xjwc-reader-content details{border:1px solid #d8c69f;border-radius:12px;background:#fffdf7}
    #xjw-concierge .xjwc-reader-content details summary{min-height:48px;padding:12px;font-size:16px;font-weight:700;cursor:pointer}
    #xjw-concierge .xjwc-reader-content details p{margin:0;padding:0 12px 12px;font-size:16px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
    #xjw-concierge .xjwc-reader-note{font-size:14px;color:#525e6e;line-height:1.5}
    #xjw-concierge .xjwc-main{overflow:auto;overscroll-behavior:contain;padding:18px;min-height:0;flex:1 1 auto;display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch}#xjw-concierge .xjwc-main>*{flex-shrink:0}
    #xjw-concierge .xjwc-intro{font-size:16px;line-height:1.65}
    #xjw-concierge .xjwc-welcome{display:grid;gap:11px;min-width:0}
    #xjw-concierge .xjwc-welcome-bubble{background:#fff;border:1px solid #e0d5c2;border-radius:5px 17px 17px 17px;padding:14px 16px;width:94%}
    #xjw-concierge .xjwc-welcome-bubble strong{display:block;color:#682023;font-size:14px;margin-bottom:6px}
    #xjw-concierge .xjwc-starters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:94%;gap:8px}
    #xjw-concierge .xjwc-starters button{width:100%;min-height:44px;border-radius:22px;padding:9px 15px;justify-content:center;background:#fffdf7}
    #xjw-concierge .xjwc-starters button:last-child{border-color:#b08a47}
    #xjw-concierge .xjwc-next{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
    #xjw-concierge .xjwc-next .xjwc-q{width:auto;min-height:44px;border-radius:20px;justify-content:center;padding:8px 12px}
    #xjw-concierge .xjwc-links .xjwc-secondary{min-height:44px;border-color:transparent;background:transparent;color:#0b1f3b;font-size:14px;font-weight:650;padding:7px 3px;text-decoration:underline;text-underline-offset:3px}
    #xjw-concierge .xjwc-controls .xjwc-search-direct{flex:1}
    #xjw-concierge .xjwc-current{font-size:12px;line-height:1.35;color:#525e6e}
    #xjw-concierge .xjwc-current:not(:empty)::before{content:"目前商品："}
    #xjw-concierge .xjwc-welcome .xjwc-starters[hidden]{display:none!important}
    #xjw-concierge .xjwc-context{padding:12px 14px;background:#fff;border:1px solid #d8c69f;border-radius:12px}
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
    #xjw-concierge .xjwc-form{flex:none;padding:9px max(12px,env(safe-area-inset-right)) max(9px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));border-top:1px solid #d8c69f;background:#fffdf7;display:grid;gap:6px;min-width:0}
    #xjw-concierge .xjwc-avatar{width:44px;height:44px;flex:none;border-radius:50%;border:1px solid #b08a47;background:#e7d6ae url("images/brand/hd-v20260812/faq.png") 90% 30%/400% auto no-repeat}
    #xjw-concierge .xjwc-head-title{display:flex;align-items:center;gap:10px;min-width:0}
    #xjw-concierge .xjwc-chat{display:flex;flex-direction:column;gap:14px;min-width:0}
    #xjw-concierge .xjwc-user{align-self:flex-end;max-width:87%;background:#0b1f3b;color:#fffdf7;border-radius:16px 16px 4px 16px;padding:11px 14px;font-size:16px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}
    #xjw-concierge .xjwc-answer{align-self:flex-start;width:94%;border-radius:4px 16px 16px 16px}
    #xjw-concierge .xjwc-answer h3{font-size:16px}
    #xjw-concierge .xjwc-answer p{font-size:16px;line-height:1.65}
    #xjw-concierge .xjwc-controls{display:flex;align-items:center;gap:8px;justify-content:space-between;min-width:0}
    #xjw-concierge .xjwc-controls button{min-height:44px;padding:7px 10px;border:1px solid #d8c69f;border-radius:9px;background:#fffdf7;color:#0b1f3b;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
    #xjw-concierge .xjwc-current{font-size:13px;color:#525e6e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    #xjw-concierge .xjwc-productcard{margin-top:12px;border:1px solid #d8c69f;border-radius:12px;overflow:hidden;background:#fffdf7;padding:10px;display:grid;grid-template-columns:76px minmax(0,1fr);gap:10px;align-items:center}
    #xjw-concierge .xjwc-productcard img{width:76px;height:84px;object-fit:contain;background:#fffdf7;border-radius:8px}
    #xjw-concierge .xjwc-productcard h4{margin:0;font-size:16px;line-height:1.4;color:#0b1f3b}
    #xjw-concierge .xjwc-productcard p{font-size:14px;line-height:1.5;margin-top:4px;color:#525e6e}
    #xjw-concierge .xjwc-productcard .xjwc-card-actions{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
    #xjw-concierge .xjwc-card-actions .xjwc-q,#xjw-concierge .xjwc-card-actions .xjwc-link{font-size:14px;min-height:44px;padding:8px}
    #xjw-concierge .xjwc-all-faq{margin-top:8px;border:1px solid #d8c69f;border-radius:11px;background:#fffdf7;overflow:hidden}
    #xjw-concierge .xjwc-all-faq summary{min-height:48px;padding:12px;font-size:15px;font-weight:700;cursor:pointer}
    #xjw-concierge .xjwc-faq-list{padding:8px;display:grid;gap:6px}
    #xjw-concierge .xjwc-recipe{margin-top:8px}
    #xjw-concierge .xjwc-typing{background:#fff;border-radius:14px;padding:12px 16px;align-self:flex-start;font-size:15px;color:#525e6e;border:1px solid #d8c69f}
    #xjw-concierge .xjwc-choice{margin-top:8px;display:grid;gap:8px}
    #xjw-concierge .xjwc-form .xjwc-note{font-size:12px}
    @media(max-height:350px){#xjw-concierge .xjwc-head{padding-block:6px}#xjw-concierge .xjwc-head p,#xjw-concierge .xjwc-form .xjwc-note,#xjw-concierge .xjwc-controls .xjwc-current{display:none}#xjw-concierge .xjwc-form{padding-block:4px;gap:3px}#xjw-concierge .xjwc-controls button{min-height:44px}}
    #xjw-concierge .xjwc-inputrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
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
  const launch=doc.createElement("button");launch.type="button";launch.id="xjw-concierge-launcher";const entryAvatar=doc.createElement("span");entryAvatar.className="xjwc-entry-avatar";entryAvatar.setAttribute("aria-hidden","true");launch.append(entryAvatar,doc.createTextNode("智慧管家"));launch.setAttribute("aria-haspopup","dialog");launch.setAttribute("aria-controls","xjw-concierge");
  const dialog=doc.createElement("dialog");dialog.id="xjw-concierge";dialog.setAttribute("aria-labelledby","xjwc-title");
  dialog.innerHTML=`<header class="xjwc-head"><div class="xjwc-head-title"><span class="xjwc-avatar" aria-hidden="true"></span><div><h2 id="xjwc-title">仙加味智慧管家</h2><p>小老闆陪您認識商品與日常食用</p></div></div><button class="xjwc-close" type="button" aria-label="關閉智慧管家">×</button></header>
    <div class="xjwc-content-wrap"><div class="xjwc-main"><div class="xjwc-welcome"><div class="xjwc-welcome-bubble"><strong>小老闆</strong><p class="xjwc-intro">您好！想了解哪款商品、怎麼吃或怎麼搭配？直接問我就好，我陪您一起選。</p></div><div class="xjwc-starters" role="group" aria-label="開始對話"></div></div>
    <div class="xjwc-menu-home" hidden><div class="xjwc-menu" hidden><div class="xjwc-context"><label for="xjwc-product">目前商品</label><select id="xjwc-product"><option value="">全部商品與服務</option></select><button type="button" class="xjwc-q xjwc-search-open">搜尋商品・快速選擇 ›</button></div><div class="xjwc-grid" role="group" aria-label="快速詢問"></div><button class="xjwc-q xjwc-recipe" type="button">怎麼煮・料理搭配 ›</button><button class="xjwc-q xjwc-all-faq" type="button">搜尋全部常見問答 ›</button></div></div>
    <div class="xjwc-source-status" hidden><p role="status"></p><button type="button" class="xjwc-retry">重新載入資料 ›</button><a class="xjwc-link" href="products.html">查看商品總覽 ›</a></div>
    <div class="xjwc-chat" role="log" aria-live="polite" aria-label="對話紀錄" aria-relevant="additions text"></div><div class="xjwc-typing" role="status" hidden>正在整理答案…</div></div>
    <section class="xjwc-overlay xjwc-quick-overlay" aria-label="快捷問題" hidden><div class="xjwc-overlay-head"><h3>快捷問題</h3><button type="button" class="xjwc-quick-back">返回對話</button></div><div class="xjwc-overlay-scroll xjwc-quick-slot"><div class="xjwc-search-panel" hidden><label for="xjwc-search-query">搜尋商品、成分、常見問題</label><div class="xjwc-search-row"><input id="xjwc-search-query" type="search" autocomplete="off" maxlength="60" placeholder="例如：龜鹿、怎麼吃、枸杞"><button type="button" class="xjwc-search-clear">清除</button></div><div class="xjwc-search-tabs" role="group" aria-label="搜尋類別"><button type="button" data-scope="all" aria-pressed="true">全部</button><button type="button" data-scope="products" aria-pressed="false">商品</button><button type="button" data-scope="faq" aria-pressed="false">問答</button></div><div class="xjwc-search-results" aria-live="polite"></div><button type="button" class="xjwc-q xjwc-search-back">返回快捷選單 ›</button></div></div></section>
    <section class="xjwc-overlay xjwc-reader" aria-label="官網內容預覽" hidden><div class="xjwc-overlay-head"><h3>官網內容</h3><button type="button" class="xjwc-reader-back">返回對話</button></div><div class="xjwc-overlay-scroll"><div class="xjwc-reader-content"></div></div></section></div>
    <form class="xjwc-form"><div class="xjwc-controls"><button type="button" class="xjwc-menu-button" aria-expanded="false">快捷問題</button><button type="button" class="xjwc-search-direct">搜尋・選商品</button><button type="button" class="xjwc-reset">新對話</button></div><div class="xjwc-current"></div><div class="xjwc-inputrow"><input id="xjwc-question" aria-label="輸入詢問內容" type="text" maxlength="120" autocomplete="off" placeholder="想了解什麼？直接問我"><button class="xjwc-send" type="submit">送出</button></div><p class="xjwc-note">依公開資料回答；對話只留在此次視窗，不傳送或儲存。非醫療建議，請勿輸入個資。</p></form>`;
  // An entry in the page flow keeps underlying content completely unobscured.
  // The existing floating LINE button and sticky navigation remain unchanged.
  const entry=doc.createElement("div");entry.id="xjw-concierge-entry";
  const entryInner=doc.createElement("div");entryInner.className="xjwc-entry-inner";
  const entryCopy=doc.createElement("span");entryCopy.className="xjwc-entry-copy";entryCopy.textContent="有問題，問小老闆";
  entryInner.append(entryCopy,launch);entry.append(entryInner);
  const header=doc.querySelector("#site-header"),main=doc.querySelector("main");
  if(header)header.insertAdjacentElement("afterend",entry);
  else if(main)main.before(entry);
  else doc.body.prepend(entry);
  doc.body.append(dialog);
  const close=dialog.querySelector(".xjwc-close"), select=dialog.querySelector("select"), grid=dialog.querySelector(".xjwc-grid"), chat=dialog.querySelector(".xjwc-chat"), typing=dialog.querySelector(".xjwc-typing"), mainPane=dialog.querySelector(".xjwc-main"),menu=dialog.querySelector(".xjwc-menu"),menuButton=dialog.querySelector(".xjwc-menu-button"), input=dialog.querySelector("#xjwc-question"), form=dialog.querySelector("form");
  const menuHome=dialog.querySelector(".xjwc-menu-home"),quickOverlay=dialog.querySelector(".xjwc-quick-overlay"),quickSlot=dialog.querySelector(".xjwc-quick-slot"),reader=dialog.querySelector(".xjwc-reader"),readerContent=reader.querySelector(".xjwc-reader-content"),readerBack=reader.querySelector(".xjwc-reader-back");
  const status=dialog.querySelector(".xjwc-source-status"),retry=status.querySelector(".xjwc-retry");
  status.querySelector("a").href=new URL("products.html",base).href;status.querySelector("a").addEventListener("click",e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();openReader(route("查看商品總覽","products.html"),e.currentTarget);}});
  const sources=[
    {name:"public-product-master.json",valid:x=>buildKnowledge(x,null,null).products.length>0},
    {name:"ai-answers.json",valid:x=>buildKnowledge(null,x,null).answers.size>0},
    {name:"partner-catalog.json",valid:x=>buildKnowledge(null,null,x).products.length>0},
    {name:"faq.html",valid:x=>Array.isArray(x)&&x.length>0}
  ].map(x=>({...x,data:null,attempts:0,failed:false}));
  let knowledge=buildKnowledge(null,null,null), task=null, responseVersion=0, userSelected=false, busy=false;
  const pageFile=location.pathname.split("/").pop();
  function renderQuick(){
    grid.replaceChildren();const starter=dialog.querySelector(".xjwc-starters");starter.replaceChildren();starter.hidden=chat.childElementCount>0;
    if(!starter.hidden){const common=select.value?[["use","怎麼吃"],["ingredients","看成分"],["price","價格與購買"],["recipe","料理搭配"]]:[["recommend","幫我推薦"],["products","看商品"],["trial","想試喝"],["recipe","怎麼煮"]];for(const [k,l] of common)starter.append(button(l,()=>respond(k,"",l)));}
    const keys=select.value?PRODUCT:GENERAL;
    dialog.querySelector(".xjwc-current").textContent=knowledge.products.find(p=>p.id===select.value)?.name||"";
    for(const [key,label] of keys){
      const b=doc.createElement("button");b.type="button";b.className="xjwc-q";b.dataset.question=key;b.textContent=label;
      const arrow=doc.createElement("span");arrow.setAttribute("aria-hidden","true");arrow.textContent="›";b.append(arrow);
      b.addEventListener("click",()=>respond(key,"",label));grid.append(b);
    }
  }
  const readerPages=new Set(["products.html","choose.html","guide.html","faq.html","brand.html","contact.html","trial.html","recipes.html","ingredients.html","hanfang-baike.html"]);
  const readerCache=new Map();let readerVersion=0,readerReturn=null;
  function readerRoute(href){try{const u=new URL(href,base);if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||u.search)return null;const file=u.pathname.slice(base.pathname.length);if(readerPages.has(file)||knowledge.products.some(p=>p.page===file))return {file,hash:u.hash,href:u.href};}catch{}return null;}
  const searchPanel=dialog.querySelector(".xjwc-search-panel"),searchInput=dialog.querySelector("#xjwc-search-query"),searchResults=dialog.querySelector(".xjwc-search-results");let searchScope="all";
  function renderSearch(){
    if(searchPanel.hidden)return;
    const q=searchInput.value.trim(),found=searchKnowledge(knowledge,q,searchScope);searchResults.replaceChildren();
    const group=(name,rows,make)=>{if(!rows.length)return;const heading=doc.createElement("h4");heading.textContent=name;searchResults.append(heading);for(const row of rows)searchResults.append(make(row));};
    group("商品",found.products,p=>button(p.name,()=>respond("products","",p.name,p.id)));
    group("快捷問題",found.topics,([id,label])=>button(label,()=>respond(id,"",label)));
    group("常見問答",found.faq,a=>button(a.question,()=>respond("faq:"+a.id,"",a.question)));
    if(searchScope==="faq")searchResults.append(anchor(route("另開完整常見問題頁","faq.html"),true));
    if(!found.products.length&&!found.topics.length&&!found.faq.length){const msg=doc.createElement("p");msg.textContent=q?"暫時找不到相符項目，可直接詢問小老闆。":"目前資料尚未載入，可返回快捷選單。";searchResults.append(msg);if(q)searchResults.append(button("直接詢問："+q,()=>respond("",q)));searchResults.append(button("找人工客服",()=>respond("help","","找人工客服")));}
  }
  function hideSearch(){if(doc.activeElement===searchInput)searchInput.blur();searchPanel.hidden=true;}
  function openSearch(scope="all"){openQuick();menu.hidden=true;searchPanel.hidden=false;searchInput.value="";searchScope=typeof scope==="string"?scope:"all";for(const b of searchPanel.querySelectorAll("[data-scope]"))b.setAttribute("aria-pressed",String(b.dataset.scope===searchScope));renderSearch();}
  function closeReader(restore=true){readerVersion++;reader.hidden=true;mainPane.inert=!quickOverlay.hidden;const target=readerReturn;readerReturn=null;if(restore&&target?.isConnected)target.focus({preventScroll:true});}
  function closeQuick(restore=false){hideSearch();quickOverlay.hidden=true;mainPane.inert=!reader.hidden;menu.hidden=true;menuButton.setAttribute("aria-expanded","false");if(restore){if(!chat.childElementCount)initialMenu();menuButton.focus({preventScroll:true});}}
  function initialMenu(){hideSearch();closeReader(false);quickOverlay.hidden=true;mainPane.inert=false;menuHome.append(menu);menu.hidden=true;menuButton.setAttribute("aria-expanded","false");dialog.querySelector(".xjwc-starters").hidden=false;}
  function openQuick(){hideSearch();closeReader(false);quickSlot.append(menu);menu.hidden=false;quickOverlay.hidden=false;mainPane.inert=true;menuButton.setAttribute("aria-expanded","true");quickSlot.scrollTop=0;quickOverlay.querySelector(".xjwc-quick-back").focus({preventScroll:true});}
  function showTurn(customer,result){
    if(!dialog.open||!customer?.isConnected)return;
    const pane=mainPane.getBoundingClientRect(),question=customer.getBoundingClientRect(),end=result?.getBoundingClientRect()||typing.getBoundingClientRect();
    const top=mainPane.scrollTop+question.top-pane.top-10, bottom=mainPane.scrollTop+end.bottom-pane.top+12;
    const wanted=(end.bottom-question.top>pane.height-20)?top:Math.max(0,bottom-pane.height);
    mainPane.scrollTop=Math.max(0,wanted);
  }
  function button(label,click){const b=doc.createElement("button");b.type="button";b.className="xjwc-q";b.textContent=label;b.addEventListener("click",click);return b;}
  function anchor(l,external=false){const el=doc.createElement("a");el.className="xjwc-link";el.href=new URL(l.href,base).href;el.textContent=l.label;if(external||l.href.startsWith("https://line.me/R/oaMessage/%40762jybnm/?")){el.target="_blank";el.rel="noopener noreferrer";}return el;}
  function link(l){const el=anchor(l);if(readerRoute(l.href)){el.addEventListener("click",e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();if(readerRoute(l.href)?.file==="faq.html")openSearch("faq");else openReader(l,el);});el.setAttribute("aria-haspopup","dialog");}return el;}
  function extractReader(html,file,hash){
    const d=new root.DOMParser().parseFromString(html,"text/html"),m=d.querySelector("main");if(!m||!d.body?.dataset?.page)return null;
    const title=m.querySelector("h1")?.textContent.trim()||d.title.replace(/｜仙加味.*$/,"").trim();
    let nodes=[];
    if(file==="recipes.html")nodes=[...m.querySelectorAll("article.recipe-card")];
    else if(file==="faq.html")nodes=[...m.querySelectorAll("#faq-results details")];
    else if(file==="hanfang-baike.html")nodes=[...m.querySelectorAll("#complete-ingredient-index article")];
    else{
      const section=hash&&d.getElementById(decodeURIComponent(hash.slice(1)));
      const scope=section&&m.contains(section)?section:m;
      const arts=[...scope.querySelectorAll("article")];nodes=arts.length?arts:[...scope.querySelectorAll("section")];
      if(scope!==m&&!nodes.length)nodes=[scope];
      if(file.startsWith("product-")){const hero=m.querySelector(".product-detail-hero");if(hero)nodes.unshift(hero);}
    }
    const contents=[];
    for(const n of nodes.slice(0,65)){
      const heading=n.querySelector("summary,h1,h2,h3,h4")?.textContent.trim(),parts=[...n.querySelectorAll("p,li,dt,dd")].filter(x=>!x.parentElement?.closest("p,li,dt,dd")).map(x=>x.textContent.trim()).filter(Boolean);
      if(heading&&parts.length)contents.push({heading,text:parts.join("\n").slice(0,2200),id:n.id||""});
    }
    return contents.length?{title,contents}:null;
  }
  async function openReader(l,source){
    const target=readerRoute(l.href);if(!target)return;
    quickOverlay.hidden=true;readerReturn=source;const version=++readerVersion;
    reader.hidden=false;mainPane.inert=true;reader.querySelector(".xjwc-overlay-head h3").textContent=l.label;readerContent.replaceChildren();
    let wait=doc.createElement("p");wait.className="xjwc-reader-note";wait.setAttribute("role","status");wait.textContent="正在準備官網公開內容…";readerContent.append(wait);reader.querySelector(".xjwc-overlay-scroll").scrollTop=0;readerBack.focus({preventScroll:true});
    const cacheKey=target.file+target.hash;let data=readerCache.get(cacheKey);
    if(!data){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000);try{const r=await fetch(new URL(target.file,base),{signal:ctl.signal,credentials:"same-origin",cache:"no-cache"});if(r.ok)data=extractReader(await r.text(),target.file,target.hash);if(data)readerCache.set(cacheKey,data);}catch{}finally{clearTimeout(timer);}}
    if(version!==readerVersion||!dialog.open||reader.hidden)return;
    readerContent.replaceChildren();
    if(data){
      const note=doc.createElement("p");note.className="xjwc-reader-note";note.textContent="直接在這裡閱讀，點選項目展開。";readerContent.append(note);
      const preferred={"guilu-gao":"recipe-paste-drink","guilu-drink-30":"ready-bottled-drinks","guilu-drink-180":"ready-bottled-drinks","luerong-fen":"powder-milk-soy"}[select.value];
      const cards=[...data.contents];if(target.file==="recipes.html"&&preferred){const i=cards.findIndex(x=>x.id===preferred);if(i>0)cards.unshift(cards.splice(i,1)[0]);}
      for(let i=0;i<cards.length;i++){const info=cards[i],fold=doc.createElement("details"),name=doc.createElement("summary"),body=doc.createElement("p");name.textContent=info.heading;body.textContent=info.text;fold.append(name,body);if(cards.length===1||i===0&&target.file.startsWith("product-"))fold.open=true;readerContent.append(fold);}
    }else{const note=doc.createElement("p");note.className="xjwc-reader-note";note.textContent="目前無法載入這份公開資料，您可以回到對話，或自行開啟完整官網頁面。";readerContent.append(note);}
    if(target.file==="trial.html")readerContent.append(anchor(trialLine));
    readerContent.append(anchor(route("另開完整官網頁面",target.href),true));
  }
  function productCard(p,omitBuy=false){const card=doc.createElement("div");card.className="xjwc-productcard";
    if(p.image){const img=doc.createElement("img");img.src=new URL(p.image,base).href;img.alt=p.name+"正式產品圖";img.loading="lazy";img.decoding="async";img.addEventListener("error",()=>{img.style.visibility="hidden";},{once:true});card.append(img);}
    const info=doc.createElement("div"),title=doc.createElement("h4"),spec=doc.createElement("p");title.textContent=p.name;spec.textContent=p.spec+(p.summary?" · "+p.summary:"");info.append(title,spec);card.append(info);
    const actions=doc.createElement("div");actions.className="xjwc-card-actions";
    actions.append(link(route("查看商品",p.page)),button("食用方式",()=>respond("use","","食用方式",p.id)),button("料理搭配",()=>respond("recipe","","怎麼煮",p.id)));if(!omitBuy)actions.append(link(salesFor(p,true)));if(p.id==="guilu-drink-30")actions.append(button("申請試喝",()=>respond("trial","","申請試喝")));card.append(actions);return card;
  }
  function display(a){
    const result=doc.createElement("section");result.className="xjwc-answer";
    const title=doc.createElement("h3"),body=doc.createElement("p");title.textContent=a.title;title.tabIndex=-1;body.textContent=a.text;result.append(title,body);
    const explicitBuy=a.links.find(l=>l.label==="到 LINE 選購這款");
    if(explicitBuy){const direct=doc.createElement("div");direct.className="xjwc-links";direct.append(link(explicitBuy));result.append(direct);}
    for(const id of a.cards||[]){const p=knowledge.products.find(x=>x.id===id);if(p)result.append(productCard(p,explicitBuy?.href===salesFor(p,true).href));}
    if(a.choices?.length){const group=doc.createElement("div");group.className="xjwc-choice";for(const id of a.choices){const p=knowledge.products.find(x=>x.id===id);if(p)group.append(button(p.name,()=>respond("products","",p.name,p.id)));}result.append(group);}
    // Card buttons already provide these exact destinations: do not repeat them beneath the card.
    if(a.clarify?.length){const group=doc.createElement("div");group.className="xjwc-choice";for(const [key,label] of a.clarify)group.append(button(label,()=>respond(key,"",label)));result.append(group);}
    const cardLinks=new Set();
    for(const id of a.cards||[]){const p=knowledge.products.find(x=>x.id===id);if(p){cardLinks.add(p.page);cardLinks.add(salesFor(p,true).href);}}
    const links=doc.createElement("div");links.className="xjwc-links";for(const l of a.links)if(l!==explicitBuy&&!cardLinks.has(l.href))links.append(link(l));if(links.childElementCount)result.append(links);
    // Offer a small number of relevant next questions rather than sending people to a FAQ by default.
    const p=knowledge.products.find(x=>x.id===a.contextId);
    if(p&&!a.cards?.length&&!a.choices?.length&&!a.clarify?.length&&!/個人適用性|緊急醫療|食用後不適|疑似商品變質|價格及購買|人工客服|試喝|專人協助|訂單|我先確認|了解，先不購買/.test(a.title)){
      const next=doc.createElement("div");next.className="xjwc-next";
      const ideas=[[/使用方式|食用方式/,"use","怎麼吃"],[/成分/,"ingredients","看成分"],[/料理搭配/,"recipe","怎麼煮"],[/保存/,"storage","怎麼保存"],[/價格/,"price","價格與購買"]].filter(([pattern])=>!pattern.test(a.title)).slice(0,2);
      for(const [,k,l] of ideas)next.append(button(l,()=>respond(k,"",l,p.id)));
      if(next.childElementCount)result.insertBefore(next,links.childElementCount?links:null);
    }
    for(const l of links.children){if(!l.href.startsWith("https://line.me/")||l.href===HELP&&!/人工客服|個人適用性|食用後不適|疑似商品變質|專人/.test(a.title))l.classList.add("xjwc-secondary");}
    chat.append(result);return result;
  }
  async function respond(key,q="",label="",chosenId=""){
    if(busy)return;busy=true;
    // Keep the conversation reachable for keyboard users when a quick/search
    // button disappears. Capture before renderQuick/closeQuick can detach it.
    const focusOrigin=doc.activeElement, buttonFocus=dialog.contains(focusOrigin)&&focusOrigin.matches("button");
    if(chosenId&&knowledge.products.some(x=>x.id===chosenId)){select.value=chosenId;userSelected=true;renderQuick();}
    const version=++responseVersion, selection=select.value;
    const customer=doc.createElement("p");customer.className="xjwc-user";customer.textContent=q||label||"詢問";chat.append(customer);dialog.querySelector(".xjwc-starters").hidden=true;
    closeReader(false);closeQuick();typing.hidden=false;form.querySelector(".xjwc-send").disabled=true;showTurn(customer);const waitingTop=mainPane.scrollTop;
    try{
      if(key!=="help"&&(task||sources.some(x=>x.attempts===0)))await load(false);
      // Allow the status to paint; do not falsely claim external AI inference.
      await new Promise(resolve=>setTimeout(resolve,100));
      if(!dialog.open||version!==responseVersion)return;
      const a=conversationalAnswer(knowledge,selection||select.value,key,q||(key.startsWith("faq:")?label:""));
      const follow=Math.abs(mainPane.scrollTop-waitingTop)<40;typing.hidden=true;let result;
      if(sources.some(x=>x.failed)&&(/^先選擇/.test(a.title)||(!knowledge.products.length&&a.title==="讓專人協助您"))){
        result=display({title:"部分商品資料暫時無法載入",text:"請查看商品總覽的正式資料，也可以直接找 LINE 人工客服。",links:[route("查看商品總覽","products.html"),handoff]});
      }else{select.value=a.contextId||"";userSelected=true;renderQuick();result=display(a);}
      if(follow){
        showTurn(customer,result);
        const active=doc.activeElement;
        // Move to the new answer, not the text input (which would open a
        // phone keyboard). Never steal focus after the person moved elsewhere.
        if(buttonFocus&&(active===focusOrigin||active===doc.body||active===dialog))result.querySelector("h3").focus({preventScroll:true});
      }
    }finally{if(version===responseVersion){typing.hidden=true;busy=false;form.querySelector(".xjwc-send").disabled=false;}}
  }
  async function getJson(name){
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),6000);
    try{const r=await fetch(new URL(name,base),{signal:ctl.signal,credentials:"same-origin",cache:"no-cache"});if(!r.ok)throw Error("unavailable");return name==="faq.html"?parsePublicFaq(await r.text(),root.DOMParser):await r.json();}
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
      renderQuick();renderStatus();renderSearch();

      if(dialog.open&&retryFocused&&(status.hidden||retry.hidden))menuButton.focus({preventScroll:true});
    }).finally(()=>{task=null;});
    return task;
  }
  retry.addEventListener("click",()=>load(true));
  dialog.querySelector(".xjwc-recipe").addEventListener("click",()=>respond("recipe","","怎麼煮・料理搭配"));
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
  dialog.addEventListener("close",()=>{viewport?.removeEventListener("resize",syncViewport);viewport?.removeEventListener("scroll",syncViewport);responseVersion++;busy=false;typing.hidden=true;form.querySelector(".xjwc-send").disabled=false;input.value="";chat.replaceChildren();userSelected=false;select.value=knowledge.products.find(x=>x.page===pageFile)?.id||"";initialMenu();renderQuick();mainPane.scrollTop=0;launch.focus({preventScroll:true});});
  select.addEventListener("change",()=>{userSelected=true;renderQuick();});
  dialog.querySelector(".xjwc-search-open").addEventListener("click",()=>openSearch("all"));
  dialog.querySelector(".xjwc-search-direct").addEventListener("click",()=>openSearch("all"));
  dialog.querySelector(".xjwc-all-faq").addEventListener("click",()=>openSearch("faq"));
  searchInput.addEventListener("input",renderSearch);
  searchPanel.querySelector(".xjwc-search-clear").addEventListener("click",()=>{searchInput.value="";renderSearch();});
  for(const b of searchPanel.querySelectorAll("[data-scope]"))b.addEventListener("click",()=>{searchScope=b.dataset.scope;for(const x of searchPanel.querySelectorAll("[data-scope]"))x.setAttribute("aria-pressed",String(x===b));renderSearch();});
  searchPanel.querySelector(".xjwc-search-back").addEventListener("click",()=>{hideSearch();menu.hidden=false;quickSlot.scrollTop=0;menu.querySelector(".xjwc-search-open").focus({preventScroll:true});});
  menuButton.addEventListener("click",()=>{if(!quickOverlay.hidden){closeQuick(true);return;}openQuick();});
  quickOverlay.querySelector(".xjwc-quick-back").addEventListener("click",()=>closeQuick(true));
  readerBack.addEventListener("click",()=>closeReader(true));
  dialog.addEventListener("cancel",e=>{if(!reader.hidden){e.preventDefault();closeReader(true);}else if(!quickOverlay.hidden){e.preventDefault();closeQuick(true);}});
  dialog.querySelector(".xjwc-reset").addEventListener("click",()=>{responseVersion++;busy=false;typing.hidden=true;form.querySelector(".xjwc-send").disabled=false;chat.replaceChildren();input.value="";select.value=knowledge.products.find(x=>x.page===pageFile)?.id||"";userSelected=false;renderQuick();initialMenu();mainPane.scrollTop=0;});
  form.addEventListener("submit",e=>{e.preventDefault();const q=input.value.trim();if(!q||busy)return;input.value="";respond("",q);});
  renderQuick();
})(typeof globalThis!=="undefined"?globalThis:this);
