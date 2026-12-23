/* FILMLAB · Fanroom public photo archive picker (photos + magazine) */
(function(){
  'use strict';
  if(window.ArchivePicker) return;
  const t=(key,vars)=>I18N.t(key,vars);
  const API='https://fanroom.sequflow.com/api/archive';
  const PROXY='https://fanroom.sequflow.com/api/archive-image?u=';
  let data=null, loading=null, dialog=null, kind='photos', query='', limit=60, filtered=[], busy=false;
  let status={key:'archiveLoadingLibrary', vars:{}};
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function mediaUrl(u){ if(!u) return ''; return /^https?:/i.test(u)?u:('https://media.sequflow.com/'+String(u).replace(/^\/+/,'')); }
  function thumbOf(it){ return mediaUrl(it.thumb || it.u); }
  function setStatus(key, vars){ status={key, vars:vars||{}}; const st=document.getElementById('apStatus'); if(st) st.textContent=t(key, status.vars); }
  function refreshStatus(){ const st=document.getElementById('apStatus'); if(st) st.textContent=t(status.key, status.vars); }
  function kindLabel(){ return kind==='photos' ? t('archivePhotos') : t('archiveMagazines'); }
  function load(){
    if(data) return Promise.resolve(data);
    if(loading) return loading;
    loading=fetch(API,{cache:'force-cache'}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(d=>{ data=d; return d; });
    return loading;
  }
  function injectStyle(){
    if(document.getElementById('archive-picker-style')) return;
    const st=document.createElement('style'); st.id='archive-picker-style';
    st.textContent='dialog.ap{width:min(1100px,96vw);max-height:90vh;padding:0;border:1px solid var(--line,#d6cbb7);border-radius:12px;background:var(--paper,#f4f0e7);color:var(--ink,#211c18);box-shadow:0 24px 80px rgba(0,0,0,.35)}dialog.ap::backdrop{background:rgba(20,18,15,.55)}.ap-panel{display:flex;flex-direction:column;max-height:90vh;padding:16px 18px}.ap-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ap-head h3{margin:0;font-size:20px;flex:1}.ap-tabs{display:flex;gap:6px}.ap-tabs button,.ap-kind button{border:1px solid var(--line,#d6cbb7);background:transparent;color:inherit;border-radius:999px;padding:6px 12px;cursor:pointer;font-size:12px}.ap-tabs button.sel{background:var(--ink,#211c18);color:var(--paper,#f4f0e7)}.ap-search{flex:1;min-width:180px;padding:7px 10px;border:1px solid var(--line,#d6cbb7);border-radius:6px;background:var(--card,#fff);color:inherit;font:inherit}.ap-status{font-size:12px;color:var(--ink-soft,#5f574f);padding:8px 2px}.ap-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:8px;padding:4px 2px 8px}.ap-item{display:flex;flex-direction:column;gap:4px;min-width:0;border:1px solid var(--line,#d6cbb7);border-radius:6px;background:var(--card,#fff);color:inherit;padding:4px;cursor:pointer;text-align:left}.ap-item:hover{border-color:var(--red,#a8442f)}.ap-item img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:4px;background:#ddd}.ap-item span{font-size:10px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ap-more{display:block;margin:2px auto 0;padding:7px 18px;border:1px solid var(--line,#d6cbb7);border-radius:999px;background:transparent;color:inherit;cursor:pointer}.ap-close{border:0;background:transparent;color:inherit;font-size:22px;cursor:pointer}';
    document.head.appendChild(st);
  }
  function localizeDialog(){
    if(!dialog) return;
    const title=dialog.querySelector('#apTitle'); if(title) title.textContent=t('archiveTitle');
    dialog.querySelectorAll('[data-apkind]').forEach(b=>{ b.textContent = b.dataset.apkind==='photos' ? t('archivePhotos') : t('archiveMagazines'); });
    const closeBtn=dialog.querySelector('[data-apclose]'); if(closeBtn) closeBtn.setAttribute('aria-label', t('close'));
    const search=dialog.querySelector('#apSearch'); if(search) search.setAttribute('placeholder', t('archiveSearchPlaceholder'));
    const more=dialog.querySelector('#apMore'); if(more) more.textContent=t('archiveLoadMore');
  }
  function ensureDialog(){
    if(dialog) return dialog;
    injectStyle();
    dialog=document.createElement('dialog'); dialog.className='ap'; dialog.id='archivePicker';
    dialog.innerHTML='<div class="ap-panel"><div class="ap-head"><h3 id="apTitle"></h3><div class="ap-tabs"><button type="button" data-apkind="photos" class="sel"></button><button type="button" data-apkind="magazines"></button></div><button type="button" class="ap-close" data-apclose aria-label="Close">×</button></div><input class="ap-search" id="apSearch" type="search"><div class="ap-status" id="apStatus"></div><div class="ap-grid" id="apGrid"></div><button type="button" class="ap-more" id="apMore" hidden></button></div>';
    document.body.appendChild(dialog);
    localizeDialog();
    dialog.addEventListener('click', e=>{ if(e.target===dialog) close(); });
    dialog.addEventListener('cancel', e=>{ e.preventDefault(); close(); });
    dialog.addEventListener('click', e=>{
      if(e.target.closest('[data-apclose]')){ close(); return; }
      const k=e.target.closest('[data-apkind]'); if(k){ kind=k.dataset.apkind; query=''; $('#apSearch').value=''; limit=60; syncTabs(); render(); return; }
      if(e.target.closest('#apMore')){ limit+=60; render(); return; }
      const it=e.target.closest('.ap-item'); if(it) pick(+it.dataset.idx);
    });
    dialog.addEventListener('input', e=>{ if(e.target.id==='apSearch'){ query=e.target.value; limit=60; render(); } });
    return dialog;
  }
  function $(s){return document.querySelector(s)}
  function syncTabs(){ dialog.querySelectorAll('[data-apkind]').forEach(b=>b.classList.toggle('sel', b.dataset.apkind===kind)); }
  function filter(){
    const arr=kind==='photos'?data.photos:data.magazines;
    const q=query.trim().toLowerCase();
    if(!q) return arr;
    const bits=q.split(/\s+/);
    return arr.filter(x=>{ const hay=((x.y||'')+' '+x.n+' '+(x.t||[]).join(' ')+' '+(x.c||'')+' '+(x.s||'')).toLowerCase(); return bits.every(b=>hay.includes(b)); });
  }
  function render(){
    if(!data) return;
    filtered=filter(); const grid=$('#apGrid'), more=$('#apMore');
    setStatus('archiveStatus', { kind:kindLabel(), n:filtered.length });
    grid.innerHTML=filtered.slice(0,limit).map((x,i)=>'<button type="button" class="ap-item" data-idx="'+i+'" title="'+esc(x.n)+'"><img loading="lazy" src="'+esc(thumbOf(x))+'" alt=""><span>'+esc((x.y||'')+' · '+x.n)+'</span></button>').join('');
    more.hidden=filtered.length<=limit;
  }
  async function pick(idx){
    if(busy) return; const it=filtered[idx]; if(!it) return; busy=true;
    setStatus('archiveLoadingPhoto');
    try{
      const r=await fetch(PROXY+encodeURIComponent(mediaUrl(it.u)));
      if(!r.ok) throw new Error('HTTP '+r.status);
      const blob=await r.blob();
      const file=new File([blob], 'archive-'+String(it.i).replace(/[^\w.-]+/g,'_')+'.webp', {type:blob.type||'image/webp'});
      if(window.Library && Library.addFiles){ try{ await Library.addFiles([file]); }catch(e){} }
      const ae=document.getElementById('view-editor')?.dataset.edtheme;
      if(ae==='instagram' && window.InstagramTheme && window.InstagramTheme.loadFile){ window.InstagramTheme.loadFile(file); }
      else if(ae==='template' && window.TemplateTheme){ window.TemplateTheme.addPhoto(file); }
      else if(window.Editor){ await Editor.loadFile(file); }
      close();
    }catch(err){ setStatus('archiveLoadFailed', { msg:(err&&err.message)||String(err) }); }
    finally{ busy=false; }
  }
  function close(){ if(dialog && dialog.open) dialog.close(); }
  async function open(){
    ensureDialog(); localizeDialog(); syncTabs(); setStatus('archiveLoadingLibrary'); $('#apGrid').innerHTML=''; $('#apMore').hidden=true;
    if(!dialog.open) dialog.showModal();
    try{ await load(); render(); }catch(err){ setStatus('archiveLibraryFailed', { msg:(err&&err.message)||String(err) }); }
  }
  document.addEventListener('click', function(e){ const b=e.target.closest && e.target.closest('[data-action="archive-pick"]'); if(b){ e.preventDefault(); open(); } });
  document.addEventListener('filmlab:language', function(){
    if(!dialog) return;
    localizeDialog(); syncTabs();
    if(dialog.open){
      if(status.key==='archiveStatus' && data) render();
      else refreshStatus();
    }
  });
  window.ArchivePicker={open,close};
})();