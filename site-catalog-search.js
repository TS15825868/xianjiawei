/* Shared local public catalog search. Canonical units only for search, never alter displayed data. */
(function(root){
  "use strict";
  function canonical(value){
    return String(value||"").normalize("NFKC").toLowerCase()
      .replace(/龟鹿/g,"龜鹿").replace(/龜鹿高/g,"龜鹿膏").replace(/鹿容粉/g,"鹿茸粉")
      .replace(/(\d+)\s*(?:毫升|ml|cc)(?![a-z])/g,"$1cc")
      .replace(/(\d)\s+(?=g\b)/g,"$1");
  }
  function textKey(value){return canonical(value).replace(/[\s／/｜|・×，、。-]+/g,"");}
  function terms(value){return canonical(value).trim().split(/\s+/).map(textKey).filter(Boolean);}
  function match(text,queryTerms){
    const normalized=textKey(text);
    return queryTerms.every(term=>{
      // A capacity term beginning with a number may not be a suffix of another number.
      if(/^\d+cc/.test(term)){
        const escaped=term.replace(/[.*+?^$\{\}()|\[\]\\]/g,"\\$&");
        return new RegExp("(^|[^0-9])"+escaped+(term.endsWith("cc")?"(?![a-z0-9])":"")).test(normalized);
      }
      return normalized.includes(term);
    });
  }
  const api=Object.freeze({canonical,textKey,terms,match});
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.XJW_CATALOG_SEARCH=api;
})(typeof globalThis!=="undefined"?globalThis:this);
