/* ==================== FILMLAB · 模板主题 UI（THEME 03） ==================== */
window.TemplateTheme = (function(){
  const $ = Util.$, $$ = Util.$$;

  const HT_DEFAULTS = { on:true, density:110, size:1, contrast:1.15, brightness:0, angle:45, shape:'circle', color:'#2b211b', colorMode:'mono', invert:false };
  const state = {
    tplId: 'paper-collage',
    photos: {},      /* slotIdx -> Image */
    names: {},       /* slotIdx -> original file name */
    texts: {},       /* tplId -> {key: value} */
    fonts: {},       /* tplId -> {key: fontId} */
    aligns: {},      /* tplId -> {key: align} */
    bg: {},          /* tplId -> bgId */
    filters: {},     /* slotIdx -> filterId */
    htBy: {},        /* tplId -> [ {on, density, ...} ] independent halftone setting per slot */
    activeSlot: 0,   /* slot selected in the 照片 tab / 样式 tab */
    photoAdj: {},    /* tplId -> [{zoom:1, x:0, y:0}] independent photo scale/pan per slot */
    bgCustom: null,
    predicted: false,
    userPicked: false,
  };

  const tpl = () => TPL_ENGINE.tplById(state.tplId);
  let inited = false;

  /* ---------------- 内置例图（每个模板一套，像 Instagram 主题的 DEFAULT_FILE） ---------------- */
  const sampleImgs = {};
  let samplesLoading = null;
  function loadSamples(){
    if(samplesLoading) return samplesLoading;
    const sets = window.TPL_SAMPLES || {};
    const urls = [];
    Object.keys(sets).forEach(k => (sets[k] || []).forEach(u => { if(urls.indexOf(u) < 0) urls.push(u); }));
    samplesLoading = Promise.all(urls.map(u => new Promise(resolve => {
      const im = new Image();
      im.onload = () => { sampleImgs[u] = im; resolve(); };
      im.onerror = () => { resolve(); };
      im.src = u;
    }))).then(() => {
      buildSlots(); renderAll();
    });
    return samplesLoading;
  }
  function sampleImagesFor(t){
    const arr = (window.TPL_SAMPLES && window.TPL_SAMPLES[t.id]) || [];
    return arr.map(u => sampleImgs[u]).filter(Boolean);
  }
  function sampleNamesFor(t){
    const arr = (window.TPL_SAMPLES && window.TPL_SAMPLES[t.id]) || [];
    return arr.map(u => String(u).split('/').pop());
  }
  function renderStateFor(){
    const t = tpl();
    const ex = sampleImagesFor(t);
    const pics = {};
    for(let i=0;i<t.slots;i++){
      if(state.photos[i]) pics[i] = state.photos[i];
      else if(ex[i]) pics[i] = ex[i];
    }
    return Object.assign({}, state, { photos: pics });
  }

  function t(key, vars){ return I18N.t(key, vars); }

  /* ---------------- 每张照片独立的波点设置 ---------------- */
  function htList(t){
    t = t || tpl();
    if(!state.htBy[t.id]) state.htBy[t.id] = [];
    const arr = state.htBy[t.id];
    for(let i=0;i<t.slots;i++){
      if(!arr[i]) arr[i] = Object.assign({}, HT_DEFAULTS, {on:(t.halftone||[]).includes(i)});
    }
    return arr;
  }
  function activeHt(){
    const t = tpl(); const arr = htList(t);
    if(state.activeSlot < 0 || state.activeSlot >= t.slots) state.activeSlot = 0;
    return arr[state.activeSlot];
  }
  const ADJ_DEFAULTS = { zoom:1, x:0, y:0, flipH:false, flipV:false, rotate:0, brightness:1, contrast:1, saturation:1, blur:0, grayscale:false };
  function adjList(t){
    t = t || tpl();
    if(!state.photoAdj[t.id]) state.photoAdj[t.id] = [];
    const arr = state.photoAdj[t.id];
    for(let i=0;i<t.slots;i++) if(!arr[i]) arr[i] = Object.assign({}, ADJ_DEFAULTS);
    return arr;
  }
  function activeAdj(){ const t = tpl(); const arr = adjList(t); if(state.activeSlot < 0 || state.activeSlot >= t.slots) state.activeSlot = 0; return arr[state.activeSlot]; }
  function syncTransformUI(){
    const a = activeAdj(); if(!a) return;
    const zn = document.getElementById('tpl-photo-zoom'); if(zn) zn.value = Math.round(a.zoom*100);
    const zv = document.getElementById('tpl-photo-zoom-val'); if(zv) zv.textContent = Math.round(a.zoom*100)+'%';
    const xn = document.getElementById('tpl-photo-x'); if(xn) xn.value = Math.round(a.x*100);
    const xv = document.getElementById('tpl-photo-x-val'); if(xv) xv.textContent = String(Math.round(a.x*100));
    const yn = document.getElementById('tpl-photo-y'); if(yn) yn.value = Math.round(a.y*100);
    const yv = document.getElementById('tpl-photo-y-val'); if(yv) yv.textContent = String(Math.round(a.y*100));
    const fh = document.getElementById('tpl-photo-fliph'); if(fh) fh.checked = !!a.flipH;
    const fv = document.getElementById('tpl-photo-flipv'); if(fv) fv.checked = !!a.flipV;
    const rt = document.getElementById('tpl-photo-rotate'); if(rt) rt.value = Math.round(a.rotate || 0);
    const rv = document.getElementById('tpl-photo-rotate-val'); if(rv) rv.textContent = Math.round(a.rotate || 0)+'°';
    const b = document.getElementById('tpl-photo-brightness'); if(b) b.value = Math.round((a.brightness==null?1:a.brightness)*100);
    const bv = document.getElementById('tpl-photo-brightness-val'); if(bv) bv.textContent = Math.round((a.brightness==null?1:a.brightness)*100)+'%';
    const co = document.getElementById('tpl-photo-contrast'); if(co) co.value = Math.round((a.contrast==null?1:a.contrast)*100);
    const cov = document.getElementById('tpl-photo-contrast-val'); if(cov) cov.textContent = Math.round((a.contrast==null?1:a.contrast)*100)+'%';
    const sa = document.getElementById('tpl-photo-saturation'); if(sa) sa.value = Math.round((a.saturation==null?1:a.saturation)*100);
    const sav = document.getElementById('tpl-photo-saturation-val'); if(sav) sav.textContent = Math.round((a.saturation==null?1:a.saturation)*100)+'%';
    const bl = document.getElementById('tpl-photo-blur'); if(bl) bl.value = a.blur || 0;
    const blv = document.getElementById('tpl-photo-blur-val'); if(blv) blv.textContent = String(a.blur || 0);
    const gr = document.getElementById('tpl-photo-grayscale'); if(gr) gr.checked = !!a.grayscale;
  }
  function selectSlot(i){
    const t = tpl(); if(i < 0 || i >= t.slots) return;
    state.activeSlot = i;
    document.querySelectorAll('.tpl-slot').forEach((el,n) => el.classList.toggle('is-active', n === i));
    syncActivePhotoUI(); syncHalftoneUI(); syncTransformUI();
  }
  function syncActivePhotoUI(){
    const t = tpl(); const arr = htList(t);
    document.querySelectorAll('.tpl-slot').forEach((el,i) => el.classList.toggle('is-active', i === state.activeSlot));
    const nm = document.getElementById('tpl-active-name');
    if(nm) nm.textContent = I18N.lang === 'zh' ? ('第 ' + (state.activeSlot + 1) + ' 张 / 共 ' + t.slots + ' 张') : ('Photo ' + (state.activeSlot + 1) + ' / ' + t.slots);
    const pt = document.getElementById('tpl-photo-target');
    if(pt){ pt.textContent = I18N.lang === 'zh' ? ('当前选择：第 ' + (state.activeSlot + 1) + ' 张') : ('Selected: photo ' + (state.activeSlot + 1)); pt.title = I18N.lang === 'zh' ? '选择图片 / 从照片库选择 / 从本地图库选择，都会替换这一张' : 'Choose image, archive pick or local-library pick will replace this photo'; }
    const pills = document.getElementById('tpl-active-pills');
    if(pills){
      pills.innerHTML = '';
      for(let i=0;i<t.slots;i++){
        const b = document.createElement('button'); b.type = 'button'; b.className = 'tpl-active-pill' + (i === state.activeSlot ? ' sel' : ''); b.dataset.slot = i; b.textContent = String(i + 1); b.setAttribute('aria-label', (I18N.lang === 'zh' ? '调整第 ' : 'Edit photo ') + (i + 1) + (I18N.lang === 'zh' ? ' 张照片' : ''));
        b.addEventListener('click', () => selectSlot(i));
        pills.appendChild(b);
      }
    }
  }

  /* ---------------- 渲染 ---------------- */
  function renderAll(){
    const canvas = $('#tpl-canvas');
    TPL_ENGINE.render(canvas, renderStateFor());
    const t = tpl();
    const el = $('#tpl-dim');
    if(el) el.textContent = t.ratio[0] + ':' + t.ratio[1] + ' · ' + canvas.width + ' × ' + canvas.height;
    renderMinis();
    photoNamesText();
  }
  function photoNamesText(){
    const el = $('#tpl-photo-name'); if(!el) return;
    const used = Object.keys(state.photos).filter(k => state.photos[k]);
    if(!used.length){
      const names = sampleNamesFor(tpl());
      el.textContent = names.length ? t('igExamplePhoto', { file: names[0] + (names.length > 1 ? ' +' + (names.length - 1) : '') }) : '';
      return;
    }
    if(used.length === 1){ el.textContent = state.names[used[0]] || ''; return; }
    el.textContent = (I18N.lang === 'zh' ? used.length + ' 张照片' : used.length + ' photos') + (state.names[used[0]] ? ' · ' + state.names[used[0]] : '');
  }
  function renderMinis(){
    const gal = $('#tpl-gallery'); if(!gal) return;
    const order = TPL_PREDICT.rank(state);
    const best = order[0];
    gal.querySelectorAll('.tpl-chip').forEach(chip => {
      chip.classList.toggle('sel', chip.dataset.id === state.tplId);
      chip.classList.toggle('rec', chip.dataset.id === best);
      const b = chip.querySelector('.tpl-rec');
      if(b) b.hidden = chip.dataset.id !== best;
    });
  }

  /* ---------------- 图库 ---------------- */
  function buildGallery(){
    const gal = $('#tpl-gallery'); if(!gal) return;
    let lastCat = '';
    gal.innerHTML = TPL_DATA.TEMPLATES.map(tp => {
      const catLbl = tp.cat === 'retro' ? (I18N.lang === 'zh' ? 'RETRO / 胶片' : 'RETRO / FILM') : (I18N.lang === 'zh' ? 'INS / 系统提示' : 'INS / SYSTEM CARDS');
      const sep = tp.cat !== lastCat ? '<div class="tpl-cat">' + catLbl + '</div>' : '';
      lastCat = tp.cat;
      return sep + '<button type="button" class="tpl-chip" role="tab" data-id="' + tp.id + '">' +
        '<b>' + (tp.ratio[0] + ':' + tp.ratio[1]) + '</b><span>' + tp.name[I18N.lang] + '</span>' +
        '<em class="tpl-rec" hidden>' + (I18N.lang === 'zh' ? '推荐' : 'PICK') + '</em></button>';
    }).join('');
    gal.querySelectorAll('.tpl-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        state.tplId = chip.dataset.id;
        state.userPicked = true;
        state.activeSlot = 0;
        buildSlots(); buildTexts(); buildBg();
        syncHalftoneUI(); syncTransformUI();
        say('');
        renderAll();
      });
    });
  }

  /* ---------------- 照片槽 ---------------- */
  function buildSlots(){
    const box = $('#tpl-slots'); if(!box) return;
    const tp = tpl();
    const htArr = htList(tp);
    const list = TPL_DATA.filterList();
    const exImgs = sampleImagesFor(tp);
    box.innerHTML = '';
    for(let i=0;i<tp.slots;i++){
      const item = document.createElement('div');
      const own = state.photos[i];
      const img = own || exImgs[i];
      const isExample = !own && !!img;
      item.className = 'tpl-slot' + (i === state.activeSlot ? ' is-active' : '') + (isExample ? ' is-example' : '');
      item.dataset.slot = i;
      const dotOn = htArr[i].on;
      item.innerHTML =
        '<div class="tpl-slot-thumb" data-slot="' + i + '">' +
          (img ? '<img alt="" src="' + img.src + '">' : '<span class="tpl-slot-empty">' + (I18N.lang==='zh'?'空':'EMPTY') + '</span>') +
          (isExample ? '<span class="tpl-slot-ex">' + (I18N.lang==='zh'?'示例':'demo') + '</span>' : '') +
        '</div>' +
        '<div class="tpl-slot-ops">' +
          '<button type="button" class="ig-btn tpl-slot-pick" data-slot="' + i + '">' + t('selectImage') + '</button>' +
          '<select class="tpl-slot-filter" data-slot="' + i + '" aria-label="' + t('filter') + '">' +
            list.map(f => '<option value="' + f.id + '"' + ((state.filters[i]||'') === f.id ? ' selected' : '') + '>' + f.name[I18N.lang] + '</option>').join('') +
          '</select>' +
          '<label class="tpl-slot-dot"><input type="checkbox" class="tpl-slot-dot-cb" data-slot="' + i + '"' + (dotOn ? ' checked' : '') + '><span>' + (I18N.lang === 'zh' ? '波点' : 'Halftone') + '</span></label>' +
        '</div>';
      box.appendChild(item);
      if(own){
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'tpl-slot-del'; del.dataset.slot = i;
        del.textContent = '×'; del.title = t('removeImageBtn');
        item.querySelector('.tpl-slot-thumb').appendChild(del);
      }
      item.addEventListener('click', e => {
        if(e.target.closest('.tpl-slot-del')) return;
        if(state.activeSlot !== i) selectSlot(i);
      });
    }
    box.querySelectorAll('.tpl-slot-pick').forEach(b => b.addEventListener('click', () => pickPhoto(parseInt(b.dataset.slot, 10))));
    box.querySelectorAll('.tpl-slot-del').forEach(b => b.addEventListener('click', () => {
      const si = parseInt(b.dataset.slot, 10);
      delete state.photos[si]; delete state.names[si];
      buildSlots(); renderAll();
    }));
    box.querySelectorAll('.tpl-slot-filter').forEach(s => s.addEventListener('change', () => {
      const v = s.value; state.filters[parseInt(s.dataset.slot, 10)] = v || undefined;
      renderAll();
    }));
    box.querySelectorAll('.tpl-slot-dot-cb').forEach(cb => cb.addEventListener('change', () => {
      const si = parseInt(cb.dataset.slot, 10);
      htArr[si].on = cb.checked;
      syncHalftoneUI(); renderAll();
    }));
    const prog = document.getElementById('tpl-photo-progress');
    if(prog){ const ownCount = Object.keys(state.photos).filter(k => state.photos[k]).length; prog.textContent = ownCount ? (ownCount + '/' + tp.slots) : (exImgs.length ? (I18N.lang === 'zh' ? '示例' : 'demo') : ''); }
    syncActivePhotoUI();
  }

  let pendingSlot = 0;
  function pickPhoto(idx){
    pendingSlot = idx;
    const f = $('#tpl-file');
    f.value = '';
    f.click();
  }
  function firstEmptySlot(){
    const t = tpl();
    for(let i=0;i<t.slots;i++) if(!state.photos[i]) return i;
    return 0;
  }
  function loadImageFile(file, slotIdx){
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.photos[slotIdx] = img;
      state.names[slotIdx] = file.name || '';
      if(!state.predicted && !state.userPicked && Object.keys(state.photos).length === 1){
        state.predicted = true;
        const best = TPL_PREDICT.rank(state)[0];
        state.tplId = best;
        say(I18N.lang === 'zh' ? '已按照片自动推荐「' + tpl().name.zh + '」，可随时切换' : 'Auto-picked “' + tpl().name.en + '” — switch anytime');
      }
      state.activeSlot = Math.min(slotIdx, tpl().slots - 1);
      buildSlots(); buildTexts(); buildBg(); buildGallery(); syncHalftoneUI(); syncTransformUI(); renderAll();
    };
    img.onerror = () => { Util.toast('load failed'); };
    img.src = url;
  }

  /* ---------------- 文字 ---------------- */
  function cardFields(t){
    const out = [];
    const c = t.card;
    if(!c) return out;
    if(c.title) out.push(c.title);
    if(c.desc) out.push(c.desc);
    if(c.btn) out.push(c.btn);
    return out;
  }
  function buildTexts(){
    const box = $('#tpl-texts'); if(!box) return;
    const t = tpl();
    const fields = (t.texts || []).concat(cardFields(t));
    box.innerHTML = '';
    fields.forEach(f => {
      const val = (state.texts[t.id] && state.texts[t.id][f.key] !== undefined) ? state.texts[t.id][f.key] : (f.def[I18N.lang] || '');
      const font = (state.fonts[t.id] && state.fonts[t.id][f.key]) || f.font || 'hand';
      const align = (state.aligns[t.id] && state.aligns[t.id][f.key]) || f.align || 'left';
      const wrap = document.createElement('div');
      wrap.className = 'tpl-text-item';
      const label = f.label ? f.label[I18N.lang] : f.key;
      wrap.innerHTML =
        '<label class="tpl-text-label">' + label + '</label>' +
        '<textarea class="tpl-text-input" data-key="' + f.key + '" rows="2" maxlength="260">' + Util.esc(val) + '</textarea>' +
        '<div class="tpl-text-ops">' +
          '<select class="tpl-text-font" data-key="' + f.key + '" aria-label="font">' +
            TPL_DATA.FONTS.map(x => '<option value="' + x.id + '"' + (x.id === font ? ' selected' : '') + '>' + x.name[I18N.lang] + '</option>').join('') +
          '</select>' +
          '<select class="tpl-text-align" data-key="' + f.key + '" aria-label="align">' +
            ['left','center','right'].map(a => '<option value="' + a + '"' + (a === align ? ' selected' : '') + '>' + (I18N.lang==='zh' ? ({left:'左对齐',center:'居中',right:'右对齐'}[a]) : a) + '</option>').join('') +
          '</select>' +
        '</div>';
      box.appendChild(wrap);
    });
    box.querySelectorAll('.tpl-text-input').forEach(ta => ta.addEventListener('input', () => {
      setText(t.id, ta.dataset.key, ta.value);
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-font').forEach(s => s.addEventListener('change', () => {
      (state.fonts[t.id] = state.fonts[t.id] || {})[s.dataset.key] = s.value;
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-align').forEach(s => s.addEventListener('change', () => {
      (state.aligns[t.id] = state.aligns[t.id] || {})[s.dataset.key] = s.value;
      renderAll();
    }));
  }
  function setText(id, key, val){
    if(!state.texts[id]) state.texts[id] = {};
    state.texts[id][key] = val;
  }

  /* ---------------- 背景 ---------------- */
  function buildBg(){
    const box = $('#tpl-bgrow'); if(!box) return;
    const t = tpl();
    const showBg = t.cat !== 'ins';
    const bgHead = box.previousElementSibling, bgKick = bgHead && bgHead.previousElementSibling;
    const dotCtl = document.getElementById('tpl-dot-controls');
    if(bgHead) bgHead.style.display = showBg ? '' : 'none';
    if(bgKick) bgKick.style.display = showBg ? '' : 'none';
    // Halftone is now a per-photo toggle on every template, so keep its controls always available.
    if(dotCtl) dotCtl.style.display = '';
    if(!showBg){ box.innerHTML = ''; return; }
    const cur = (state.bg && state.bg[t.id]) || t.bg;
    let html = TPL_DATA.BACKGROUNDS.map(b =>
      '<button type="button" class="tpl-bgchip' + (b.id === cur && !state.bgCustom ? ' sel' : '') + '" data-id="' + b.id + '"><span class="tpl-bgsw ' + b.id + '"></span>' + b.name[I18N.lang] + '</button>'
    ).join('');
    html += '<button type="button" class="tpl-bgchip' + (state.bgCustom ? ' sel' : '') + '" data-id="custom"><span class="tpl-bgsw custom">+</span>' + (I18N.lang==='zh' ? '自定义上传' : 'Upload') + '</button>';
    box.innerHTML = html;
    box.querySelectorAll('.tpl-bgchip').forEach(chip => chip.addEventListener('click', () => {
      const id = chip.dataset.id;
      if(id === 'custom'){ $('#tpl-bg-file').click(); return; }
      state.bg[t.id] = id; state.bgCustom = null;
      buildBg(); renderAll();
    }));
  }

  /* ---------------- 波点半调参数 ---------------- */
  function syncHalftoneUI(){
    const h = activeHt();
    if(!h) return;
    const vals = [
      ['tpl-pitch', Math.round(h.density)], ['tpl-dot-size', Math.round(h.size*100)],
      ['tpl-dot-contrast', Math.round(h.contrast*100)],
      ['tpl-dot-brightness', (h.brightness > 0 ? '+' : '') + Math.round(h.brightness*100)],
      ['tpl-dot-angle', Math.round(h.angle)]
    ];
    vals.forEach(([id,v]) => { const el = document.getElementById(id); if(el) el.value = v; });
    const outs = {
      'tpl-pitch-val': String(Math.round(h.density)),
      'tpl-dot-size-val': Math.round(h.size*100)+'%',
      'tpl-dot-contrast-val': Math.round(h.contrast*100)+'%',
      'tpl-dot-brightness-val': (h.brightness > 0 ? '+' : '') + Math.round(h.brightness*100) + '%',
      'tpl-dot-angle-val': Math.round(h.angle)+'°',
      'tpl-dot-color-val': h.color || '#2b211b'
    };
    Object.keys(outs).forEach(id => { const el = document.getElementById(id); if(el) el.textContent = outs[id]; });
    const sh = document.getElementById('tpl-dot-shape'); if(sh) sh.value = h.shape;
    const col = document.getElementById('tpl-dot-color'); if(col){ col.value = h.color || '#2b211b'; col.disabled = h.colorMode === 'color'; }
    const cm = document.getElementById('tpl-dot-colormode'); if(cm) cm.value = h.colorMode || 'mono';
    const inv = document.getElementById('tpl-dot-invert'); if(inv) inv.checked = !!h.invert;
    const on = document.getElementById('tpl-halftone-on'); if(on) on.checked = !!h.on;
    const list = htList(tpl());
    document.querySelectorAll('.tpl-slot-dot-cb').forEach(cb => { const i = parseInt(cb.dataset.slot,10); if(list[i]) cb.checked = !!list[i].on; });
  }

  function setTplTab(name){
    document.querySelectorAll('.tpl-ctab').forEach(b => {
      const on = b.dataset.tpltab === name;
      b.classList.toggle('sel', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tpl-cpane').forEach(p => p.classList.toggle('is-on', p.dataset.tplpane === name));
  }

  /* ---------------- 杂项 ---------------- */
  function say(msg){
    const el = $('#tpl-msg');
    if(el){ el.textContent = msg || ''; clearTimeout(say._t); say._t = setTimeout(() => { el.textContent = ''; }, 6000); }
  }
  function reset(){
    state.photos = {}; state.texts = {}; state.fonts = {}; state.aligns = {}; state.bg = {};
    state.filters = {}; state.bgCustom = null; state.predicted = false; state.userPicked = false; state.tplId = 'paper-collage';
    state.names = {}; state.htBy = {}; state.activeSlot = 0;
    buildSlots(); buildTexts(); buildBg(); buildGallery(); syncHalftoneUI(); syncTransformUI(); renderAll();
  }

  /* ---------------- 可拖动三栏宽度（像 DSH 里的分栏线） ---------------- */
  function initLayoutResizers(){
    const layout = document.getElementById('tplLayout'); if(!layout) return;
    const rail = layout.querySelector('.tpl-rail'), ctrl = layout.querySelector('.tpl-controls'); if(!rail || !ctrl) return;
    const KEY = 'filmlab-tpl-layout-v1';
    const MINL = 160, MAXL = 300, MINR = 300, MAXR = 520, MINC = 360, DEFL = 220, DEFR = 382;
    let wantL = DEFL, wantR = DEFR, showL = DEFL, showR = DEFR;
    function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
    function renderWidths(){
      const total = layout.clientWidth || layout.getBoundingClientRect().width || 0;
      let left = clamp(wantL, MINL, MAXL), right = clamp(wantR, MINR, MAXR);
      if(total > 0){
        let over = left + right + MINC - total;
        if(over > 0){ const dr = Math.min(over, right - MINR); right -= dr; over -= dr; left -= Math.min(over, left - MINL); }
      }
      showL = left; showR = right;
      layout.style.setProperty('--tpl-left-w', left + 'px');
      layout.style.setProperty('--tpl-right-w', right + 'px');
    }
    function persist(){ try{ localStorage.setItem(KEY, JSON.stringify({ left:wantL, right:wantR })); }catch(err){} }
    function setWidths(l, r, save){
      wantL = clamp(l, MINL, MAXL); wantR = clamp(r, MINR, MAXR);
      renderWidths();
      if(save) persist();
    }
    try{ const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if(saved && isFinite(saved.left) && isFinite(saved.right)){ wantL = saved.left; wantR = saved.right; } }catch(err){}
    renderWidths();
    (layout.querySelectorAll('.tpl-resizer') || []).forEach(el => {
      let drag = null;
      el.addEventListener('pointerdown', e => {
        if(e.button !== undefined && e.button !== 0) return;
        drag = { side:el.dataset.tplResize, pointerId:e.pointerId, sx:e.clientX, l:showL, r:showR };
        el.classList.add('dragging');
        try{ el.setPointerCapture(e.pointerId); }catch(err){}
        e.preventDefault();
      });
      el.addEventListener('pointermove', e => {
        if(!drag || e.pointerId !== drag.pointerId) return;
        const d = e.clientX - drag.sx;
        if(drag.side === 'left') setWidths(drag.l + d, drag.r, false);
        else setWidths(drag.l, drag.r - d, false);
      });
      const end = e => { if(drag && e.pointerId === drag.pointerId){ drag = null; el.classList.remove('dragging'); persist(); } };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('dblclick', () => setWidths(DEFL, DEFR, true));
      el.addEventListener('keydown', e => {
        if(e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const d = e.key === 'ArrowLeft' ? -12 : 12;
        if(el.dataset.tplResize === 'left') setWidths(showL + d, showR, true);
        else setWidths(showL, showR - d, true);
      });
    });
    window.addEventListener('resize', renderWidths);
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind(){
    if(inited) return;
    inited = true;
    buildGallery(); buildSlots(); buildTexts(); buildBg();
    document.querySelectorAll('.tpl-ctab').forEach(b => b.addEventListener('click', () => setTplTab(b.dataset.tpltab)));
    setTplTab('photos');
    initLayoutResizers();

    $('#tpl-export').addEventListener('click', () => {
      TPL_ENGINE.exportPNG($('#tpl-canvas'), state).then(() => Util.toast(t('exported')));
    });
    const saveBtn = $('#tpl-save-library');
    if(saveBtn) saveBtn.addEventListener('click', () => {
      Library.saveCanvas($('#tpl-canvas'), 'filmlab-' + tpl().id + '.png');
      Util.toast(I18N.lang === 'zh' ? '已存入本地图库' : 'Saved to local library');
    });
    $('#tpl-reset').addEventListener('click', reset);

    const localLibPick = document.getElementById('tpl-library-pick');
    if(localLibPick) localLibPick.addEventListener('click', () => {
      if(!window.Library || !Library.openPicker) return;
      const slot = state.activeSlot;
      Library.openPicker(file => { loadImageFile(file, slot); });
    });

    // 2026-12-24: per-photo halftone controls (state.htBy[tplId][slot]).
    [['tpl-pitch','density',1],['tpl-dot-size','size',100],['tpl-dot-contrast','contrast',100],['tpl-dot-brightness','brightness',100],['tpl-dot-angle','angle',1]].forEach(([id,key,scale]) => {
      const el = document.getElementById(id); if(!el) return;
      el.addEventListener('input', () => { activeHt()[key] = Number(el.value) / scale; syncHalftoneUI(); renderAll(); });
    });
    const htShape = document.getElementById('tpl-dot-shape');
    if(htShape){ htShape.addEventListener('change', () => { activeHt().shape = htShape.value; syncHalftoneUI(); renderAll(); }); }
    const htColor = document.getElementById('tpl-dot-color');
    if(htColor){ htColor.addEventListener('input', () => { activeHt().color = htColor.value; syncHalftoneUI(); renderAll(); }); }
    const htColorMode = document.getElementById('tpl-dot-colormode');
    if(htColorMode){ htColorMode.addEventListener('change', () => { activeHt().colorMode = htColorMode.value; syncHalftoneUI(); renderAll(); }); }
    const htInvert = document.getElementById('tpl-dot-invert');
    if(htInvert){ htInvert.addEventListener('change', () => { activeHt().invert = htInvert.checked; syncHalftoneUI(); renderAll(); }); }
    const htOn = document.getElementById('tpl-halftone-on');
    if(htOn){ htOn.addEventListener('change', () => { activeHt().on = htOn.checked; syncHalftoneUI(); renderAll(); }); }
    syncHalftoneUI();

    // 2026-12-24: per-photo zoom / position / flips, plus direct drag & wheel on the preview canvas.
    [['tpl-photo-zoom','zoom',100],['tpl-photo-x','x',100],['tpl-photo-y','y',100],['tpl-photo-rotate','rotate',1],['tpl-photo-brightness','brightness',100],['tpl-photo-contrast','contrast',100],['tpl-photo-saturation','saturation',100],['tpl-photo-blur','blur',1]].forEach(([id,key,scale]) => {
      const el = document.getElementById(id); if(!el) return;
      el.addEventListener('input', () => { activeAdj()[key] = Number(el.value) / scale; syncTransformUI(); renderAll(); });
    });
    const phReset = document.getElementById('tpl-photo-reset');
    if(phReset) phReset.addEventListener('click', () => { Object.assign(activeAdj(), ADJ_DEFAULTS); syncTransformUI(); renderAll(); });
    const phFlipH = document.getElementById('tpl-photo-fliph');
    if(phFlipH) phFlipH.addEventListener('change', () => { activeAdj().flipH = phFlipH.checked; syncTransformUI(); renderAll(); });
    const phFlipV = document.getElementById('tpl-photo-flipv');
    if(phFlipV) phFlipV.addEventListener('change', () => { activeAdj().flipV = phFlipV.checked; syncTransformUI(); renderAll(); });
    const phGray = document.getElementById('tpl-photo-grayscale');
    if(phGray) phGray.addEventListener('change', () => { activeAdj().grayscale = phGray.checked; syncTransformUI(); renderAll(); });
    syncTransformUI();

    const tplCanvas = document.getElementById('tpl-canvas');
    if(tplCanvas){
      let drag = null;
      function slotAt(e){
        const t = tpl(); const rc = tplCanvas.getBoundingClientRect();
        const x = (e.clientX - rc.left) * tplCanvas.width / rc.width;
        const y = (e.clientY - rc.top) * tplCanvas.height / rc.height;
        for(let i = t.slots - 1; i >= 0; i--){
          const g = t.slotsGeom[i]; if(!g) continue;
          const sx = g.nx * tplCanvas.width, sy = g.ny * tplCanvas.height, sw = g.nw * tplCanvas.width, sh = g.nh * tplCanvas.height;
          if(x >= sx && x <= sx + sw && y >= sy && y <= sy + sh) return i;
        }
        return -1;
      }
      tplCanvas.addEventListener('pointerdown', e => {
        if(e.button !== undefined && e.button !== 0) return;
        const i = slotAt(e); if(i < 0) return;
        if(state.activeSlot !== i) selectSlot(i);
        const a = activeAdj();
        drag = { pointerId:e.pointerId, sx:e.clientX, sy:e.clientY, ox:a.x, oy:a.y, rect:tplCanvas.getBoundingClientRect() };
        try{ tplCanvas.setPointerCapture(e.pointerId); }catch(err){}
        e.preventDefault();
      });
      tplCanvas.addEventListener('pointermove', e => {
        if(!drag || e.pointerId !== drag.pointerId) return;
        const a = activeAdj();
        const dx = (e.clientX - drag.sx) / drag.rect.width;
        const dy = (e.clientY - drag.sy) / drag.rect.height;
        a.x = Math.max(-0.5, Math.min(0.5, drag.ox + dx));
        a.y = Math.max(-0.5, Math.min(0.5, drag.oy + dy));
        syncTransformUI(); renderAll();
      });
      const endDrag = e => { if(drag && e.pointerId === drag.pointerId) drag = null; };
      tplCanvas.addEventListener('pointerup', endDrag);
      tplCanvas.addEventListener('pointercancel', endDrag);
      tplCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        const i = slotAt(e); if(i >= 0 && i !== state.activeSlot) selectSlot(i);
        if(state.activeSlot < 0) return;
        const a = activeAdj();
        const d = e.deltaY < 0 ? 0.05 : -0.05;
        a.zoom = Math.max(1, Math.min(3, Math.round((a.zoom + d) * 100) / 100));
        syncTransformUI(); renderAll();
      }, { passive:false });
      tplCanvas.addEventListener('dblclick', e => {
        const i = slotAt(e); if(i >= 0 && i !== state.activeSlot) selectSlot(i);
        Object.assign(activeAdj(), ADJ_DEFAULTS);
        syncTransformUI(); renderAll();
      });
    }

    $('#tpl-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if(f) loadImageFile(f, pendingSlot);
    });
    $('#tpl-bg-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if(!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => { state.bgCustom = img; buildBg(); renderAll(); };
      img.src = url;
    });

    /* 拖拽换图：放进第一个空槽 */
    const drop = $('#tplDrop');
    ['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => {
      e.preventDefault(); e.stopPropagation(); drop.classList.add('drag');
    }));
    drop.addEventListener('dragleave', e => { if(!drop.contains(e.relatedTarget)) drop.classList.remove('drag'); });
    drop.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation(); drop.classList.remove('drag');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if(f) loadImageFile(f, firstEmptySlot());
    });

    document.addEventListener('filmlab:language', () => {
      buildGallery(); buildSlots(); buildTexts(); buildBg(); syncHalftoneUI(); syncTransformUI(); renderAll();
    });
  }

  function begin(){
    bind();
    renderAll();
    loadSamples();
  }

  /* 照片库/归档选择器把图送进来时用 */
  function addPhoto(file){
    const t = tpl();
    let slot = state.activeSlot;
    if(!(slot >= 0 && slot < t.slots)) slot = 0;
    loadImageFile(file, slot);
  }

  return { begin, addPhoto, renderAll };
})();
