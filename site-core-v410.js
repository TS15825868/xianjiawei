"use strict";

/* 仙加味網站核心｜全站統一正式版 v410.0 */
window.__XJW_V410__ = true;
let SITE_DATA = null;
let lastFocusedElement = null;
let menuScrollY = 0;

const UX_VERSION = "20261016-calm-catalog-v3";
const LINE_FALLBACK = "https://lin.ee/sHZW7NkR";
const NAV_ITEMS = [
  { href: "index.html", label: "首頁", keys: ["home", "404"] },
  { href: "products.html", label: "全部商品", keys: ["products", "product-detail", "dm"] },
  { href: "choose.html", label: "商品怎麼選", keys: ["choose", "combo"] },
  { href: "knowledge.html", label: "使用與知識", keys: ["knowledge", "guide", "recipes", "why-guilu", "craft", "hanfang-baike", "ingredients", "video", "sources"] },
  { href: "brand.html", label: "品牌故事", keys: ["brand", "brand-origin", "brand-facts", "quality"] },
  { href: "faq.html", label: "常見問題", keys: ["faq"] },
  { href: "contact.html", label: "聯絡我們", keys: ["contact", "trial"] }
];

ensureUxStyle();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSite, { once: true });
} else {
  queueMicrotask(initSite);
}

async function initSite() {
  if (window.__XJW_SITE_INITIALIZED__ || window.__XJW_SITE_INITIALIZING__) return;
  window.__XJW_SITE_INITIALIZING__ = true;
  try {
    await loadData();
  } catch (error) {
    console.warn("data.json 載入失敗，改用基本資料顯示網站。", error);
    SITE_DATA = fallbackData();
  }

  buildShell();
  hydrateStaticFields();
  renderCurrentPage();
  renderMobileCompareCards();
  bindGlobalEvents();
  initReveal();
  renderFloatingLineCta();
  document.body.classList.add("ux-v410");
  window.__XJW_SITE_INITIALIZED__ = true;
  window.__XJW_SITE_INITIALIZING__ = false;
}

function ensureUxStyle() {
  if(document.querySelector('link[href^="site.css"]'))return;
  const link=document.createElement("link");link.rel="stylesheet";
  link.href=`site.css?v=${UX_VERSION}`;document.head.appendChild(link);
}

function fallbackData() {
  return {
    brand: "仙加味",
    lineId: "@762jybnm",
    products: [],
    combos: [],
    recommend: [],
    recipes: [],
    videos: [],
    faqs: [],
    pageContent: {}
  };
}

// Optional catalog fetch and body parsing share one bounded deadline.
async function loadPartnerCatalog(timeoutMs = 4000) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetch(`partner-catalog.json?v=${UX_VERSION}`, {cache:"no-store", signal:controller.signal});
        if (!response.ok) throw new Error(`partner-catalog HTTP ${response.status}`);
        return response.json();
      })(),
      new Promise((_, reject) => { timer = setTimeout(() => {
        controller.abort();
        reject(new Error("partner-catalog timeout"));
      }, timeoutMs); })
    ]);
  } finally { clearTimeout(timer); }
}

async function loadData() {
  if (SITE_DATA) return SITE_DATA;
  const response = await fetch(`data.json?v=${UX_VERSION}`, {cache:"no-store"});
  if (!response.ok) throw new Error(`data.json 載入失敗：${response.status}`);
  SITE_DATA = await response.json();
  try {
  const partner = await loadPartnerCatalog();
  SITE_DATA.partnerProducts = (partner.products || []).filter(p => p.public === true && p.id && p.image && p.page && p.brand);
  SITE_DATA.partnerCatalogUnavailable = false;
  } catch (error) {
    SITE_DATA.partnerProducts = [];
    SITE_DATA.partnerCatalogUnavailable = true;
    console.error('其他廠牌目錄載入失敗，保留 HTML 正式商品備援卡片', error);
  }
  return SITE_DATA;
}

function currentPageKey() {
  const declared = String(document.body?.dataset?.page || "").trim();
  if (declared) return declared;
  const name = location.pathname.split("/").pop()?.replace(/\.html$/i, "") || "index";
  const aliases = {
    index: "home",
    "brand-origin": "brand-origin",
    craft: "craft",
    quality: "quality",
    ingredients: "ingredients"
  };
  return aliases[name] || name;
}

function getLineId() {
  return SITE_DATA?.lineId || "@762jybnm";
}

function normalizeLineMessage(message = "看產品") {
  const text = String(message || "").trim();
  return text || "看產品";
}

function buildLineAutoLink(message = "看產品") {
  const id = encodeURIComponent(getLineId());
  const text = encodeURIComponent(normalizeLineMessage(message));
  return `https://line.me/R/oaMessage/${id}/?${text}`;
}

function lineButton(label = "前往 LINE 詢問", message = "看產品", extraClass = "") {
  return `<a class="btn btn-line ${escapeAttribute(extraClass)}" href="${buildLineAutoLink(message)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;
}

function pageLineMessage(page = currentPageKey()) {
  const messages = {
    home: "我從仙加味官網首頁進來，想了解產品與怎麼選。",
    products: "我從仙加味商品總覽進來，想了解商品規格、供貨與購買方式。",
    "product-detail": "我正在查看產品詳細介紹，想確認規格與購買方式。",
    choose: "我從仙加味官網怎麼選頁面進來，想請你幫我比較產品。",
    combo: "我想詢問產品搭配方式。",
    guide: "我想詢問仙加味產品的一般使用方式。",
    recipes: "我想了解龜鹿產品的料理搭配。",
    knowledge: "我從知識專區進來，想進一步了解產品。",
    "why-guilu": "我看了龜鹿入門，想進一步了解產品與怎麼選。",
    "hanfang-baike": "我看了原料與飲食知識，想進一步了解產品。",
    video: "我看了知識影音，想進一步了解產品。",
    sources: "我看了資料來源，想進一步了解仙加味產品資訊。",
    brand: "我從品牌故事頁進來，想認識仙加味與產品。",
    faq: "我看了常見問題，還有問題想詢問。",
    trial: "我從仙加味官網試喝頁進來，想申請龜鹿飲30cc試喝組。",
    contact: "我想聯絡仙加味。",
    dm: "我看了產品圖文整理，想確認規格與購買方式。"
  };
  return messages[page] || "我想了解仙加味產品。";
}

function buildShell() {
  const header = document.getElementById("site-header");
  const menuRoot = document.getElementById("site-menu-root");
  const footer = document.getElementById("site-footer");
  const modalRoot = document.getElementById("site-modal");

  if (header) header.innerHTML = renderHeader();
  installMainContentBypass(header);
  if (menuRoot) menuRoot.innerHTML = renderMenu();
  if (footer) {
    footer.classList.add("site-footer");
    footer.innerHTML = renderFooter();
  }
  if (modalRoot) modalRoot.innerHTML = renderModalShell();
}

// Give keyboard/switch users a first-tab shortcut past repeated navigation.
// Leave the visible layout, existing main IDs and all navigation routes intact.
function installMainContentBypass(header) {
  const main = document.querySelector("main");
  if (!header || !main || document.getElementById("xjw-skip-link")) return;
  if (!main.id) {
    let id = "xjw-main-content", suffix = 1;
    while (document.getElementById(id)) id = "xjw-main-content-" + suffix++;
    main.id = id;
  }
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  const skip = document.createElement("a");
  skip.id = "xjw-skip-link";
  skip.href = "#" + encodeURIComponent(main.id);
  skip.textContent = "跳至主要內容";
  // Keep visual-a11y CSS in the cached core revision rather than forcing a
  // stylesheet/cache change on every page. The link is invisible until focus.
  const style = document.createElement("style");
  style.textContent = `#xjw-skip-link{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:max(8px, env(safe-area-inset-left,0px));z-index:2147483000;display:block;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);opacity:0;pointer-events:none;white-space:nowrap}
  #xjw-skip-link:focus{width:auto;height:auto;min-height:44px;max-width:calc(100% - 16px);padding:10px 16px;box-sizing:border-box;overflow:visible;clip-path:none;opacity:1;pointer-events:auto;background:#0b1f3b;color:#fff;border-radius:8px;font-size:16px;line-height:24px;text-decoration:none;outline:3px solid #b08a47;outline-offset:2px;white-space:normal}`;
  document.head.appendChild(style);
  header.before(skip);
  skip.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    main.focus({preventScroll:true});
    const top = main.getBoundingClientRect().top, uncover = Math.max(0, header.getBoundingClientRect().bottom) + 8;
    if (top < uncover || top > window.innerHeight - 44) {
      window.scrollTo({top:Math.max(0, window.scrollY + top - uncover), behavior:"instant"});
    }
  });
}

function renderHeader() {
  const brand = SITE_DATA?.brand || "仙加味";
  const page = currentPageKey();
  const nav = NAV_ITEMS.map(({ href, label, keys }) => {
    const active = keys.includes(page);
    return `<a class="${active ? "is-active" : ""}" href="${href}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(label)}</a>`;
  }).join("");

  return `
    <div class="header-inner">
      <a class="brand-mark" href="index.html" aria-label="${escapeAttribute(brand)}首頁">
        <img src="images/logo.png?v=${UX_VERSION}" alt="${escapeAttribute(brand)}" decoding="async">
        <span class="brand-mark__copy">
          <span class="brand-mark__name">${escapeHtml(brand)}</span>
          <span class="brand-mark__tagline">補養，是一種節奏。</span>
        </span>
      </a>
      <nav class="header-nav" aria-label="主要導覽">${nav}</nav>
      <a class="header-line-cta" href="${buildLineAutoLink(pageLineMessage(page))}" target="_blank" rel="noopener">LINE 諮詢</a>
      <button id="menu-btn" class="menu-btn" type="button" aria-label="開啟選單" aria-controls="menu-drawer" aria-expanded="false">☰ 選單</button>
    </div>
  `;
}

function renderMenu() {
  const page = currentPageKey();
  const links = NAV_ITEMS.map(({ href, label, keys }) => {
    const active = keys.includes(page);
    return `<a class="${active ? "is-active" : ""}" href="${href}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(label)}</a>`;
  }).join("");

  return `
    <nav id="menu-drawer" class="site-menu" aria-hidden="true">
      <div class="site-menu__backdrop" data-close-menu="1"></div>
      <aside class="site-menu__panel" aria-label="網站選單">
        <div class="menu-topline">
          <a class="menu-brand-mini" href="index.html">
            <img src="images/logo.png?v=${UX_VERSION}" alt="仙加味">
            <strong>仙加味</strong>
          </a>
          <button id="menu-close" class="menu-close" type="button" aria-label="關閉選單">✕</button>
        </div>

        <div class="menu-group" aria-label="主要選單">${links}</div>
        <div class="menu-quick-actions" aria-label="官方服務">
          ${lineButton("LINE 詢問／申請試喝", "我想了解仙加味產品或申請龜鹿飲試喝。")}
        </div>


      </aside>
    </nav>
  `;
}

function renderFooter() {
  return `
    <div class="footer-card card">
      <div class="footer-brand-block">
        <strong>${escapeHtml(SITE_DATA?.brand || "仙加味")}</strong>
        <p>補養，是一種節奏。</p>
        <p>萬華起家，四代傳承。結合家族經驗、專業製造合作與精選商品，延續漢方飲食文化。</p>
      </div>

      <nav class="footer-nav" aria-label="頁尾導覽">
        <h3>快速前往</h3>
        <div class="footer-nav-links">
          ${NAV_ITEMS.map(({href,label}) => `<a href="${href}">${escapeHtml(label)}</a>`).join("")}
        </div>
      </nav>

      <div class="footer-contact">
        <div>
          <h3>仙加味官方 LINE</h3>
          <p>LINE ID：<strong>${escapeHtml(getLineId())}</strong></p>
          <p>商品規格、試喝、配送與購買可洽官方 LINE；使用及保存方式請以正式商品標示為準。</p>
          <p>歡迎透過官方 LINE 留言，我們將依序回覆您的訊息。</p>
          ${lineButton("LINE 詢問商品與試喝", pageLineMessage())}
        </div>
        <a class="footer-line-qr-link" href="${buildLineAutoLink(pageLineMessage())}" target="_blank" rel="noopener noreferrer" aria-label="點選開啟仙加味官方 LINE"><img src="images/line-qr-official.png?v=${UX_VERSION}" alt="仙加味官方 LINE QR Code，點圖可開啟 LINE" loading="lazy" decoding="async"></a>
      </div>

      <div class="footer-legal"><p><a href="contact.html#business-identity">仙加味商行｜統一編號：00702569</a></p>仙加味網站內容以產品資訊、日常飲食與漢方飲食文化整理為主；特殊健康狀況請洽專業醫療人員。</div>
    </div>
  `;
}

function renderModalShell() {
  return `
    <div id="product-modal" class="product-modal" aria-hidden="true">
      <div class="product-modal__backdrop" data-close-modal="1"></div>
      <div class="product-modal__scroll">
        <div class="product-modal__panel" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
          <button id="product-modal-close" class="product-modal__close" type="button" aria-label="關閉產品介紹">關閉</button>
          <div id="product-modal-body"></div>
        </div>
      </div>
    </div>
  `;
}

// Prefer specific author-provided names (or the link's own visible wording).
// A generic LINE destination label alone obscures the action for screen readers.
function preserveLineLinkName(element) {
  if (element.getAttribute("aria-label")?.trim() || element.getAttribute("aria-labelledby")?.trim() || element.textContent?.trim()) return;
  // Only an otherwise unnamed icon link needs a generic fallback.
  element.setAttribute("aria-label", "將開啟仙加味官方 LINE");
}

function hydrateStaticFields() {
  document.querySelectorAll("[data-line-message]").forEach(element => {
    const message = element.dataset.lineMessage || pageLineMessage();
    element.href = buildLineAutoLink(message);
    element.target = "_blank";
    element.rel = "noopener noreferrer";
    preserveLineLinkName(element);
  });

  document.querySelectorAll("[data-line-url]").forEach(element => {
    const message = element.dataset.lineMessage || pageLineMessage();
    element.href = buildLineAutoLink(message);
    element.target = "_blank";
    element.rel = "noopener";
    preserveLineLinkName(element);
  });

  document.querySelectorAll("[data-line-id]").forEach(element => {
    element.textContent = getLineId();
  });

  document.querySelectorAll("[data-brand-name]").forEach(element => {
    element.textContent = SITE_DATA?.brand || "仙加味";
  });

  document.querySelectorAll("[data-year]").forEach(element => {
    element.textContent = String(new Date().getFullYear());
  });
}

function renderCurrentPage() {
  const page = currentPageKey();

  if (page === "home") renderHome();
  if (page === "products") renderProductsPage();
  if (page === "choose") renderChoosePage();
  if (page === "combo") renderComboPage();
  if (page === "guide") renderGuidePage();
  if (page === "recipes") renderRecipesPage();
  if (page === "knowledge") renderKnowledgePage();
  if (page === "video") renderVideoPage();
  if (page === "faq") renderFaqPage();
  if (page === "contact") renderContactPage();
}

function isPublicCatalogProduct(product) {
  return product.public !== false && product.publicationApproved !== false &&
    !["hidden", "paused", "discontinued"].includes(product.publicationStatus);
}
function featuredCatalogProducts(products) {
  // 任何來源商品都需先通過正式公開條件及基本完整性。
  const visible = [...new Map(products.filter(isPublicCatalogProduct)
    .filter(p => p.id && p.image && (p.page || p.detailPage)).map(p => [p.id, p])).values()];
  const selected = visible.filter(p => p.featured === true);
  const rest = visible.filter(p => p.featured !== true);
  const newArrival = p => p.isNew === true || p.newArrival === true;
  const balanced = items => {
    const own = items.filter(p => p.brandType !== 'partner');
    const partner = items.filter(p => p.brandType === 'partner');
    const result = [];
    while (own.length || partner.length) {
      if (own.length) result.push(own.shift());
      if (partner.length) result.push(partner.shift());
    }
    return result;
  };
  // 精選優先；未指定時先核准新品，再交錯展示自有與正式公開合作商品。
  // 一屏約四張、最多八張可手動左右滑動，不用舊九項固定清單。
  return [...selected, ...balanced(rest.filter(newArrival)), ...balanced(rest.filter(p => !newArrival(p)))].slice(0, 8);
}

function initHomeProductCarousel(grid) {
  const previous = document.querySelector('[data-home-carousel-prev]');
  const next = document.querySelector('[data-home-carousel-next]');
  const counter = document.querySelector('#home-carousel-count');
  if (!grid || !previous || !next) return;
  const cards = () => [...grid.querySelectorAll(':scope > a')];
  const step = () => {
    const items = cards();
    return items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : (items[0]?.offsetWidth || grid.clientWidth);
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const update = () => {
    const count = cards().length;
    const maximum = Math.max(0, grid.scrollWidth - grid.clientWidth);
    const canScroll = maximum > 3;
    previous.hidden = !canScroll;
    next.hidden = !canScroll;
    previous.disabled = !canScroll || grid.scrollLeft <= 3;
    next.disabled = !canScroll || grid.scrollLeft >= maximum - 3;
    const position = count ? Math.min(count, Math.max(1, Math.round(grid.scrollLeft / Math.max(step(), 1)) + 1)) : 0;
    if (counter) {
      const message = canScroll ? `第 ${position} 項／共 ${count} 項・可左右滑動` : `共 ${count} 項精選商品`;
      if (counter.textContent !== message) counter.textContent = message;
    }
  };
  const move = direction => grid.scrollBy({left: direction * step(), behavior: reduced ? 'auto' : 'smooth'});
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  grid.addEventListener('keydown', event => {
    if (event.target !== grid || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  grid.addEventListener('scroll', update, {passive:true});
  window.addEventListener('resize', update, {passive:true});
  requestAnimationFrame(update);
}

function customerFacingProductName(product = {}) {
  const raw = String(product.displayName || product.name || '商品').trim();
  return raw.replace(/^仙加味(?:精選)?\s*[｜|・]\s*/, '') || raw;
}

function renderHome() {
  // 由目前公開資料決定精選，不使用可能已下架的舊版九張靜態卡。
  const grid=document.querySelector('.home-product-showcase__grid');
  const products=[...(Array.isArray(SITE_DATA?.products)?SITE_DATA.products:[]),...(SITE_DATA?.partnerProducts||[])];
  const uniqueProducts=featuredCatalogProducts(products);
  if (grid) {
    grid.innerHTML = uniqueProducts.length ? uniqueProducts.map(product => {
      const name = customerFacingProductName(product);
      return `<a data-product-intro="1" aria-haspopup="dialog" href="${escapeAttribute(product.page||product.detailPage||'products.html')}"><img src="${escapeAttribute(product.image||'images/logo.png')}" alt="${escapeAttribute(name)}正式主圖" loading="lazy" decoding="async"><span class="home-product-card__title">${escapeHtml(name)}</span><span class="home-product-card__action">查看商品介紹 →</span></a>`;
    }).join('') : '<p class="home-product-carousel-empty">目前沒有可公開展示的精選商品，歡迎查看全部商品或透過官方 LINE 詢問。</p>';
    initHomeProductCarousel(grid);
  }
  document.querySelector('main')?.classList.add('home-v410');
}

function renderProductsPage() {
  const own = (SITE_DATA?.products || []).map(p => ({...p, brand:p.brand || '仙加味', brandType:'own', category:p.category || ({'guilu-gao':'膏品','guilu-drink-30':'漢方飲品','guilu-drink-180':'漢方飲品','luerong-fen':'粉品'}[p.id] || p.form || '其他')}));
  const partner = SITE_DATA?.partnerProducts || [];
  const staticPartnerCount = document.querySelectorAll('#partner-product-list [data-fallback-product]').length;
  const preservePartnerFallback = SITE_DATA?.partnerCatalogUnavailable === true && staticPartnerCount > 0;
  const classify=p=>{const s=String(p.category||p.form||'');if(p.id==='guilu-gao'||/膏品|膏狀/.test(s))return '膏品';if(/茶飲|茶包/.test(s))return '茶飲';if(/飲品|液態即飲/.test(s))return '飲品';if(/膏湯塊|湯塊/.test(s))return '膏湯塊';if(/粉品|粉末/.test(s))return '粉品';return s||'其他';};
  const all = [...own, ...partner].filter(isPublicCatalogProduct).map(p=>({...p,catalogCategory:classify(p)}));
  const nav = document.getElementById('catalog-filters');
  const status = document.getElementById('catalog-result-count');
  let selected = 'all';
  const filters = [{key:'all',label:'全部商品',test:()=>true},
    ...[...new Set(all.map(p=>p.catalogCategory))].map(category=>({key:'type:'+category,label:category,test:p=>p.catalogCategory===category}))];
  const draw = () => {
    const filter = filters.find(f=>f.key===selected) || filters[0];
    const visible = all.filter(filter.test);
    fillProducts('product-list', visible.filter(p=>p.brandType==='own'), {compact:false});
    if (!preservePartnerFallback) fillProducts('partner-product-list', visible.filter(p=>p.brandType==='partner'), {compact:false});
    const partnerList=document.getElementById('partner-product-list');
    if(partnerList)partnerList.hidden=preservePartnerFallback && selected!=='all';
    const displayedCount = visible.length + (preservePartnerFallback && selected==='all' ? staticPartnerCount : 0);
    const groupedVariants = visible.filter(p => Array.isArray(p.variants) && p.variants.length > 0).reduce((n,p) => n + p.variants.length, 0);
    if (status) status.textContent = `${filter.label}・${displayedCount} 個商品入口${groupedVariants ? `（系列內含 ${groupedVariants} 款）` : ''}`;
    nav?.querySelectorAll('button').forEach(b=>{const active=b.dataset.catalogFilter===selected;b.setAttribute('aria-pressed',String(active));b.className='btn '+(active?'btn-primary':'btn-outline');});
  };
  if(nav){
    nav.innerHTML=filters.map(f=>`<button type="button" class="btn btn-outline" data-catalog-filter="${escapeAttribute(f.key)}" aria-pressed="false">${escapeHtml(f.label)}</button>`).join('');
    nav.addEventListener('click',e=>{const button=e.target.closest('[data-catalog-filter]');if(button){selected=button.dataset.catalogFilter;draw();}});
  }
  draw();

  const compare = document.getElementById("compare-grid");
  if (compare && !compare.children.length) {
    compare.innerHTML = (SITE_DATA?.products || []).map(product => `
      <article class="card reveal">
        <p class="eyebrow">${escapeHtml(productDisplaySpec(product) || "產品規格")}</p>
        <h3>${escapeHtml(customerFacingProductName(product))}</h3>
        <p>${escapeHtml(product.purpose || product.description || "")}</p>
        <a class="btn btn-outline" data-product-intro="1" aria-haspopup="dialog" href="${escapeAttribute(product.page || product.detailPage || "products.html")}">${escapeHtml(customerFacingProductName(product))}｜查看介紹 →</a>
      </article>
    `).join("");
  }
}

function productDisplaySpec(product = {}) {
  const size = String(product?.size || product?.specification || product?.spec || "").trim();
  const unitApprox = String(product?.unitApprox || product?.detailUnitApprox || "").trim();
  if (!size) return unitApprox;
  if (!unitApprox || size.includes(unitApprox)) return size;
  return `${size}，${unitApprox}`;
}

function fillProducts(targetId, products, options = {}) {
  const list = document.getElementById(targetId);
  if (!list) return;

  const safeProducts = Array.isArray(products) ? products : [];
  list.innerHTML = safeProducts.map(product => {
    const name = customerFacingProductName(product);
    const image = product.image || product.gallery?.[0] || "images/logo.png";
    const page = product.page || product.detailPage || "products.html";
    return `
      <article class="product-card reveal" data-product-id="${escapeAttribute(product.id || "")}">
        <div class="product-card__img">
          <img src="${escapeAttribute(image)}" alt="${escapeAttribute(name)}" loading="lazy" decoding="async">
        </div>
        <div class="product-card__body">
          ${(product.catalogCategory || product.category) === "休閒食品" ? "" : `<p class="eyebrow">${escapeHtml(product.catalogCategory || product.category || "日常商品")}</p>`}
          <h3>${escapeHtml(name)}</h3>
          ${!options.compact && product.description ? `<p>${escapeHtml(product.description)}</p>` : ""}
          <p class="muted">規格：${escapeHtml(productDisplaySpec(product) || "請見產品介紹")}</p>
          <div class="product-card__actions">
            <a class="btn btn-outline" data-product-intro="1" aria-haspopup="dialog" href="${escapeAttribute(page)}">${escapeHtml(name)}｜查看介紹 →</a>
          </div>
        </div>
      </article>
    `;
  }).join("");

  list.querySelectorAll("[data-product-id]").forEach(card => {
    const open = event => {
      if (event?.target?.closest("a")) return;
      const product = safeProducts.find(item => item.id === card.dataset.productId);
      if (!product) return;
      openProductModal(product, card);
    };
    card.addEventListener("click", open);
  });
}

function renderChoosePage() {
  const target = document.getElementById("choose-results");
  if (!target) return;

  const source = Array.isArray(SITE_DATA?.recommend) ? SITE_DATA.recommend : [];

  target.innerHTML = source.map(item => `
    <article class="card reveal">
      <p class="eyebrow">${escapeHtml(item.keyword || "使用情境")}</p>
      <h3>${escapeHtml(item.result || item.title || "產品方向")}</h3>
      <p>${escapeHtml(item.desc || "")}</p>
      <div class="final-cta__actions">
        <a class="btn btn-outline" href="products.html">查看產品</a>
        ${lineButton("LINE 幫我挑選", `我平常偏好「${item.keyword || "不確定"}」，想請你幫我整理產品方向。`)}
      </div>
    </article>
  `).join("");
}

function renderComboPage() {
  const target = document.getElementById("combo-grid");
  if (!target || target.children.length) return;
  const combos = Array.isArray(SITE_DATA?.combos) ? SITE_DATA.combos : [];
  target.innerHTML = combos.map(combo => `
    <article class="card reveal">
      <p class="eyebrow">日常搭配</p>
      <h3>${escapeHtml(combo.name || "產品搭配")}</h3>
      <p>${escapeHtml(combo.desc || "")}</p>
      ${Array.isArray(combo.items) ? `<p class="muted">內容：${escapeHtml(combo.items.join("＋"))}</p>` : ""}
      ${lineButton("LINE 詢問搭配", `我想詢問「${combo.name || "產品搭配"}」。`)}
    </article>
  `).join("");
}

function renderGuidePage() {
  const target = document.getElementById("guide-steps") || document.getElementById("guide-grid");
  if (!target) return;
  const items = Array.isArray(SITE_DATA?.pageContent?.guide) ? SITE_DATA.pageContent.guide : [];
  target.innerHTML = items.map((item, index) => `
    <article class="card guide-card reveal">
      <p class="eyebrow">使用 ${String(index + 1).padStart(2, "0")}</p>
      <h3>${escapeHtml(item.title || "使用方式")}</h3>
      <p class="preline">${escapeHtml(item.desc || "")}</p>
    </article>
  `).join("");
}

function renderRecipesPage() {
  const target = document.getElementById("recipe-grid");
  if (!target) return;
  const recipes = Array.isArray(SITE_DATA?.recipes) ? SITE_DATA.recipes : [];
  if (!recipes.length) return;
  target.innerHTML = recipes.map(recipe => `
    <article class="card reveal">
      <p class="eyebrow">${escapeHtml(recipe.category || "日常料理")}</p>
      <h3>${escapeHtml(recipe.title || "料理搭配")}</h3>
      <p>${escapeHtml(recipe.desc || recipe.description || "")}</p>
      ${Array.isArray(recipe.steps) && recipe.steps.length ? `<ol>${recipe.steps.map(step => `<li>${escapeHtml(step)}</li>`).join("")}</ol>` : ""}
    </article>
  `).join("");
}

function renderKnowledgePage() {
  const target = document.getElementById("knowledge-grid");
  if (!target || target.children.length) return;
  const items = [
    ["先看產品型態", "膏、飲、湯塊、膠與粉，對應不同的日常使用方式。"],
    ["再看成分與規格", "以正式產品標示、規格與保存方式為準，避免把不同產品混在一起理解。"],
    ["最後看怎麼使用", "依固定取用、溫熱飲用、沖泡燉湯或自行搭配，找到容易持續的方式。"]
  ];
  target.innerHTML = items.map(([title, text]) => `<article class="card reveal"><h3>${title}</h3><p>${text}</p></article>`).join("");
}

function renderVideoPage() {
  const grid = document.getElementById("video-grid");
  const featured = document.getElementById("video-featured");
  if (!grid || !featured) return;

  // Preserve original external links; public cards do not expose internal verification fields.
  const videos = (Array.isArray(SITE_DATA?.videos) ? SITE_DATA.videos : []).filter(video => video?.public !== false && /^https:\/\/(?:www\.)?(?:tiktok\.com|douyin\.com)\//i.test(String(video?.url || "")));
  const filters = Array.from(document.querySelectorAll("[data-video-filter]"));
  const search = document.getElementById("video-search");
  const count = document.getElementById("video-count");
  const empty = document.getElementById("video-empty");
  // Hide inactive search controls while all third-party videos await content verification.
  const toolbar = document.querySelector(".video-library__toolbar");
  if (toolbar) toolbar.hidden = videos.length === 0;
  const hasCategory = name => name === "全部" || videos.some(video => video.category === name);
  const requestedCategory = new URLSearchParams(location.search).get("category") || "全部";
  let category = hasCategory(requestedCategory) ? requestedCategory : "全部";
  let keyword = "";
  // No empty-category buttons: only show filters with actual recorded videos.
  filters.forEach(button => {
    const available = hasCategory(button.dataset.videoFilter);
    button.hidden = !available;
    button.disabled = !available;
  });

  grid.classList.add("video-grid-v410");
  // The HTML direct-link list remains available when JavaScript fails; hide it once interactive cards are ready.
  const directLinks = document.getElementById("video-direct-links");
  if (directLinks && videos.length > 0) directLinks.hidden = true;

  const refresh = () => {
    const filtered = videos.filter(video => {
      const categoryMatch = category === "全部" || video.category === category;
      const text = `${video.title || ""} ${video.category || ""}`.toLowerCase();
      return categoryMatch && (!keyword || text.includes(keyword));
    });

    filters.forEach(button => {
      const active = button.dataset.videoFilter === category;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (count) count.textContent = videos.length === 0 ? "影片審核中" : `${filtered.length} 支影音入口`;
    if (empty) {
      empty.hidden = filtered.length > 0;
      const heading = empty.querySelector("h3");
      const message = empty.querySelector("p");
      if (heading) heading.textContent = videos.length === 0 ? "目前尚無可顯示的影片" : "目前沒有符合的影片";
      if (message) message.textContent = videos.length === 0
        ? "可使用上方原始帳號連結查看公開影片。"
        : "可清除搜尋文字，或改選其他分類。";
    }

    if (!filtered.length) {
      featured.innerHTML = "";
      grid.innerHTML = "";
      return;
    }

    featured.innerHTML = renderFeaturedVideo(filtered[0]);
    grid.innerHTML = filtered.slice(1).map((video, index) => renderVideoCard(video, index + 2)).join("");
  };

  filters.forEach(button => {
    button.addEventListener("click", () => {
      category = button.dataset.videoFilter || "全部";
      refresh();
    });
  });

  search?.addEventListener("input", event => {
    keyword = String(event.target.value || "").trim().toLowerCase();
    refresh();
  });

  document.getElementById("video-clear-search")?.addEventListener("click", () => {
    keyword = "";
    category = "全部";
    if (search) search.value = "";
    refresh();
    search?.focus();
  });

  refresh();
}

function renderFeaturedVideo(video) {
  const title = displayVideoTitle(video);
  const category = video.category || "知識影音";

  return `
    <article class="card video-featured reveal">
      <a class="video-featured__cover" href="${escapeAttribute(video.url || "#")}" target="_blank" rel="noopener" aria-label="觀看${escapeAttribute(title)}">
        <span class="video-play" aria-hidden="true">▶</span>
        <span class="video-cover-label">${escapeHtml(category)}・原平台</span>
      </a>
      <div class="video-featured__body">
        <p class="eyebrow">精選影音</p>
        <h2>${escapeHtml(title)}</h2>

        <a class="btn btn-primary" href="${escapeAttribute(video.url || "#")}" target="_blank" rel="noopener noreferrer">前往觀看 ↗</a>
      </div>
    </article>
  `;
}

function renderVideoCard(video, index) {
  const title = displayVideoTitle(video);
  const category = video.category || "知識影音";
  return `
    <article class="card video-card-v410 reveal">
      <a class="video-card-v410__cover" href="${escapeAttribute(video.url || "#")}" target="_blank" rel="noopener" aria-label="觀看${escapeAttribute(title)}">
        <span class="video-play" aria-hidden="true">▶</span>
        <span class="video-cover-label">${escapeHtml(category)}</span>
      </a>
      <div class="video-card-v410__body">
        <p class="eyebrow">${escapeHtml(category)}・原平台影片</p>
        <h3>${escapeHtml(title)}</h3>
        <a class="btn btn-outline" href="${escapeAttribute(video.url || "#")}" target="_blank" rel="noopener noreferrer">觀看影片 ↗</a>
      </div>
    </article>
  `;
}

function displayVideoTitle(video) {
  const rawTitle = String(video?.title || "公開影音");
  // These records are source URLs without verified TikTok titles; do not show arbitrary ID fragments as titles.
  if (/^章醫師 TikTok｜原始影片 \d+$/u.test(rawTitle)) return "章醫師｜公開影片";
  return rawTitle
    .replace(/^龜鹿系列日常觀點\s*(\d+)$/u, "龜鹿日常｜第 $1 集")
    .replace(/^鹿茸系列食材觀點\s*(\d+)$/u, "鹿茸食材｜第 $1 集")
    .replace(/^中醫師公開觀點\s*(\d+)$/u, "中醫師觀點｜第 $1 集");
}

function renderFaqPage() {
  const target = document.getElementById("faq-grid");
  if (!target || target.dataset.staticContent === "true" || target.children.length) return;
  const faqs = Array.isArray(SITE_DATA?.faqs) ? SITE_DATA.faqs : (SITE_DATA?.faq || []);
  target.innerHTML = faqs.map(item => `
    <details class="faq-item reveal">
      <summary>${escapeHtml(item.q || item.question || "常見問題")}</summary>
      <div class="faq-item__body"><p>${escapeHtml(item.a || item.answer || "")}</p></div>
    </details>
  `).join("");
}

function renderContactPage() {
  const mapLinks = document.querySelectorAll("[data-map-url]");
  mapLinks.forEach(link => {
    if (SITE_DATA?.store?.mapUrl) link.href = SITE_DATA.store.mapUrl;
  });
}

function renderMobileCompareCards() {
  document.querySelectorAll(".compare-table, .purpose-table").forEach((table, tableIndex) => {
    const tableWrap = table.closest(".table-scroll, .purpose-table-wrap");
    let target = tableWrap?.nextElementSibling;
    if (!target || !target.classList.contains("mobile-compare-cards")) {
      target = document.createElement("div");
      target.className = "mobile-compare-cards";
      target.id = tableIndex === 0 ? "mobile-compare-cards" : `mobile-compare-cards-${tableIndex + 1}`;
      tableWrap?.insertAdjacentElement("afterend", target);
    }
    if (target.dataset.ready === "true") { tableWrap?.classList.add("mobile-compare-ready"); return; }

    const headerCells = Array.from(table.querySelectorAll("thead th")).map(cell => cell.textContent?.trim() || "");
    const rows = Array.from(table.querySelectorAll("tbody tr"));

    target.innerHTML = rows.map(row => {
      const cells = Array.from(row.children);
      const link = cells[0]?.querySelector("a");
      const name = link?.textContent?.trim() || cells[0]?.textContent?.trim() || "產品";
      const href = link?.getAttribute("href") || "products.html";

      const details = cells.slice(1).map((cell, index) => {
        const value = cell.textContent?.trim() || "";
        if (!value) return "";
        const label = headerCells[index + 1] || `項目${index + 1}`;
        return `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`;
      }).join("");

      return `
        <article class="mobile-compare-card">
          <h3>${escapeHtml(name)}</h3>
          <dl>${details}</dl>
          <a class="btn btn-outline" data-product-intro="1" aria-haspopup="dialog" href="${escapeAttribute(href)}">${escapeHtml(name)}｜查看介紹 →</a>
        </article>
      `;
    }).join("");
    target.dataset.ready = "true";
    tableWrap?.classList.add("mobile-compare-ready");
  });
}

function openProductModal(product, sourceElement) {
  const modal = document.getElementById("product-modal");
  const body = document.getElementById("product-modal-body");
  if (!modal || !body) return;

  lastFocusedElement = sourceElement || document.activeElement;
  // Bind the image safety layer to the selected catalog identity, never the body copy.
  modal.dataset.productId = String(product.id || "");
  const name = customerFacingProductName(product);
  const mediaAuthority = window.XJW_PRODUCT_MEDIA_AUTHORITY;
  const authorityMain = mediaAuthority?.mainImage?.(product.id) || "";
  const mainImage = authorityMain || product.image || product.gallery?.[0] || "images/logo.png";
  const spec = productDisplaySpec(product) || "請見正式產品資訊";
  const features = Array.isArray(product.features) ? [...new Set(product.features.filter(Boolean))].slice(0, 3) : [];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const versionAsset = value => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return `${raw}${raw.includes("?") ? "&" : "?"}v=${encodeURIComponent(UX_VERSION)}`;
  };
  const listMarkup = (items, fallback) => items.length
    ? `<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : `<p>${escapeHtml(fallback)}</p>`;

  body.innerHTML = `
    <header class="modal-intro">
      ${product.category === "休閒食品" ? "" : `<p class="eyebrow">${escapeHtml(product.brandType === "partner" ? (product.category || "其他商品") : (product.series || "仙加味"))}</p>`}
      <h2 id="product-modal-title">${escapeHtml(name)}</h2>
    </header>

    <div class="modal-gallery" aria-label="${escapeAttribute(name)}正式主圖">
      <figure class="modal-gallery__item">
        <img src="${escapeAttribute(versionAsset(mainImage))}" alt="${escapeAttribute(name)}正式主圖" loading="eager" decoding="async">
      </figure>
    </div>

    <div class="modal-preview">
      <p class="modal-preview__spec"><strong>規格：</strong>${escapeHtml(spec)}</p>
      ${product.description ? `<p>${escapeHtml(product.description)}</p>` : ''}
      ${features.length ? listMarkup(features, '') : ''}
      ${variants.length ? `<div class="modal-variant-links" aria-label="系列款式">${variants.map(item => `<span>${escapeHtml(item.name)}</span>`).join('')}</div>` : ''}
    </div>

    <div class="modal-actions">
      ${(product.page || product.detailPage) ? `<a class="btn btn-primary" data-product-page-direct="1" href="${escapeAttribute(product.page || product.detailPage)}">${escapeHtml(name)}｜完整商品資料 →</a>` : ""}
      ${product.informationOnly ? lineButton("LINE 商品與門市諮詢", `我想了解${name}的規格、包裝與門市資訊。`) : lineButton("LINE 詢問／下單", `我想了解${name}的規格、使用方式與購買配送。`)}
    </div>
  `;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("product-modal-close")?.focus({preventScroll:true});
}

function closeModal() {
  const modal = document.getElementById("product-modal");
  if (!modal) return;
  modal.classList.remove("show");
  delete modal.dataset.productId;
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  if (lastFocusedElement?.focus) lastFocusedElement.focus({preventScroll:true});
}

function openMenu() {
  const drawer = document.getElementById("menu-drawer");
  const button = document.getElementById("menu-btn");
  if (!drawer || drawer.classList.contains("open")) return;
  const panel = drawer.querySelector(".site-menu__panel");
  menuScrollY = window.scrollY || 0;
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  drawer.style.setProperty("left", "0", "important");
  drawer.style.setProperty("right", "0", "important");
  drawer.style.setProperty("width", "100vw", "important");
  drawer.style.setProperty("transform", "none", "important");
  drawer.style.setProperty("-webkit-transform", "none", "important");
  panel?.style.setProperty("right", "0", "important");
  panel?.style.setProperty("left", "auto", "important");
  panel?.style.setProperty("transform", "translate3d(0,0,0)", "important");
  panel?.style.setProperty("-webkit-transform", "translate3d(0,0,0)", "important");
  button?.setAttribute("aria-expanded", "true");
  document.body.classList.add("menu-open");
  document.body.style.position = "fixed";
  document.body.style.top = `-${menuScrollY}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.width = "100%";
  document.getElementById("menu-close")?.focus();
}

function closeMenu() {
  const drawer = document.getElementById("menu-drawer");
  const button = document.getElementById("menu-btn");
  const wasOpen = drawer?.classList.contains("open");
  const panel = drawer?.querySelector(".site-menu__panel");
  drawer?.classList.remove("open");
  drawer?.setAttribute("aria-hidden", "true");
  drawer?.style.removeProperty("left");
  drawer?.style.removeProperty("right");
  drawer?.style.removeProperty("width");
  drawer?.style.removeProperty("transform");
  drawer?.style.removeProperty("-webkit-transform");
  panel?.style.removeProperty("right");
  panel?.style.removeProperty("left");
  panel?.style.removeProperty("transform");
  panel?.style.removeProperty("-webkit-transform");
  button?.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-open");
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.right = "";
  document.body.style.width = "";
  if (wasOpen) {
    window.scrollTo(0, menuScrollY);
    // Return keyboard focus only when it was inside the closing drawer.
    if (drawer?.contains(document.activeElement)) button?.focus();
  }
}

function syncHeaderScrolledState() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 12);
}

function bindGlobalEvents() {
  syncHeaderScrolledState();
  document.addEventListener("click", event => {
    if (event.target.closest("#menu-btn")) {
      const open = document.getElementById("menu-drawer")?.classList.contains("open");
      open ? closeMenu() : openMenu();
      return;
    }

    if (event.target.closest("#menu-close") || event.target.closest('[data-close-menu="1"]') || event.target.closest(".site-menu__panel a")) {
      closeMenu();
    }

    if (event.target.closest("#product-modal-close") || event.target.closest('[data-close-modal="1"]')) {
      closeModal();
    }
  });

  document.addEventListener("keydown", event => {
    // Keep keyboard focus inside the open drawer or product dialog.
    if (event.key === "Tab") {
      const panel = document.querySelector("#product-modal.show .product-modal__panel")
        || document.querySelector("#menu-drawer.open .site-menu__panel");
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
        .filter(element => element.getClientRects().length && !element.hasAttribute("hidden"));
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.key !== "Escape") return;
    closeMenu();
    closeModal();
  });

  window.addEventListener("scroll", syncHeaderScrolledState, { passive: true });
}

function syncHeaderScrollState() {
  const header = document.getElementById("site-header");
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 8);
}

function renderFloatingLineCta() {
  const allowed = ["products", "product-detail", "choose", "combo", "dm"];
  const page = currentPageKey();
  if (!allowed.includes(page) || document.getElementById("floating-line-cta")) return;

  const link = document.createElement("a");
  link.id = "floating-line-cta";
  link.className = "floating-line-cta";
  link.href = buildLineAutoLink(pageLineMessage(page));
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-label", "LINE 詢問產品");
  link.innerHTML = '<span class="floating-line-cta__dot" aria-hidden="true">LINE</span><span>詢問產品</span>';
  document.body.appendChild(link);

  const footer = document.getElementById("site-footer");
  if (footer && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      const entry = entries[0];
      link.classList.toggle("is-hidden", Boolean(entry?.isIntersecting));
    }, { rootMargin: "0px 0px 80px 0px", threshold: 0.01 });
    observer.observe(footer);
  }
}

function initReveal() {
  const elements = Array.from(document.querySelectorAll(".reveal"));
  if (!elements.length) return;

  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    elements.forEach(element => element.classList.add("show"));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("show");
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -45px 0px", threshold: .04 });

  elements.forEach(element => observer.observe(element));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

window.openMenu = openMenu;
window.closeMenu = closeMenu;
window.closeModal = closeModal;
window.openProductModal = openProductModal;
window.buildLineAutoLink = buildLineAutoLink;
window.lineButton = lineButton;


