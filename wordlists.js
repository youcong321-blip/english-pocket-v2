/* Import/export helpers for personal vocabulary lists. */
(function(root){
  'use strict';
  function normalizeWord(value){
    return String(value==null?'':value).toLowerCase().trim()
      .replace(/^[^a-z0-9]+/,'').replace(/[^a-z0-9'-]+$/,'');
  }
  function exportData(list,words){
    return {
      app:'english-pocket-wordlist',
      formatVersion:1,
      name:String(list.name||'').slice(0,40),
      context:String(list.context||'').slice(0,80),
      exportedAt:new Date().toISOString(),
      words:(words||[]).map(w=>({word:String(w.word||''),meaning:String(w.meaning||'')}))
    };
  }
  function parseImport(raw,vocab){
    const source=String(raw==null?'':raw).replace(/^\uFEFF/,'').trim();
    if(!source)throw new Error('empty');
    let candidates=[];
    if(source[0]==='{'){
      let data;
      try{data=JSON.parse(source);}catch(e){throw new Error('invalid-json');}
      if(!data||data.app!=='english-pocket-wordlist'||data.formatVersion!==1||!Array.isArray(data.words))throw new Error('unsupported-format');
      candidates=data.words.map(item=>typeof item==='string'?item:item&&item.word);
    }else{
      candidates=source.split(/[\\s,;，；]+/);
    }
    const lookup=new Map((Array.isArray(vocab)?vocab:[]).map(w=>[normalizeWord(w.word),w.id]));
    const ids=[],unknown=[],seen=new Set();
    candidates.forEach(item=>{
      const token=normalizeWord(item);
      if(!token)return;
      const id=lookup.get(token);
      if(id===undefined){if(!unknown.includes(token))unknown.push(token);return;}
      if(!seen.has(id)){seen.add(id);ids.push(id);}
    });
    return {ids,unknown};
  }
  root.EnglishPocketWordlists={normalizeWord,exportData,parseImport};
})(typeof window!=='undefined'?window:globalThis);
