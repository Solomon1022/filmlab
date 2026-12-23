/* FILMLAB export format + quality + size estimate (shared by editor, booth, Instagram) */
(function(){
  const $ = s => document.querySelector(s);
  const t = (key, vars) => I18N.t(key, vars);
  const KEY = 'filmlab-export-prefs';
  let pref = {format:'png', quality:92};
  try{ const s=JSON.parse(localStorage.getItem(KEY)||'null'); if(s && ['png','jpeg','webp'].includes(s.format)) pref.format=s.format; if(s && +s.quality>=50 && +s.quality<=100) pref.quality=+s.quality; }catch(e){}
  function syncUI(){ const f=$('#export-format'), q=$('#export-quality'), qv=$('#export-quality-val'); if(f) f.value=pref.format; if(q) q.value=pref.quality; if(qv) qv.textContent=pref.quality; }
  window.FILMLAB_EXPORT = {
    get mime(){ return 'image/' + pref.format; },
    get ext(){ return pref.format === 'jpeg' ? 'jpg' : pref.format; },
    get quality(){ return pref.quality/100; },
  };
  let timer=0;
  function currentCanvas(){ const cvs=[...document.querySelectorAll('#ig-canvas,#ed-canvas,#stripCanvas,#tpl-canvas')]; for(const c of cvs){ if(c.offsetParent && c.width>2 && c.height>2) return c; } return null; }
  function estimate(){ const el=$('#export-est'); if(!el) return; const cv=currentCanvas(); if(!cv){ el.textContent=''; return; } el.textContent=t('exportEstimate'); cv.toBlob(blob=>{ if(!blob){ el.textContent=''; return; } el.textContent='≈ ' + (blob.size/1024).toFixed(0) + ' KB'; }, FILMLAB_EXPORT.mime, FILMLAB_EXPORT.quality); }
  function scheduleEstimate(){ clearTimeout(timer); timer=setTimeout(estimate,260); }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(pref)); }catch(e){} syncUI(); scheduleEstimate(); }
  document.addEventListener('change', e=>{ if(e.target && e.target.id==='export-format'){ pref.format=e.target.value; save(); } });
  document.addEventListener('input', e=>{ if(e.target && e.target.id==='export-quality'){ pref.quality=+e.target.value; save(); } });
  window.addEventListener('load', ()=>{ syncUI(); scheduleEstimate(); syncActions(); });
  document.addEventListener('filmlab:language', scheduleEstimate);

  /* 顶栏导出面板（窄屏折叠） */
  const panel = $('#tn-export');
  const panelToggle = $('#export-toggle');
  function setPanel(open){
    if(!panel || !panelToggle) return;
    panel.classList.toggle('open', !!open);
    panelToggle.classList.toggle('open', !!open);
    panelToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function togglePanel(){ setPanel(!(panel && panel.classList.contains('open'))); }
  function closePanel(){ setPanel(false); }
  window.FILMLAB_EXPORT.togglePanel = togglePanel;
  window.FILMLAB_EXPORT.closePanel = closePanel;

  /* 当前是否有可见画布：没有时禁用顶栏下载 / 复制 / 分享 */
  function syncActions(){
    const has = !!currentCanvas();
    ['export-download','export-copy','export-share'].forEach(id=>{
      const b = document.getElementById(id);
      if(!b) return;
      b.disabled = !has;
      b.setAttribute('aria-disabled', has ? 'false' : 'true');
    });
  }
  let syncRaf = 0;
  function scheduleSync(){
    if(syncRaf) return;
    syncRaf = requestAnimationFrame(()=>{
      syncRaf = 0;
      syncActions();
    });
  }
  if('MutationObserver' in window){
    const mo = new MutationObserver(scheduleSync);
    const app = document.getElementById('app');
    if(app) mo.observe(app, { subtree:true, attributes:true, attributeFilter:['class','style','data-edtheme'] });
  }

  async function exportBlob(){ const cv=currentCanvas(); if(!cv){ Util.toast(t('exportToastNoCanvas')); return null; } return await new Promise(res=>cv.toBlob(res, FILMLAB_EXPORT.mime, FILMLAB_EXPORT.quality)); }
  function downloadCurrent(){
    const cv = currentCanvas();
    if(!cv){ Util.toast(t('exportToastNoCanvas')); return; }
    const prefix = cv.id === 'ig-canvas' ? 'filmlab_instagram_' : cv.id === 'stripCanvas' ? 'filmlab_strip_' : cv.id === 'tpl-canvas' ? 'filmlab_template_' : 'filmlab_';
    Util.downloadCanvas(cv, prefix + Util.todayFileName() + '.png');
  }
  async function copyCurrent(){
    const blob=await exportBlob(); if(!blob) return;
    try{
      if(navigator.clipboard && window.ClipboardItem){ await navigator.clipboard.write([new ClipboardItem({[blob.type]:blob})]); Util.toast(t('exportToastCopied')); return; }
    }catch(err){}
    Util.toast(t('exportToastCopyUnsupported'));
  }
  async function shareCurrent(){
    const blob=await exportBlob(); if(!blob) return;
    try{
      const file=new File([blob],'filmlab-share.'+FILMLAB_EXPORT.ext,{type:blob.type});
      if(navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))){ await navigator.share({files:[file],title:'FILMLAB'}); return; }
    }catch(err){ if(err && err.name==='AbortError') return; }
    Util.toast(t('exportToastShareUnsupported'));
  }
  document.addEventListener('click', function(e){
    const insidePanel = e.target && e.target.closest && e.target.closest('#tn-export');
    const onToggle = e.target && e.target.closest && e.target.closest('#export-toggle');
    if(!onToggle && !insidePanel) closePanel();

    if(e.target && e.target.id==='export-download') downloadCurrent();
    else if(e.target && e.target.id==='export-copy') copyCurrent();
    else if(e.target && e.target.id==='export-share') shareCurrent();
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && panel && panel.classList.contains('open')){
      closePanel();
      if(panelToggle) panelToggle.focus();
    }
  });

  syncUI();
  syncActions();
})();