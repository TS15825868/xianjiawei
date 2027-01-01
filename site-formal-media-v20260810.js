(()=>{
const V='20260930-main-dm-v13';
const pathBase=location.pathname.includes('/xianjiawei/')?'/xianjiawei':'';
const LINE_TRIAL='https://line.me/R/oaMessage/%40762jybnm/?%E7%94%B3%E8%AB%8B%E8%A9%A6%E5%96%9D';
const HD_DM=Object.freeze({
 'guilu-gao':'/images/dm-final/01_guilu-gao-100g-dm.jpg',
 'guilu-drink-30':'/images/dm-final/02_guilu-drink-30cc-dm-official-v20260814.jpg',
 'guilu-drink-180':'/images/dm-final/03_guilu-drink-180cc-dm.jpg',
 'guilu-tangkuai':'/images/dm-final/05_guilu-tangkuai-75g-dm.jpg',
 'guilu-jiao':'/images/dm-final/06_guilu-jiao-600g-dm.jpg',
 'luerong-fen':'/images/dm-final/04_luerong-fen-75g-dm.jpg'
});
const replace=(img,path)=>{if(!path)return;const target=pathBase+path+(path.includes('?')?'&':'?')+'v='+V;let samePath=false;try{samePath=new URL(img.currentSrc||img.src||'',location.href).pathname===new URL(target,location.href).pathname;}catch{}if(!samePath)img.src=target;img.removeAttribute('srcset');img.style.objectFit='contain';img.style.objectPosition='center';img.style.width='100%';img.style.height='auto';img.style.maxWidth='100%';img.style.maxHeight='none';img.style.transform='none';img.removeAttribute('width');img.removeAttribute('height');};
function fixDmEntry(){
 if(document.body?.dataset?.page==='dm')return;
 document.querySelectorAll('a[href="dm.html"],a[href$="/dm.html"]').forEach(a=>a.remove());
}
function fixTrialLineEntries(){
 document.querySelectorAll('a[data-line-message],a[href*="lin.ee"],a[href*="line.me/R/oaMessage"]').forEach(a=>{
   const message=(a.dataset.lineMessage||'').trim();
   const visible=(a.textContent||'').trim().replace(/\s+/g,' ');
   // A mention of trial is not a request to apply: preserve general inquiries.
   const explicitMessage=/(?:^|[，,。；;])\s*(?:想|要)?申請\s*(?:龜鹿飲\s*30\s*cc\s*)?試喝(?:組)?[。！!]?$/i.test(message);
   const explicitLabel=/^(?:(?:加入|前往|開啟)?\s*(?:仙加味)?\s*(?:官方\s*)?LINE\s*(?:並\s*)?|親友介紹我來[・·]\s*)?申請\s*(?:龜鹿飲\s*30\s*cc\s*)?試喝(?:組)?$/i.test(visible);
   if(message?!explicitMessage:!explicitLabel)return;
   // Explicit source messages, including voluntary referrals, must not be erased.
   a.href=message?LINE_TRIAL.split('?')[0]+'?'+encodeURIComponent(message):LINE_TRIAL;
   a.target='_blank';
   a.rel='noopener noreferrer';
   a.dataset.trialDirectLine='true';
   if(!visible&&!a.getAttribute('aria-label')&&!a.getAttribute('aria-labelledby')){
     a.setAttribute('aria-label','開啟仙加味官方 LINE 並申請龜鹿飲30cc試喝組');
   }
 });
}
fixDmEntry();
fixTrialLineEntries();
fetch(pathBase+'/images/formal-display/manifest.json?v='+V,{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(m=>{
 if(m.dm){m.dm.version=V;m.dm.status='approved_high_resolution_jpeg';m.dm.paths={...(m.dm.paths||{}),...HD_DM};}
 window.XJWFormalCustomerMedia=m;
 document.documentElement.dataset.formalMediaRuntime=V;
 document.documentElement.dataset.formalMediaApprovalBatch=String(m.approval_batch||'');
 if(/\/dm\.html$/.test(location.pathname)){
  document.querySelectorAll('img').forEach(img=>{
   const box=img.closest('article,section,figure,div');
   const t=((img.alt||'')+' '+(box?.textContent||'')).replace(/\s+/g,' ');
   for(const [key,p] of Object.entries(m.products||{})){
    if(t.includes(p.name)||t.includes(p.spec)){
     const dm=HD_DM[key];
     if(dm)replace(img,dm);
     break;
    }
   }
  });
 }
 if(/\/trial\.html$/.test(location.pathname)){
   const showcase=document.querySelector('[data-trial-showcase="official"]');
   if(showcase){
     document.documentElement.dataset.trialMediaMode='component-v20260813';
     showcase.querySelectorAll('img').forEach(img=>{img.style.objectFit='contain';img.style.objectPosition='center';img.style.transform='none';});
   }
   fixTrialLineEntries();
 }
}).catch(()=>{});
})();
