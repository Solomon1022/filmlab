/* FILMLAB export format + quality + size estimate (shared by editor, booth, Instagram) */
(function(){
  const $ = s => document.querySelector(s);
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
  function currentCanvas(){ const cvs=[...document.querySelectorAll('#ig-canvas,#ed-canvas,#stripCanvas')]; for(const c of cvs){ if(c.offsetParent && c.width>2 && c.height>2) return c; } return null; }
  function estimate(){ const el=$('#export-est'); if(!el) return; const cv=currentCanvas(); if(!cv){ el.textContent=''; return; } el.textContent='估算…'; cv.toBlob(blob=>{ if(!blob){ el.textContent=''; return; } el.textContent='≈ ' + (blob.size/1024).toFixed(0) + ' KB'; }, FILMLAB_EXPORT.mime, FILMLAB_EXPORT.quality); }
  function scheduleEstimate(){ clearTimeout(timer); timer=setTimeout(estimate,260); }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(pref)); }catch(e){} syncUI(); scheduleEstimate(); }
  document.addEventListener('change', e=>{ if(e.target && e.target.id==='export-format'){ pref.format=e.target.value; save(); } });
  document.addEventListener('input', e=>{ if(e.target && e.target.id==='export-quality'){ pref.quality=+e.target.value; save(); } });
  window.addEventListener('load', ()=>{ syncUI(); scheduleEstimate(); });
  document.addEventListener('filmlab:language', scheduleEstimate);
})();
