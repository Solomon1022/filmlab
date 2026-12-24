/* FILMLAB · Fanroom photo archive picker — categorized collections + facets (photos, 写真, Hong Kong, Instagram, magazines) */
(function(){
  'use strict';
  if(window.ArchivePicker) return;
  const t=(key,vars)=>I18N.t(key,vars);
  const API='https://fanroom.sequflow.com/api/archive';
  const PROXY='https://fanroom.sequflow.com/api/archive-image?u=';
  let data=null, loading=null, dialog=null, pools=null;
  const STORE_KEY='filmlab-archive-picker-state-v1';
  let savedState={};
  try{ savedState=JSON.parse(localStorage.getItem(STORE_KEY)||'{}')||{}; }catch(e){}
  let collection=typeof savedState.collection==='string'?savedState.collection:'all';
  let year=typeof savedState.year==='string'?savedState.year:'';
  let shot=typeof savedState.shot==='string'?savedState.shot:'';
  let tag=typeof savedState.tag==='string'?savedState.tag:'';
  let sort=savedState.sort==='old'?'old':'new';
  let query=typeof savedState.query==='string'?savedState.query:'';
  let limit=Number(savedState.limit)>0?Number(savedState.limit):60;
  let filtered=[], busy=false, mode='select';
  let addedIds=new Set(Array.isArray(savedState.addedIds)?savedState.addedIds:[]);
  let selectedIds=new Set(Array.isArray(savedState.selectedIds)?savedState.selectedIds:[]);
  let batchMode=!!savedState.batchMode;
  let lastScroll=Number(savedState.scrollTop)||0;
  let scrollSaveTimer=0;
  let status={key:'archiveLoadingLibrary', vars:{}};
  function saveState(){
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify({collection, year, shot, tag, sort, query, limit, batchMode,
        addedIds:Array.from(addedIds), selectedIds:Array.from(selectedIds), scrollTop:lastScroll}));
    }catch(e){}
  }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function mediaUrl(u){ if(!u) return ''; return /^https?:/i.test(u)?u:('https://media.sequflow.com/'+String(u).replace(/^\/+/,'')); }
  function thumbOf(it){ return mediaUrl(it.thumb || it.u); }
  function setStatus(key, vars){ status={key, vars:vars||{}}; const st=document.getElementById('apStatus'); if(st) st.textContent=t(key, status.vars); }
  function refreshStatus(){ const st=document.getElementById('apStatus'); if(st) st.textContent=t(status.key, status.vars); }
  function load(){
    if(data) return Promise.resolve(data);
    if(loading) return loading;
    loading=fetch(API,{cache:'force-cache'}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(d=>{ data=d; pools=null; return d; });
    return loading;
  }
  function normalizeHK(){
    const D=window.HK_DATA; if(!D) return [];
    const out=[];
    (D.groups||[]).forEach(g=>{
      (g.items||[]).forEach(it=>{
        const nm=(it.file||it.id||'').replace(/\.[^.]+$/,'');
        out.push({ i:it.id, y:(it.date?String(it.date).slice(0,4):'2025'), n:'香港 · '+g.label+' · '+(it.caption||nm), s:g.label, c:t('archiveHongKong'), t:[g.label,'香港',it.platform].filter(Boolean), w:it.w, h:it.h, u:it.view||it.orig||it.grid||it.thumb, thumb:it.thumb||it.grid||it.view, _src:'hk', _date:it.date||D.dateRange||'' });
      });
    });
    return out;
  }
  function normalizeIG(){
    const D=window.IG_DATA; if(!D) return [];
    const typeMap={carousel:'轮播', image:'图片', reel:'Reels'};
    const out=[];
    (D.posts||[]).forEach(post=>{
      const date=String(post.takenAt||'').slice(0,10), yy=date.slice(0,4);
      let n=0;
      (post.slides||[]).forEach((sl,si)=>{
        if(sl.kind!=='image' || !sl.file) return;
        n++;
        out.push({ i:'ig:'+post.code+':'+(si+1), y:yy, n:'Instagram · '+(post.caption||post.code)+' · '+n, s:typeMap[post.type]||post.type||'Instagram', c:'Instagram', t:['Instagram',typeMap[post.type]||post.type].filter(Boolean), w:sl.w||720, h:sl.h||960, u:sl.file, thumb:sl.file, _src:'ig', _date:date, _ts:post.ts||0 });
      });
    });
    return out;
  }
  function buildPools(){
    const photos=(data.photos||[]), mags=(data.magazines||[]);
    const hk=normalizeHK(), ig=normalizeIG();
    const catCounts={};
    photos.forEach(p=>{ const c=p.c||''; catCounts[c]=(catCounts[c]||0)+1; });
    const cats=Object.keys(catCounts).sort((a,b)=>catCounts[b]-catCounts[a]||a.localeCompare(b,'zh'));
    const cols=[];
    cols.push({id:'all',label:t('archiveAllPhotos'),count:photos.length,items:photos,group:'featured'});
    if(catCounts['写真']) cols.push({id:'cat:写真',label:'写真',count:catCounts['写真'],items:photos.filter(p=>(p.c||'')==='写真'),group:'featured'});
    cols.push({id:'hk',label:t('archiveHongKong'),count:hk.length,items:hk,group:'featured'});
    cols.push({id:'ig',label:t('archiveInstagramPhotos'),count:ig.length,items:ig,group:'featured'});
    cats.forEach(c=>{ if(c==='写真') return; cols.push({id:'cat:'+c,label:c||t('archiveUncategorized'),count:catCounts[c],items:photos.filter(p=>(p.c||'')===c),group:'cat'}); });
    cols.push({id:'mag',label:t('archiveMagazineScans'),count:mags.length,items:mags,group:'mag'});
    const byId={}, itemById={}; cols.forEach(c=>{ byId[c.id]=c; (c.items||[]).forEach(it=>{ itemById[it.i]=it; }); }); pools={cols,byId,itemById};
    if(!byId[collection]) collection='all';
    return pools;
  }
  function current(){ return (pools && (pools.byId[collection]||pools.byId.all)) || {items:[]}; }
  function sortVal(x){ if(x._ts) return x._ts; const y=parseFloat(x.y); return isFinite(y)?y*1e9:0; }
  function applyFilters(){
    let arr=(current().items||[]).slice();
    if(year) arr=arr.filter(x=>String(x.y||'')===year);
    if(shot) arr=arr.filter(x=>String(x.s||'')===shot);
    if(tag) arr=arr.filter(x=>(x.t||[]).indexOf(tag)>=0);
    const q=query.trim().toLowerCase();
    if(q){
      const bits=q.split(/\s+/);
      arr=arr.filter(x=>{ const hay=((x.y||'')+' '+x.n+' '+(x.t||[]).join(' ')+' '+(x.c||'')+' '+(x.s||'')).toLowerCase(); return bits.every(b=>hay.indexOf(b)>=0); });
    }
    if(sort==='old') arr.sort((a,b)=>sortVal(a)-sortVal(b)); else arr.sort((a,b)=>sortVal(b)-sortVal(a));
    return arr;
  }
  function setCollection(id){
    if(!pools || !pools.byId[id]) return;
    collection=id; year=''; shot=''; tag=''; limit=60; lastScroll=0;
    syncFacetOptions(); render();
    const g=document.getElementById('apGrid'); if(g) g.scrollTop=0;
  }
  function syncFacetOptions(){
    if(!pools) return;
    const base=current().items||[];
    const yc={}, sc={}, tc={};
    base.forEach(x=>{ if(x.y) yc[x.y]=(yc[x.y]||0)+1; if(x.s) sc[x.s]=(sc[x.s]||0)+1; (x.t||[]).forEach(w=>{ if(w) tc[w]=(tc[w]||0)+1; }); });
    const ys=Object.keys(yc).sort((a,b)=>b.localeCompare(a));
    const ss=Object.keys(sc).sort((a,b)=>sc[b]-sc[a]);
    if(year && !yc[year]) year='';
    if(shot && !sc[shot]) shot='';
    if(tag && !tc[tag]) tag='';
    const ye=document.getElementById('apYear'); if(ye){ let h='<option value="">'+esc(t('archiveAllYears'))+'</option>'; ys.forEach(y=>{ h+='<option value="'+esc(y)+'"'+(y===year?' selected':'')+'>'+esc(y)+' ('+yc[y]+')</option>'; }); ye.innerHTML=h; }
    const se=document.getElementById('apShot'); if(se){ let h='<option value="">'+esc(t('archiveAllShots'))+'</option>'; ss.forEach(s=>{ h+='<option value="'+esc(s)+'"'+(s===shot?' selected':'')+'>'+esc(s)+' ('+sc[s]+')</option>'; }); se.innerHTML=h; }
    const so=document.getElementById('apSort'); if(so){ so.innerHTML='<option value="new">'+esc(t('archiveSortNew'))+'</option><option value="old">'+esc(t('archiveSortOld'))+'</option>'; so.value=sort; }
    const top=Object.keys(tc).sort((a,b)=>tc[b]-tc[a]).slice(0,18);
    const tb=document.getElementById('apTags');
    if(tb){ tb.innerHTML=top.map(w=>'<button type="button" class="ap-tag'+(w===tag?' sel':'')+'" data-aptag="'+esc(w)+'">'+esc(w)+' <span>'+tc[w]+'</span></button>').join(''); tb.hidden=top.length===0; }
  }
  function renderSide(){
    const side=document.getElementById('apSide'); if(!side||!pools) return;
    const labels={featured:t('archiveFeatured'),cat:t('archiveCategories'),mag:t('archiveMagazines')};
    let html='';
    ['featured','cat','mag'].forEach(g=>{
      const items=pools.cols.filter(c=>c.group===g); if(!items.length) return;
      html+='<div class="ap-side-title">'+esc(labels[g])+'</div>';
      items.forEach(c=>{ html+='<button type="button" class="ap-col'+(c.id===collection?' sel':'')+'" data-apcol="'+esc(c.id)+'"><span>'+esc(c.label)+'</span><em>'+c.count+'</em></button>'; });
    });
    side.innerHTML=html;
  }
  function render(){
    if(!data) return;
    if(!pools) buildPools();
    filtered=applyFilters();
    renderSide();
    const grid=document.getElementById('apGrid'), more=document.getElementById('apMore');
    if(grid){
      if(!filtered.length) grid.innerHTML='<div class="ap-empty">'+esc(t('archiveNoResults'))+'</div>';
      else grid.innerHTML=filtered.slice(0,limit).map((x,i)=>{
        const sub=[x.y||'',x.s||'',x.c||''].filter(Boolean).join(' · ');
        const sel=selectedIds.has(x.i);
        return '<div class="ap-cell"><button type="button" class="ap-item'+(sel?' is-selected':'')+'" data-idx="'+i+'" title="'+esc(x.n)+'" aria-pressed="'+(sel?'true':'false')+'"><img loading="lazy" decoding="async" src="'+esc(thumbOf(x))+'" alt=""><span class="ap-check" aria-hidden="true">✓</span><span class="ap-name">'+esc(x.n)+'</span><span class="ap-sub">'+esc(sub)+'</span></button><button type="button" class="ap-plus'+(addedIds.has(x.i)?' added':'')+'" data-apadd="'+i+'" title="'+esc(t('archiveAddToLibrary'))+'" aria-label="'+esc(t('archiveAddToLibrary'))+'">'+(addedIds.has(x.i)?'✓':'＋')+'</button></div>';
      }).join('');
    }
    if(more) more.hidden=filtered.length<=limit;
    const st=document.getElementById('apStatus');
    if(st){ st.textContent = I18N.lang==='zh' ? (mode==='add' ? ('筛选出 '+filtered.length+' 张 · 点一张加入本地图库') : ('筛选出 '+filtered.length+' 张 · 点一张载入并加入本地图库')) : (mode==='add' ? ('Results: '+filtered.length+' photos · Click one to add it to your local library') : ('Results: '+filtered.length+' photos · Click one to load and add it to your local library')); }
    updateBatchUI();
    saveState();
  }
  async function fileFromItem(it){
    const r=await fetch(PROXY+encodeURIComponent(mediaUrl(it.u)));
    if(!r.ok) throw new Error('HTTP '+r.status);
    const blob=await r.blob();
    return new File([blob], 'archive-'+String(it.i).replace(/[^\w.-]+/g,'_')+'.'+(blob.type==='image/jpeg'?'jpg':'webp'), {type:blob.type||'image/webp'});
  }
  async function addOnly(idx){
    if(busy) return; const it=filtered[idx]; if(!it) return;
    if(addedIds.has(it.i)){ setStatus('archiveAlreadyAdded'); return; }
    busy=true; setStatus('archiveAdding');
    try{
      const file=await fileFromItem(it);
      if(window.Library && Library.addFiles) await Library.addFiles([file]);
      else throw new Error('Library unavailable');
      addedIds.add(it.i); render();
    }catch(err){ setStatus('archiveAddFailed', { msg:(err&&err.message)||String(err) }); }
    finally{ busy=false; }
  }
  async function pick(idx){
    if(mode==='add'){ return addOnly(idx); }
    if(busy) return; const it=filtered[idx]; if(!it) return; busy=true;
    setStatus('archiveLoadingPhoto');
    try{
      const file=await fileFromItem(it);
      if(window.Library && Library.addFiles){ try{ await Library.addFiles([file]); addedIds.add(it.i); }catch(e){} }
      const ae=document.getElementById('view-editor')?.dataset.edtheme;
      if(ae==='instagram' && window.InstagramTheme && window.InstagramTheme.loadFile){ window.InstagramTheme.loadFile(file); }
      else if(ae==='template' && window.TemplateTheme){ window.TemplateTheme.addPhoto(file); }
      else if(window.Editor){ await Editor.loadFile(file); }
      close();
    }catch(err){ setStatus('archiveLoadFailed', { msg:(err&&err.message)||String(err) }); }
    finally{ busy=false; }
  }
  function syncSelectionMarks(){
    if(!dialog) return;
    dialog.classList.toggle('is-batch', batchMode);
    const items=dialog.querySelectorAll('#apGrid .ap-item');
    for(let i=0;i<items.length;i++){
      const x=filtered[i]; if(!x) continue;
      const sel=selectedIds.has(x.i);
      items[i].classList.toggle('is-selected', sel);
      items[i].setAttribute('aria-pressed', sel?'true':'false');
    }
  }
  function updateBatchUI(){
    if(!dialog) return;
    dialog.classList.toggle('is-batch', batchMode);
    const toggle=dialog.querySelector('#apBatchToggle');
    if(toggle){ toggle.textContent=t(batchMode?'archiveBatchExit':'archiveBatchSelect'); toggle.setAttribute('aria-pressed', String(batchMode)); toggle.disabled=busy; }
    const bar=dialog.querySelector('#apBatchbar'); if(!bar) return;
    bar.hidden=!batchMode;
    const count=dialog.querySelector('#apBatchCount'); if(count) count.textContent=t('archiveBatchSelected',{n:selectedIds.size});
    const all=dialog.querySelector('#apBatchAll'); if(all){ all.textContent=t('archiveBatchSelectShown'); all.disabled=busy||!filtered.length; }
    const clear=dialog.querySelector('#apBatchClear'); if(clear){ clear.textContent=t('archiveBatchClear'); clear.disabled=busy||!selectedIds.size; }
    const exit=dialog.querySelector('#apBatchExit'); if(exit){ exit.textContent=t('archiveBatchExit'); exit.disabled=busy; }
    const add=dialog.querySelector('#apBatchAdd');
    if(add){ add.disabled=busy||!selectedIds.size; add.textContent=t('archiveBatchAdd',{n:selectedIds.size}); }
  }
  function toggleBatchMode(){
    if(busy) return;
    batchMode=!batchMode;
    updateBatchUI(); syncSelectionMarks(); saveState();
  }
  function toggleSelectedByIdx(idx){
    const x=filtered[idx]; if(!x) return;
    if(selectedIds.has(x.i)) selectedIds.delete(x.i); else selectedIds.add(x.i);
    syncSelectionMarks(); updateBatchUI(); saveState();
  }
  function selectAllShown(){
    const view=filtered.slice(0,limit); if(!view.length) return;
    const all=view.every(x=>selectedIds.has(x.i));
    view.forEach(x=>{ if(all) selectedIds.delete(x.i); else selectedIds.add(x.i); });
    syncSelectionMarks(); updateBatchUI(); saveState();
  }
  function clearSelected(){
    selectedIds.clear(); syncSelectionMarks(); updateBatchUI(); saveState();
  }
  async function addSelectedToLibrary(){
    if(busy) return;
    const chosen=Array.from(selectedIds).map(id=>pools && pools.itemById ? pools.itemById[id] : null).filter(Boolean);
    if(!chosen.length) return;
    const pending=chosen.filter(x=>!addedIds.has(x.i));
    if(!pending.length){ setStatus('archiveBatchAlreadyAdded'); Util.toast(t('archiveBatchAlreadyAdded')); return; }
    busy=true; setStatus('archiveBatchAdding'); updateBatchUI();
    try{
      const files=[];
      for(let i=0;i<pending.length;i++){
        const st=document.getElementById('apStatus'); if(st) st.textContent=t('archiveBatchAdding')+' ('+(i+1)+'/'+pending.length+')';
        const file=await fileFromItem(pending[i]);
        files.push(file);
        await new Promise(r=>setTimeout(r,0));
      }
      if(window.Library && Library.addFiles) await Library.addFiles(files);
      else throw new Error('Library unavailable');
      pending.forEach(x=>addedIds.add(x.i));
      selectedIds.clear(); batchMode=false; busy=false;
      render(); saveState();
      if(window.Util && Util.toast) Util.toast(t('archiveBatchAdded',{n:files.length}));
    }catch(err){
      busy=false; updateBatchUI(); setStatus('archiveAddFailed',{msg:(err&&err.message)||String(err)});
    }
  }
  function close(){ if(dialog && dialog.open) dialog.close(); }
  function injectStyle(){
    if(document.getElementById('archive-picker-style')) return;
    const st=document.createElement('style'); st.id='archive-picker-style';
    st.textContent = [
      'dialog.ap{width:min(1180px,97vw);height:min(92vh,880px);max-height:92vh;margin:auto;inset:0;padding:0;border:1px solid var(--line,#d6cbb7);border-radius:12px;background:var(--paper,#f4f0e7);color:var(--ink,#211c18);box-shadow:0 24px 80px rgba(0,0,0,.35)}',
      'dialog.ap::backdrop{background:rgba(20,18,15,.55)}',
      '.ap-panel{display:flex;flex-direction:column;height:100%;padding:16px 18px}.ap-panel *{box-sizing:border-box}',
      '.ap-head{display:flex;align-items:center;gap:10px}.ap-titles{display:flex;flex-direction:column;min-width:150px}.ap-eyebrow{font:600 9px var(--mono,monospace);letter-spacing:.16em;color:var(--red,#a8442f)}.ap-head h3{margin:1px 0 0;font-size:20px;line-height:1.2;flex:1}',
      '.ap-search{flex:1;min-width:150px;padding:7px 10px;border:1px solid var(--line,#d6cbb7);border-radius:6px;background:var(--card,#fff);color:inherit;font:inherit}',
      '.ap-close{border:0;background:transparent;color:inherit;font-size:24px;cursor:pointer;padding:0 4px}',
      '.ap-layout{display:grid;grid-template-columns:200px minmax(0,1fr);gap:16px;flex:1;min-height:0;margin-top:10px}',
      '.ap-side{overflow:auto;border-right:1px solid var(--line,#d6cbb7);padding-right:10px;display:flex;flex-direction:column;gap:3px;scrollbar-width:thin}',
      '.ap-side-title{margin:8px 5px 2px;font:600 9px var(--mono,monospace);letter-spacing:.1em;color:var(--red,#a8442f);text-transform:uppercase}.ap-side-title:first-child{margin-top:0}',
      '.ap-col{display:flex;justify-content:space-between;align-items:center;gap:8px;border:1px solid transparent;border-radius:6px;background:transparent;padding:5px 7px;color:var(--ink-soft,#5f574f);font:600 11px "Noto Sans SC",system-ui,sans-serif;text-align:left;cursor:pointer;line-height:1.3}',
      '.ap-col:hover{border-color:var(--line,#d6cbb7);color:var(--ink,#211c18)}.ap-col.sel{border-color:var(--ink,#211c18);background:var(--ink,#211c18);color:var(--paper,#f4f0e7)}.ap-col em{font-style:normal;font-family:var(--mono,monospace);font-size:9px;opacity:.65;white-space:nowrap}',
      '.ap-content{display:flex;flex-direction:column;min-width:0;min-height:0}',
      '.ap-filterbar{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;padding:0 0 7px}',
      '.ap-filterbar label{display:flex;flex-direction:column;gap:3px;font:600 9px var(--mono,monospace);letter-spacing:.05em;color:var(--ink-soft,#5f574f)}',
      '.ap-filterbar select{border:1px solid var(--line,#d6cbb7);background:var(--card,#fff);border-radius:6px;padding:4px 6px;font-size:11px;color:var(--ink,#211c18);max-width:200px}',
      '.ap-clear{border:1px solid var(--line,#d6cbb7);background:transparent;border-radius:999px;padding:5px 11px;font-size:10.5px;color:var(--ink-soft,#5f574f);cursor:pointer}.ap-clear:hover{border-color:var(--red,#a8442f);color:var(--red,#a8442f)}',
      '.ap-tagbar{display:flex;flex-wrap:wrap;gap:5px;padding:0 0 6px}.ap-tagbar[hidden]{display:none}',
      '.ap-tag{border:1px solid var(--line,#d6cbb7);border-radius:999px;background:transparent;padding:3px 8px;font-size:10px;color:var(--ink-soft,#5f574f);cursor:pointer}.ap-tag span{opacity:.55;font-size:8px}.ap-tag:hover{border-color:var(--red,#a8442f);color:var(--red,#a8442f)}.ap-tag.sel{background:var(--red,#a8442f);border-color:var(--red,#a8442f);color:#fff8ee}',
      '.ap-status{font-size:11px;color:var(--ink-soft,#5f574f);padding:4px 2px 8px}',
      '.ap-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:8px;padding:0 2px 8px;align-content:start}',
      '.ap-cell{position:relative;min-width:0;display:flex}.ap-cell .ap-item{flex:1 1 auto;width:100%}',
      '.ap-plus{position:absolute;top:7px;right:7px;z-index:2;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:1px solid rgba(255,255,255,.65);border-radius:50%;padding:0;background:rgba(24,20,16,.7);color:#fff8ed;font:400 19px/1 Arial,sans-serif;cursor:pointer}',
      '.ap-plus:hover{background:var(--red,#a8442f);border-color:var(--red,#a8442f)}.ap-plus.added{background:var(--red,#a8442f);border-color:var(--red,#a8442f)}',
      '.ap-item{display:flex;flex-direction:column;gap:3px;min-width:0;border:1px solid var(--line,#d6cbb7);border-radius:8px;background:var(--card,#fff);color:inherit;padding:4px;cursor:pointer;text-align:left;font-family:inherit}',
      '.ap-item:hover{border-color:var(--red,#a8442f)}.ap-item img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:5px;background:#ddd}',
      '.ap-name{font-size:10px;line-height:1.35;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.ap-sub{font-size:9px;line-height:1.35;color:var(--ink-soft,#5f574f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ap-empty{grid-column:1/-1;padding:40px 10px;text-align:center;color:var(--ink-soft,#5f574f);font-size:12px}',
      '.ap-more{display:block;margin:2px auto 0;padding:7px 18px;border:1px solid var(--line,#d6cbb7);border-radius:999px;background:transparent;color:inherit;cursor:pointer}.ap-more[hidden]{display:none}',
      '@media (max-width:760px){dialog.ap{width:97vw;height:94vh}.ap-layout{display:flex;flex-direction:column;gap:8px;overflow:hidden}.ap-side{flex:none;flex-direction:row;flex-wrap:nowrap;overflow-x:auto;border-right:0;border-bottom:1px solid var(--line,#d6cbb7);padding:0 0 8px;max-height:84px}.ap-side-title{display:none}.ap-col{flex:0 0 auto}.ap-content{flex:1;min-height:0}}'
    ].join('\n');
    st.textContent += '\n' + ['.ap-batch-toggle{border:1px solid var(--line,#d6cbb7);border-radius:999px;background:transparent;padding:6px 10px;font-size:11px;color:inherit;cursor:pointer;white-space:nowrap}',
      '.ap-batch-toggle[aria-pressed="true"]{background:var(--red,#a8442f);border-color:var(--red,#a8442f);color:#fff}',
      '.ap-item{position:relative}',
      '.ap-check{display:none;position:absolute;left:7px;top:7px;z-index:3;width:24px;height:24px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(24,20,16,.46);color:#fff;font-size:14px;font-weight:700;line-height:20px;text-align:center}',
      'dialog.ap.is-batch .ap-check{display:block}',
      'dialog.ap.is-batch .ap-item.is-selected{border-color:var(--red,#a8442f);box-shadow:0 0 0 2px var(--red,#a8442f) inset}',
      'dialog.ap.is-batch .ap-item.is-selected .ap-check{background:var(--red,#a8442f);border-color:var(--red,#a8442f)}',
      'dialog.ap.is-batch .ap-plus{display:none}',
      'dialog.ap.is-batch .ap-item img{opacity:.84}',
      '.ap-batchbar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;border-top:1px solid var(--line,#d6cbb7);margin-top:6px;padding-top:9px;flex:none}',
      '.ap-batchbar[hidden]{display:none!important}',
      '.ap-batch-count{font-size:12px;font-weight:700;margin-right:auto}',
      '.ap-batch-btn{border:1px solid var(--line,#d6cbb7);border-radius:999px;background:transparent;padding:6px 10px;font-size:11px;color:inherit;cursor:pointer;white-space:nowrap}',
      '.ap-batch-btn:disabled{opacity:.4;cursor:default}',
      '.ap-batch-add{background:var(--red,#a8442f);border-color:var(--red,#a8442f);color:#fff;font-weight:700}',
      '@media (max-width:760px){.ap-titles{min-width:0;flex:0 0 auto}.ap-head h3{font-size:17px;white-space:nowrap}.ap-head{gap:6px}.ap-search{min-width:0;flex:1 1 60px}.ap-close{flex:none;font-size:22px}.ap-batch-toggle{padding:5px 8px;font-size:10px}.ap-batch-count{flex:1 1 100%}.ap-batchbar{gap:6px}.ap-batch-btn{padding:6px 8px;font-size:10.5px}}'].join('\n');
    document.head.appendChild(st);
  }
  function ensureDialog(){
    if(dialog) return dialog;
    injectStyle();
    dialog=document.createElement('dialog'); dialog.className='ap'; dialog.id='archivePicker';
    dialog.innerHTML='<div class="ap-panel"><div class="ap-head"><div class="ap-titles"><span class="ap-eyebrow">FANROOM / ARCHIVE</span><h3 id="apTitle"></h3></div><input class="ap-search" id="apSearch" type="search"><button type="button" class="ap-batch-toggle" id="apBatchToggle" aria-pressed="false"></button><button type="button" class="ap-close" data-apclose aria-label="Close">×</button></div><div class="ap-layout"><aside class="ap-side" id="apSide"></aside><div class="ap-content"><div class="ap-filterbar"><label><span data-aplabel="year"></span><select id="apYear"></select></label><label><span data-aplabel="shot"></span><select id="apShot"></select></label><label><span data-aplabel="sort"></span><select id="apSort"></select></label><button type="button" class="ap-clear" id="apClear"></button></div><div class="ap-tagbar" id="apTags"></div><div class="ap-status" id="apStatus" role="status"></div><div class="ap-grid" id="apGrid"></div><button type="button" class="ap-more" id="apMore" hidden></button></div></div><div class="ap-batchbar" id="apBatchbar" hidden><span class="ap-batch-count" id="apBatchCount"></span><button type="button" class="ap-batch-btn" id="apBatchAll"></button><button type="button" class="ap-batch-btn" id="apBatchClear"></button><button type="button" class="ap-batch-btn" id="apBatchExit"></button><button type="button" class="ap-batch-btn ap-batch-add" id="apBatchAdd"></button></div></div>';
    document.body.appendChild(dialog);
    localizeDialog();
    const scrollGrid=document.getElementById('apGrid');
    if(scrollGrid) scrollGrid.addEventListener('scroll', function(){ lastScroll=scrollGrid.scrollTop; clearTimeout(scrollSaveTimer); scrollSaveTimer=setTimeout(saveState,120); }, {passive:true});
    dialog.addEventListener('close', function(){ if(scrollGrid) lastScroll=scrollGrid.scrollTop; saveState(); });
    dialog.addEventListener('click', e=>{
      if(e.target===dialog){ close(); return; }
      if(e.target.closest('[data-apclose]')){ close(); return; }
      if(e.target.closest('#apBatchToggle')){ toggleBatchMode(); return; }
      if(e.target.closest('#apBatchExit')){ batchMode=false; updateBatchUI(); syncSelectionMarks(); saveState(); return; }
      if(e.target.closest('#apBatchAll')){ selectAllShown(); return; }
      if(e.target.closest('#apBatchClear')){ clearSelected(); return; }
      if(e.target.closest('#apBatchAdd')){ addSelectedToLibrary(); return; }
      const col=e.target.closest('[data-apcol]'); if(col){ setCollection(col.dataset.apcol); return; }
      const tg=e.target.closest('[data-aptag]'); if(tg){ tag=(tag===tg.dataset.aptag?'':tg.dataset.aptag); limit=60; syncFacetOptions(); render(); return; }
      if(e.target.closest('#apClear')){ year=''; shot=''; tag=''; query=''; sort='new'; limit=60; const s=document.getElementById('apSearch'); if(s)s.value=''; syncFacetOptions(); render(); return; }
      if(e.target.closest('#apMore')){ limit+=60; render(); return; }
      const addb=e.target.closest('[data-apadd]'); if(addb){ if(batchMode) return; addOnly(+addb.dataset.apadd); return; }
      const it=e.target.closest('.ap-item'); if(it){ if(batchMode) toggleSelectedByIdx(+it.dataset.idx); else pick(+it.dataset.idx); }
    });
    dialog.addEventListener('change', e=>{
      const id=e.target && e.target.id;
      if(id==='apYear'){ year=e.target.value; limit=60; render(); }
      else if(id==='apShot'){ shot=e.target.value; limit=60; render(); }
      else if(id==='apSort'){ sort=e.target.value; limit=60; render(); }
    });
    dialog.addEventListener('input', e=>{ if(e.target.id==='apSearch'){ query=e.target.value; limit=60; render(); } });
    dialog.addEventListener('cancel', e=>{ e.preventDefault(); close(); });
    return dialog;
  }
  function $(s){ return document.querySelector(s); }
  function localizeDialog(){
    if(!dialog) return;
    const title=dialog.querySelector('#apTitle'); if(title) title.textContent=t('archiveTitle');
    const closeBtn=dialog.querySelector('[data-apclose]'); if(closeBtn) closeBtn.setAttribute('aria-label', t('close'));
    const search=dialog.querySelector('#apSearch'); if(search) search.setAttribute('placeholder', t('archiveSearchPlaceholder'));
    const more=dialog.querySelector('#apMore'); if(more) more.textContent=t('archiveLoadMore');
    const labs={year:t('archiveFilterYear'),shot:t('archiveFilterShot'),sort:t('archiveFilterSort')};
    dialog.querySelectorAll('[data-aplabel]').forEach(el=>{ el.textContent=labs[el.dataset.aplabel]||''; });
    const clear=dialog.querySelector('#apClear'); if(clear) clear.textContent=t('archiveClearFilters');
    updateBatchUI();
  }
  async function open(opts){
    mode=(opts && opts.mode==='add') ? 'add' : 'select';
    ensureDialog(); localizeDialog(); setStatus('archiveLoadingLibrary');
    const searchInput=document.getElementById('apSearch'); if(searchInput) searchInput.value=query;
    if(!dialog.open) dialog.showModal();
    updateBatchUI();
    try{ await load(); buildPools(); syncFacetOptions(); render(); requestAnimationFrame(function(){ const g=document.getElementById('apGrid'); if(g) g.scrollTop=lastScroll; }); }catch(err){ setStatus('archiveLibraryFailed', { msg:(err&&err.message)||String(err) }); }
  }
  document.addEventListener('click', function(e){ const b=e.target.closest && e.target.closest('[data-action="archive-pick"]'); if(b){ e.preventDefault(); open(); } });
  document.addEventListener('filmlab:language', function(){
    if(!dialog) return;
    localizeDialog();
    if(dialog.open){ if(data){ buildPools(); syncFacetOptions(); render(); } else refreshStatus(); }
  });
  window.addEventListener('beforeunload', saveState);
  window.ArchivePicker={open,close};
})();