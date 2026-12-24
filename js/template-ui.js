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
    bgBySlot: {},    /* tplId -> {0: bgId} top/left background for split-v / split-h (per-photo) */
    filters: {},     /* slotIdx -> filterId */
    htBy: {},        /* tplId -> [ {on, density, ...} ] independent halftone setting per slot */
    activeSlot: 0,   /* slot selected in the 照片 tab / 样式 tab */
    photoAdj: {},    /* tplId -> [{zoom:1, x:0, y:0}] independent photo scale/pan per slot */
    slotBoxes: {},   /* tplId -> [{nx,ny,nw,nh}] resizable photo frame geometry per slot */
    bgCustom: null,
    bgCustomFile: null,  /* File for restoring a custom background */
    photoFiles: {},      /* slotIdx -> original File for the active template */
    photoSets: {},       /* tplId -> {photos,names,filters,photoFiles,bgCustom,bgCustomFile} */
    savedDesigns: {},    /* tplId -> saved design record loaded from IndexedDB */
    textScales: {},      /* tplId -> { key: font-size scale (1 = default) } */
    textColors: {},      /* tplId -> { key: '#hex' } */
    extraTexts: {},      /* tplId -> [ {id,text,nx,ny,nw,size,color,font,align} ] */
    textPos: {},         /* tplId -> { key: {nx,ny} } movable built-in text positions */
    textHidden: {},      /* tplId -> { key: true } built-in texts deleted by user */
    cardPos: {},         /* tplId -> {nx,ny} movable system-prompt card position */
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

  /* ---------------- 每个版型各自的一组图片 / 滤镜 / 自定义背景 ---------------- */
  function blankPhotoSet(){ return { photos:{}, names:{}, filters:{}, photoFiles:{}, bgCustom:null, bgCustomFile:null }; }
  function usePhotoSet(){
    let ps=state.photoSets[state.tplId];
    if(!ps){ ps=blankPhotoSet(); state.photoSets[state.tplId]=ps; }
    state.photos=ps.photos; state.names=ps.names; state.filters=ps.filters; state.photoFiles=ps.photoFiles || (ps.photoFiles={}); state.bgCustom=ps.bgCustom || null; state.bgCustomFile=ps.bgCustomFile || null;
    return ps;
  }
  function syncPhotoSetScalars(){
    const ps=state.photoSets[state.tplId]; if(!ps) return;
    ps.bgCustom=state.bgCustom; ps.bgCustomFile=state.bgCustomFile;
  }
  usePhotoSet();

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
  const ADJ_DEFAULTS = { zoom:1, x:0, y:0, flipH:false, flipV:false, rotate:0, brightness:1, contrast:1, saturation:1, blur:0, grayscale:false, borderOn:null, borderWidth:null, borderColor:'' };
  function adjList(t){
    t = t || tpl();
    if(!state.photoAdj[t.id]) state.photoAdj[t.id] = [];
    const arr = state.photoAdj[t.id];
    for(let i=0;i<t.slots;i++) if(!arr[i]) arr[i] = Object.assign({}, ADJ_DEFAULTS);
    return arr;
  }
  function activeAdj(){ const t = tpl(); const arr = adjList(t); if(state.activeSlot < 0 || state.activeSlot >= t.slots) state.activeSlot = 0; return arr[state.activeSlot]; }
  function boxList(t){
    t = t || tpl();
    if(!state.slotBoxes[t.id]) state.slotBoxes[t.id] = [];
    const arr = state.slotBoxes[t.id];
    for(let i=0;i<t.slots;i++){
      if(!arr[i]){ const g = t.slotsGeom[i]; arr[i] = {nx:g.nx, ny:g.ny, nw:g.nw, nh:g.nh}; }
    }
    return arr;
  }
  function defaultSlotBox(t, i){ const g = t.slotsGeom[i]; return {nx:g.nx, ny:g.ny, nw:g.nw, nh:g.nh}; }
  function borderStateFor(t, i){
    const g = t.slotsGeom[i] || {};
    const a = (state.photoAdj[t.id] && state.photoAdj[t.id][i]) || {};
    const on = (a.borderOn === null || a.borderOn === undefined) ? !!g.frame : !!a.borderOn;
    const width = (typeof a.borderWidth === 'number') ? a.borderWidth : (g.frameW != null ? g.frameW : (g.frame === 'polaroid' ? 0.05 : 0.012));
    return {on, width, color:(/^#[0-9a-f]{6}$/i.test(a.borderColor||'') ? a.borderColor : '#fbfbf7'), polaroid:g.frame === 'polaroid'};
  }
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
    const bs = borderStateFor(tpl(), state.activeSlot);
    const bOn = document.getElementById('tpl-photo-border-on'); if(bOn) bOn.checked = bs.on;
    const bW = document.getElementById('tpl-photo-border-width'); if(bW){ bW.value = Math.round(bs.width*1000); bW.disabled = !!bs.polaroid; }
    const bWv = document.getElementById('tpl-photo-border-width-val'); if(bWv) bWv.textContent = (bs.width*100).toFixed(1)+'%';
    const bC = document.getElementById('tpl-photo-border-color'); if(bC) bC.value = bs.color;
    syncCardPosUI();
  }
  function syncCardPosUI(){
    const t = tpl(); const box = document.getElementById('tpl-card-pos'); if(!box) return;
    if(!t.card){ box.hidden = true; return; }
    box.hidden = false;
    const base = t.card.pos || {}; const ov = state.cardPos[t.id] || {};
    const nx = (typeof ov.nx === 'number' ? ov.nx : base.nx) || 0;
    const ny = (typeof ov.ny === 'number' ? ov.ny : base.ny) || 0;
    const x = document.getElementById('tpl-card-x'), y = document.getElementById('tpl-card-y');
    if(x){ x.value = Math.round(nx*100); }
    if(y){ y.value = Math.round(ny*100); }
    const xv = document.getElementById('tpl-card-x-val'); if(xv) xv.textContent = Math.round(nx*100) + '%';
    const yv = document.getElementById('tpl-card-y-val'); if(yv) yv.textContent = Math.round(ny*100) + '%';
  }
  function selectSlot(i){
    const t = tpl(); if(i < 0 || i >= t.slots) return;
    state.activeSlot = i;
    document.querySelectorAll('.tpl-slot').forEach((el,n) => el.classList.toggle('is-active', n === i));
    buildBg();
    syncActivePhotoUI(); syncHalftoneUI(); syncTransformUI(); placeBoxOverlay();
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
  function placeBoxOverlay(){
    const ov = document.getElementById('tpl-box-overlay'); if(!ov) return;
    const cv = document.getElementById('tpl-canvas'), drop = document.getElementById('tplDrop');
    if(!cv || !drop){ ov.hidden = true; return; }
    const cr0 = cv.getBoundingClientRect(), dr = drop.getBoundingClientRect();
    if(!cr0.width || !cr0.height){ ov.hidden = true; return; }
    const t = tpl(); const b = boxList(t)[state.activeSlot];
    if(!b){ ov.hidden = true; return; }
    ov.style.left = (cr0.left - dr.left - drop.clientLeft) + 'px';
    ov.style.top = (cr0.top - dr.top - drop.clientTop) + 'px';
    ov.style.width = cr0.width + 'px'; ov.style.height = cr0.height + 'px';
    const bx = document.getElementById('tpl-box-box');
    if(bx){ bx.style.left = (b.nx*100)+'%'; bx.style.top = (b.ny*100)+'%'; bx.style.width = (b.nw*100)+'%'; bx.style.height = (b.nh*100)+'%'; }
    ov.hidden = false;
  }

  function renderAll(){
    const canvas = $('#tpl-canvas');
    TPL_ENGINE.render(canvas, renderStateFor());
    const t = tpl();
    const el = $('#tpl-dim');
    if(el) el.textContent = t.ratio[0] + ':' + t.ratio[1] + ' · ' + canvas.width + ' × ' + canvas.height;
    renderMinis();
    photoNamesText();
    placeBoxOverlay();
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
      chip.addEventListener('click', () => switchTemplate(chip.dataset.id));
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
      delete state.photos[si]; delete state.names[si]; delete state.photoFiles[si];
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
      state.photoFiles[slotIdx] = file;
      /* 2026-12-24: 不再自动跳到“系统提示”等推荐版型。推荐徽标仍保留，但选图不会改变当前版型。 */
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
    const cardKeys = {}; cardFields(t).forEach(x => { cardKeys[x.key] = true; });
    const fields = (t.texts || []).concat(cardFields(t)).filter(f => !(state.textHidden[t.id] && state.textHidden[t.id][f.key]));
    box.innerHTML = '';
    fields.forEach(f => {
      const val = (state.texts[t.id] && state.texts[t.id][f.key] !== undefined) ? state.texts[t.id][f.key] : (f.def[I18N.lang] || '');
      const font = (state.fonts[t.id] && state.fonts[t.id][f.key]) || f.font || 'hand';
      const align = (state.aligns[t.id] && state.aligns[t.id][f.key]) || f.align || 'left';
      const scale = (state.textScales[t.id] && state.textScales[t.id][f.key] != null) ? state.textScales[t.id][f.key] : 1;
      const color = (state.textColors[t.id] && state.textColors[t.id][f.key]) || f.color || '#2b211b';
      const scalePct = Math.round(scale*100);
      const label = f.label ? f.label[I18N.lang] : f.key;
      const isCardField = !!cardKeys[f.key];
      const tp = (state.textPos[t.id] && state.textPos[t.id][f.key]) || {};
      const posX = Math.round(((tp.nx != null ? tp.nx : (f.nx != null ? f.nx : 0.5)) * 100));
      const posY = Math.round(((tp.ny != null ? tp.ny : (f.ny != null ? f.ny : 0.5)) * 100));
      const posHtml = isCardField ? '' :
        '<div class="tpl-extra-range"><span>' + I18N.t('tplPhotoX') + '</span><input type="range" class="tpl-text-pos-x" data-key="' + f.key + '" min="0" max="90" step="1" value="' + posX + '" aria-label="' + label + ' ' + I18N.t('tplPhotoX') + '"><output>' + posX + '%</output></div>' +
        '<div class="tpl-extra-range"><span>' + I18N.t('tplPhotoY') + '</span><input type="range" class="tpl-text-pos-y" data-key="' + f.key + '" min="0" max="95" step="1" value="' + posY + '" aria-label="' + label + ' ' + I18N.t('tplPhotoY') + '"><output>' + posY + '%</output></div>';
      const delHtml = isCardField ? '' : '<button type="button" class="tpl-text-del" data-key="' + f.key + '" title="' + I18N.t('remove') + '" aria-label="' + label + ' ' + I18N.t('remove') + '">×</button>';
      const wrap = document.createElement('div');
      wrap.className = 'tpl-text-item';
      wrap.innerHTML =
        '<div class="tpl-text-labelrow"><label class="tpl-text-label">' + label + '</label>' + delHtml + '</div>' +
        '<textarea class="tpl-text-input" data-key="' + f.key + '" rows="2" maxlength="260">' + Util.esc(val) + '</textarea>' +
        '<div class="tpl-text-ops">' +
          '<select class="tpl-text-font" data-key="' + f.key + '" aria-label="font">' +
            TPL_DATA.FONTS.map(x => '<option value="' + x.id + '"' + (x.id === font ? ' selected' : '') + '>' + x.name[I18N.lang] + '</option>').join('') +
          '</select>' +
          '<select class="tpl-text-align" data-key="' + f.key + '" aria-label="align">' +
            ['left','center','right'].map(a => '<option value="' + a + '"' + (a === align ? ' selected' : '') + '>' + (I18N.lang==='zh' ? ({left:'左对齐',center:'居中',right:'右对齐'}[a]) : a) + '</option>').join('') +
          '</select>' +
        '</div>' +
        '<div class="tpl-text-style">' +
          '<label class="tpl-text-size"><span>' + I18N.t('tplTextSize') + '</span><input type="range" class="tpl-text-scale" data-key="' + f.key + '" min="60" max="220" step="5" value="' + scalePct + '" aria-label="' + label + ' ' + I18N.t('tplTextSize') + '"><output>' + scalePct + '%</output></label>' +
          '<label class="tpl-text-color-field"><span>' + I18N.t('tplTextColor') + '</span><input type="color" class="tpl-text-color" data-key="' + f.key + '" value="' + color + '" aria-label="' + label + ' ' + I18N.t('tplTextColor') + '"></label>' +
        '</div>' + posHtml;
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
    box.querySelectorAll('.tpl-text-scale').forEach(inp => inp.addEventListener('input', () => {
      const sc = Number(inp.value) / 100;
      (state.textScales[t.id] = state.textScales[t.id] || {})[inp.dataset.key] = sc;
      const out = inp.parentElement && inp.parentElement.querySelector('output'); if(out) out.textContent = Math.round(sc*100) + '%';
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-color').forEach(inp => inp.addEventListener('input', () => {
      (state.textColors[t.id] = state.textColors[t.id] || {})[inp.dataset.key] = inp.value;
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-pos-x').forEach(inp => inp.addEventListener('input', () => {
      const t2 = tpl(); const key = inp.dataset.key;
      (state.textPos[t2.id] = state.textPos[t2.id] || {});
      state.textPos[t2.id][key] = Object.assign({}, state.textPos[t2.id][key] || {}, {nx:Number(inp.value)/100});
      const out = inp.parentElement.querySelector('output'); if(out) out.textContent = inp.value + '%';
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-pos-y').forEach(inp => inp.addEventListener('input', () => {
      const t2 = tpl(); const key = inp.dataset.key;
      (state.textPos[t2.id] = state.textPos[t2.id] || {});
      state.textPos[t2.id][key] = Object.assign({}, state.textPos[t2.id][key] || {}, {ny:Number(inp.value)/100});
      const out = inp.parentElement.querySelector('output'); if(out) out.textContent = inp.value + '%';
      renderAll();
    }));
    box.querySelectorAll('.tpl-text-del').forEach(btn => btn.addEventListener('click', () => {
      const t2 = tpl(); (state.textHidden[t2.id] = state.textHidden[t2.id] || {})[btn.dataset.key] = true;
      buildTexts(); renderAll();
    }));
    buildExtraTexts();
  }

  function extraList(t){
    t = t || tpl();
    if(!Array.isArray(state.extraTexts[t.id])) state.extraTexts[t.id] = [];
    return state.extraTexts[t.id];
  }
  function addExtraText(){
    const t = tpl(), list = extraList(t);
    const n = list.length;
    const text = I18N.lang === 'zh' ? '新文字' : 'New text';
    const uid = 'x' + Date.now().toString(36) + Math.floor(Math.random()*1000).toString(36);
    list.push({ id:uid, text:text, nx:0.10, ny:Math.min(0.82, 0.16 + (n % 6)*0.09), nw:0.80, size:0.045, color:(t.cat === 'ins' ? '#ffffff' : '#2b211b'), font:'hand', align:'center' });
    buildExtraTexts(); renderAll();
  }
  function buildExtraTexts(){
    const box = document.getElementById('tpl-extra-texts'); if(!box) return;
    const t = tpl(), list = extraList(t);
    if(!list.length){ box.innerHTML = '<p class="tpl-extra-empty">' + I18N.t('tplExtraEmpty') + '</p>'; return; }
    box.innerHTML = list.map((ex, i) => {
      const eid = Util.esc(ex.id);
      const font = ex.font || 'hand';
      const align = ex.align || 'center';
      const sz = Math.round((ex.size == null ? 0.045 : ex.size)*1000);
      const nx = Math.round((ex.nx == null ? 0.10 : ex.nx)*100);
      const ny = Math.round((ex.ny == null ? 0.16 : ex.ny)*100);
      return '<div class="tpl-extra-item" data-exid="' + eid + '">' +
        '<div class="tpl-extra-item-head"><b>' + (I18N.lang === 'zh' ? '额外文字 ' : 'Extra text ') + (i+1) + '</b><button type="button" class="tpl-extra-del" data-exid="' + eid + '" title="' + I18N.t('remove') + '">×</button></div>' +
        '<textarea class="tpl-extra-input" rows="2" maxlength="260" placeholder="' + I18N.t('tplExtraPlaceholder') + '">' + Util.esc(ex.text || '') + '</textarea>' +
        '<div class="tpl-text-ops">' +
          '<select class="tpl-extra-font" aria-label="font">' + TPL_DATA.FONTS.map(x => '<option value="' + x.id + '"' + (x.id === font ? ' selected' : '') + '>' + x.name[I18N.lang] + '</option>').join('') + '</select>' +
          '<select class="tpl-extra-align" aria-label="align">' + ['left','center','right'].map(a => '<option value="' + a + '"' + (a === align ? ' selected' : '') + '>' + (I18N.lang==='zh' ? ({left:'左对齐',center:'居中',right:'右对齐'}[a]) : a) + '</option>').join('') + '</select>' +
          '<input type="color" class="tpl-extra-color" value="' + (ex.color || '#2b211b') + '" aria-label="' + I18N.t('tplTextColor') + '">' +
        '</div>' +
        '<div class="tpl-extra-range"><span>' + I18N.t('tplTextSize') + '</span><input type="range" class="tpl-extra-size" min="15" max="140" step="5" value="' + sz + '"><output>' + (sz/10) + '%</output></div>' +
        '<div class="tpl-extra-range"><span>' + I18N.t('tplPhotoX') + '</span><input type="range" class="tpl-extra-x" min="0" max="60" step="1" value="' + nx + '"><output>' + nx + '%</output></div>' +
        '<div class="tpl-extra-range"><span>' + I18N.t('tplPhotoY') + '</span><input type="range" class="tpl-extra-y" min="5" max="95" step="1" value="' + ny + '"><output>' + ny + '%</output></div>' +
      '</div>';
    }).join('');
    const lookup = id => list.find(ex => ex.id === id);
    box.querySelectorAll('.tpl-extra-input').forEach(ta => ta.addEventListener('input', () => { const ex = lookup(ta.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.text = ta.value; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-font').forEach(sel => sel.addEventListener('change', () => { const ex = lookup(sel.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.font = sel.value; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-align').forEach(sel => sel.addEventListener('change', () => { const ex = lookup(sel.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.align = sel.value; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-color').forEach(inp => inp.addEventListener('input', () => { const ex = lookup(inp.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.color = inp.value; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-size').forEach(inp => inp.addEventListener('input', () => { const ex = lookup(inp.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.size = Number(inp.value)/1000; const o = inp.parentElement.querySelector('output'); if(o) o.textContent = (Number(inp.value)/10)+'%'; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-x').forEach(inp => inp.addEventListener('input', () => { const ex = lookup(inp.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.nx = Number(inp.value)/100; const o = inp.parentElement.querySelector('output'); if(o) o.textContent = inp.value+'%'; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-y').forEach(inp => inp.addEventListener('input', () => { const ex = lookup(inp.closest('.tpl-extra-item').dataset.exid); if(ex){ ex.ny = Number(inp.value)/100; const o = inp.parentElement.querySelector('output'); if(o) o.textContent = inp.value+'%'; renderAll(); } }));
    box.querySelectorAll('.tpl-extra-del').forEach(btn => btn.addEventListener('click', () => { const id = btn.dataset.exid; const i = list.findIndex(ex => ex.id === id); if(i >= 0) list.splice(i,1); buildExtraTexts(); renderAll(); }));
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
    const bgHead = document.getElementById('tpl-bg-title'), bgKick = document.getElementById('tpl-bg-kicker'), bgNote = document.getElementById('tpl-bg-note');
    const dotCtl = document.getElementById('tpl-dot-controls');
    if(bgHead) bgHead.style.display = showBg ? '' : 'none';
    if(bgKick) bgKick.style.display = showBg ? '' : 'none';
    if(bgNote) bgNote.style.display = showBg ? '' : 'none';
    // Halftone is now a per-photo toggle on every template, so keep its controls always available.
    if(dotCtl) dotCtl.style.display = '';
    if(!showBg){ box.innerHTML = ''; return; }
    const splitBgNow = (t.id === 'split-v' || t.id === 'split-h');
    if(bgNote) bgNote.textContent = splitBgNow ? I18N.t('tplBgSplit', {n:state.activeSlot+1}) : I18N.t('tplBgShared');
    const isSplitBg = (t.id === 'split-v' || t.id === 'split-h');
    const splitTop = isSplitBg && state.activeSlot === 0;
    const topDefault = t.id === 'split-v' ? (t.topBg || 'paper') : (t.leftBg || 'paper');
    const cur = splitTop ? ((state.bgBySlot[t.id] && state.bgBySlot[t.id][0]) || topDefault) : ((state.bg && state.bg[t.id]) || t.bg);
    let html = TPL_DATA.BACKGROUNDS.map(b =>
      '<button type="button" class="tpl-bgchip' + (b.id === cur && !state.bgCustom ? ' sel' : '') + '" data-id="' + b.id + '"><span class="tpl-bgsw ' + b.id + '"></span>' + b.name[I18N.lang] + '</button>'
    ).join('');
    html += '<button type="button" class="tpl-bgchip' + (state.bgCustom ? ' sel' : '') + '" data-id="custom"><span class="tpl-bgsw custom">+</span>' + (I18N.lang==='zh' ? '自定义上传' : 'Upload') + '</button>';
    box.innerHTML = html;
    box.querySelectorAll('.tpl-bgchip').forEach(chip => chip.addEventListener('click', () => {
      const id = chip.dataset.id;
      if(id === 'custom'){ $('#tpl-bg-file').click(); return; }
      if(isSplitBg && state.activeSlot === 0){
        state.bgBySlot[t.id] = state.bgBySlot[t.id] || {}; state.bgBySlot[t.id][0] = id;
      } else {
        state.bg[t.id] = id;
      }
      state.bgCustom = null; state.bgCustomFile = null; syncPhotoSetScalars();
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
  /* ---------------- 每个版型一套设计：保存 / 自动恢复（IndexedDB） ---------------- */
  const DESIGN_DB = 'filmlab-template-designs', DESIGN_STORE = 'designs', LAST_TEMPLATE_KEY = 'filmlab-tpl-last-v1';
  let designDbPromise = null, designsLoading = null;
  function designDb(){
    if(!window.indexedDB) return Promise.reject(new Error('IndexedDB unavailable'));
    if(designDbPromise) return designDbPromise;
    designDbPromise = new Promise((resolve,reject) => {
      const rq = indexedDB.open(DESIGN_DB, 1);
      rq.onupgradeneeded = () => { const db = rq.result; if(!db.objectStoreNames.contains(DESIGN_STORE)) db.createObjectStore(DESIGN_STORE, {keyPath:'id'}); };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error || new Error('IndexedDB error'));
    });
    return designDbPromise;
  }
  function getAllDesigns(){
    return designDb().then(db => new Promise((resolve,reject) => {
      const req = db.transaction(DESIGN_STORE, 'readonly').objectStore(DESIGN_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []); req.onerror = () => reject(req.error);
    }));
  }
  function putDesign(rec){
    return designDb().then(db => new Promise((resolve,reject) => {
      const tx = db.transaction(DESIGN_STORE, 'readwrite'); tx.objectStore(DESIGN_STORE).put(rec);
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
    }));
  }
  function deleteDesign(id){
    return designDb().then(db => new Promise(resolve => {
      const tx = db.transaction(DESIGN_STORE, 'readwrite'); tx.objectStore(DESIGN_STORE).delete(id);
      tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); tx.onabort = () => resolve();
    })).catch(() => {});
  }
  function cloneData(v){ try{ return JSON.parse(JSON.stringify(v)); }catch(err){ return v; } }
  function fileFromPublishedBlob(b){
    if(!b || !b.__blob || !b.data) return null;
    try{
      const comma = String(b.data).indexOf(','); const bin = atob(String(b.data).slice(comma+1));
      const bytes = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      return new File([bytes], b.name || 'published-photo.jpg', {type:b.type || 'image/jpeg'});
    }catch(err){ console.warn('published blob decode failed', err); return null; }
  }
  function imageFromFile(file){
    return new Promise(resolve => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = url;
    });
  }
  function designRecord(){
    const id = state.tplId;
    const files = [];
    Object.keys(state.photos).forEach(k => { const i = +k; if(state.photos[i] && state.photoFiles && state.photoFiles[i]) files.push({slot:i, file:state.photoFiles[i]}); });
    return {
      id, version:2, savedAt:Date.now(),
      texts:cloneData(state.texts[id] || {}), fonts:cloneData(state.fonts[id] || {}), aligns:cloneData(state.aligns[id] || {}),
      textScales:cloneData(state.textScales[id] || {}), textColors:cloneData(state.textColors[id] || {}), extraTexts:cloneData(state.extraTexts[id] || []),
      textPos:cloneData(state.textPos[id] || {}), textHidden:cloneData(state.textHidden[id] || {}), cardPos:cloneData(state.cardPos[id] || {}),
      bg:state.bg[id] || null, bgBySlot:cloneData(state.bgBySlot[id] || null), filters:cloneData(state.filters || {}),
      htBy:cloneData(state.htBy[id] || []), photoAdj:cloneData(state.photoAdj[id] || []), slotBoxes:cloneData(state.slotBoxes[id] || null),
      photos:files, bgCustomFile:state.bgCustomFile || null, activeSlot:state.activeSlot,
    };
  }
  async function applySavedDesign(id){
    const rec = state.savedDesigns && state.savedDesigns[id]; if(!rec) return false;
    const tt = TPL_ENGINE.tplById(id); if(!tt) return false;
    syncPhotoSetScalars();
    state.tplId = id; state.userPicked = true;
    state.texts[id] = cloneData(rec.texts || {}); state.fonts[id] = cloneData(rec.fonts || {}); state.aligns[id] = cloneData(rec.aligns || {});
    state.textScales[id] = cloneData(rec.textScales || {}); state.textColors[id] = cloneData(rec.textColors || {});
    state.extraTexts[id] = cloneData(rec.extraTexts || []);
    state.textPos[id] = cloneData(rec.textPos || {}); state.textHidden[id] = cloneData(rec.textHidden || {}); state.cardPos[id] = cloneData(rec.cardPos || {});
    if(rec.bg) state.bg[id] = rec.bg; else delete state.bg[id];
    if(rec.bgBySlot) state.bgBySlot[id] = cloneData(rec.bgBySlot); else delete state.bgBySlot[id];
    state.htBy[id] = cloneData(rec.htBy || []); state.photoAdj[id] = cloneData(rec.photoAdj || []);
    if(rec.slotBoxes) state.slotBoxes[id] = cloneData(rec.slotBoxes); else delete state.slotBoxes[id];
    const ps = blankPhotoSet(); ps.filters = cloneData(rec.filters || {});
    state.photoSets[id] = ps; usePhotoSet();
    for(const p of (rec.photos || [])){
      if(p && p.file && p.file.__blob) p.file = fileFromPublishedBlob(p.file);
      if(!p || !p.file || p.slot < 0 || p.slot >= tt.slots) continue;
      const img = await imageFromFile(p.file); if(!img) continue;
      state.photos[p.slot] = img; state.names[p.slot] = p.file.name || ''; state.photoFiles[p.slot] = p.file;
    }
    if(rec.bgCustomFile){
      if(rec.bgCustomFile.__blob) rec.bgCustomFile = fileFromPublishedBlob(rec.bgCustomFile);
      const bi = await imageFromFile(rec.bgCustomFile);
      if(bi){ state.bgCustom = bi; state.bgCustomFile = rec.bgCustomFile; ps.bgCustom = bi; ps.bgCustomFile = rec.bgCustomFile; }
    }
    state.activeSlot = Math.max(0, Math.min(rec.activeSlot || 0, tt.slots - 1));
    buildSlots(); buildTexts(); buildBg(); buildGallery(); syncHalftoneUI(); syncTransformUI(); renderAll(); updateSaveStatus();
    return true;
  }
  async function saveDesign(){
    try{
      const rec = designRecord(); await putDesign(rec);
      state.savedDesigns[rec.id] = rec;
      try{ localStorage.setItem(LAST_TEMPLATE_KEY, rec.id); }catch(err){}
      updateSaveStatus();
      Util.toast(I18N.lang === 'zh' ? ('已保存「' + tpl().name.zh + '」 · 切换版型不会覆盖它') : ('Saved “' + tpl().name.en + '” · switching templates will not overwrite it'));
    }catch(err){ Util.toast(t('tplSaveFailed', { msg:(err && err.message) || String(err) })); }
  }
  function updateSaveStatus(){
    const el = document.getElementById('tpl-save-status'); if(!el) return;
    const n = Object.keys(state.savedDesigns || {}).length;
    el.textContent = n ? (I18N.lang === 'zh' ? ('已保存 ' + n + ' 个版型 · 切回时自动恢复') : (n + ' saved layout' + (n === 1 ? '' : 's') + ' · restored when you switch back')) : (I18N.lang === 'zh' ? '每个版型单独保存，互不覆盖' : 'Save each layout separately — edits will not overwrite another');
  }
  function photoSetIsBlank(ps){ return !!ps && !Object.keys(ps.photos || {}).length && !Object.keys(ps.filters || {}).length && !ps.bgCustomFile; }
  function switchTemplate(id){
    if(!TPL_ENGINE.tplById(id) || id === state.tplId) return;
    syncPhotoSetScalars();
    state.tplId = id; state.activeSlot = 0; state.userPicked = true;
    try{ localStorage.setItem(LAST_TEMPLATE_KEY, id); }catch(err){}
    if(state.photoSets[id]){
      usePhotoSet(); buildSlots(); buildTexts(); buildBg(); syncHalftoneUI(); syncTransformUI(); renderAll(); say(''); updateSaveStatus(); return;
    }
    if(state.savedDesigns && state.savedDesigns[id]){ applySavedDesign(id); return; }
    usePhotoSet(); buildSlots(); buildTexts(); buildBg(); syncHalftoneUI(); syncTransformUI(); renderAll(); say(''); updateSaveStatus();
  }
  function loadSavedDesigns(){
    if(designsLoading) return designsLoading;
    designsLoading = getAllDesigns().then(list => {
      (list || []).forEach(rec => { if(rec && rec.id) state.savedDesigns[rec.id] = rec; });
      const pub = (window.TPL_PUBLISHED_DESIGNS && window.TPL_PUBLISHED_DESIGNS.records) || [];
      (pub || []).forEach(rec => { if(rec && rec.id && !state.savedDesigns[rec.id]) state.savedDesigns[rec.id] = rec; });
      updateSaveStatus();
      const initialId = state.tplId; let last = '';
      try{ last = localStorage.getItem(LAST_TEMPLATE_KEY) || ''; }catch(err){}
      const restoreId = (last && state.savedDesigns[last]) ? last : (state.savedDesigns[initialId] ? initialId : '');
      if(restoreId) return applySavedDesign(restoreId).then(() => { if(restoreId !== initialId && state.photoSets[initialId] && photoSetIsBlank(state.photoSets[initialId])) delete state.photoSets[initialId]; });
    }).catch(err => { console.warn('template designs unavailable', err); updateSaveStatus(); });
    return designsLoading;
  }

  function reset(){
    /* 只清空当前编辑画布；绝不删除已保存的版型副本。 */
    const id = state.tplId;
    delete state.texts[id]; delete state.fonts[id]; delete state.aligns[id]; delete state.bg[id]; delete state.bgBySlot[id];
    delete state.htBy[id]; delete state.photoAdj[id]; delete state.textScales[id]; delete state.textColors[id]; delete state.extraTexts[id];
    delete state.slotBoxes[id]; delete state.textPos[id]; delete state.textHidden[id]; delete state.cardPos[id];
    state.photoSets[id] = blankPhotoSet(); usePhotoSet();
    state.activeSlot = 0; state.predicted = false; state.userPicked = true;
    buildSlots(); buildTexts(); buildBg(); buildGallery(); syncHalftoneUI(); syncTransformUI(); renderAll(); updateSaveStatus();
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

    const saveDesignBtn = document.getElementById('tpl-save-design');
    if(saveDesignBtn) saveDesignBtn.addEventListener('click', saveDesign);
    const addTextBtn = document.getElementById('tpl-add-text');
    if(addTextBtn) addTextBtn.addEventListener('click', addExtraText);
    document.addEventListener('keydown', e => {
      if((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')){
        const ve = document.getElementById('view-editor');
        if(ve && ve.dataset.edtheme === 'template'){ e.preventDefault(); saveDesign(); }
      }
    });
    updateSaveStatus();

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
    if(phReset) phReset.addEventListener('click', () => { const t0 = tpl(); Object.assign(activeAdj(), ADJ_DEFAULTS); Object.assign(boxList(t0)[state.activeSlot], defaultSlotBox(t0, state.activeSlot)); syncTransformUI(); renderAll(); });
    const phFlipH = document.getElementById('tpl-photo-fliph');
    if(phFlipH) phFlipH.addEventListener('change', () => { activeAdj().flipH = phFlipH.checked; syncTransformUI(); renderAll(); });
    const phFlipV = document.getElementById('tpl-photo-flipv');
    if(phFlipV) phFlipV.addEventListener('change', () => { activeAdj().flipV = phFlipV.checked; syncTransformUI(); renderAll(); });
    const phGray = document.getElementById('tpl-photo-grayscale');
    if(phGray) phGray.addEventListener('change', () => { activeAdj().grayscale = phGray.checked; syncTransformUI(); renderAll(); });
    const phBorderOn = document.getElementById('tpl-photo-border-on');
    if(phBorderOn) phBorderOn.addEventListener('change', () => { activeAdj().borderOn = phBorderOn.checked; syncTransformUI(); renderAll(); });
    const phBorderWidth = document.getElementById('tpl-photo-border-width');
    if(phBorderWidth) phBorderWidth.addEventListener('input', () => { activeAdj().borderWidth = Number(phBorderWidth.value) / 1000; syncTransformUI(); renderAll(); });
    const phBorderColor = document.getElementById('tpl-photo-border-color');
    if(phBorderColor) phBorderColor.addEventListener('input', () => { activeAdj().borderColor = phBorderColor.value; syncTransformUI(); renderAll(); });
    [['tpl-card-x','nx'],['tpl-card-y','ny']].forEach(([id,key]) => {
      const el = document.getElementById(id); if(!el) return;
      el.addEventListener('input', () => { const t2 = tpl(); (state.cardPos[t2.id] = state.cardPos[t2.id] || {})[key] = Number(el.value)/100; syncCardPosUI(); renderAll(); });
    });
    syncTransformUI();

    const tplCanvas = document.getElementById('tpl-canvas');
    if(tplCanvas){
      let drag = null;
      function slotAt(e){
        const t = tpl(); const rc = tplCanvas.getBoundingClientRect();
        const x = (e.clientX - rc.left) * tplCanvas.width / rc.width;
        const y = (e.clientY - rc.top) * tplCanvas.height / rc.height;
        for(let i = t.slots - 1; i >= 0; i--){
          const g = boxList(t)[i]; if(!g) continue;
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
        const t0 = tpl(); Object.assign(activeAdj(), ADJ_DEFAULTS); Object.assign(boxList(t0)[state.activeSlot], defaultSlotBox(t0, state.activeSlot));
        syncTransformUI(); renderAll();
      });
    }

    const boxOverlay = document.getElementById('tpl-box-overlay');
    if(boxOverlay){
      let bdrag = null;
      const clamp01 = (v,a,b)=>Math.max(a,Math.min(b,v));
      boxOverlay.addEventListener('pointerdown', e => {
        const handle = e.target.closest('[data-box-handle]');
        const move = e.target.closest('[data-box-move]');
        if(!handle && !move) return;
        e.preventDefault(); e.stopPropagation();
        const cv = document.getElementById('tpl-canvas'); const rc = cv.getBoundingClientRect();
        const b = boxList(tpl())[state.activeSlot];
        bdrag = { pointerId:e.pointerId, kind:handle ? handle.dataset.boxHandle : 'move', sx:e.clientX, sy:e.clientY, rect:rc, start:{nx:b.nx, ny:b.ny, nw:b.nw, nh:b.nh} };
        try{ boxOverlay.setPointerCapture(e.pointerId); }catch(err){}
      });
      boxOverlay.addEventListener('pointermove', e => {
        if(!bdrag || e.pointerId !== bdrag.pointerId) return;
        const w = bdrag.rect.width, h = bdrag.rect.height; if(!w || !h) return;
        const dx = (e.clientX - bdrag.sx) / w, dy = (e.clientY - bdrag.sy) / h;
        const st = bdrag.start; const b = boxList(tpl())[state.activeSlot];
        let nx = st.nx, ny = st.ny, nw = st.nw, nh = st.nh;
        if(bdrag.kind === 'move'){
          nx = clamp01(st.nx + dx, 0, 1 - st.nw);
          ny = clamp01(st.ny + dy, 0, 1 - st.nh);
        } else {
          let left = st.nx, top = st.ny, right = st.nx + st.nw, bottom = st.ny + st.nh;
          const MIN = 0.08;
          if(bdrag.kind.indexOf('w') >= 0) left = clamp01(left + dx, 0, right - MIN);
          if(bdrag.kind.indexOf('e') >= 0) right = clamp01(right + dx, left + MIN, 1);
          if(bdrag.kind.indexOf('n') >= 0) top = clamp01(top + dy, 0, bottom - MIN);
          if(bdrag.kind.indexOf('s') >= 0) bottom = clamp01(bottom + dy, top + MIN, 1);
          nx = left; ny = top; nw = right - left; nh = bottom - top;
        }
        Object.assign(b, {nx, ny, nw, nh});
        renderAll();
      });
      const bend = e => { if(bdrag && e.pointerId === bdrag.pointerId) bdrag = null; };
      boxOverlay.addEventListener('pointerup', bend);
      boxOverlay.addEventListener('pointercancel', bend);
    }
    window.addEventListener('resize', placeBoxOverlay);

    $('#tpl-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if(f) loadImageFile(f, pendingSlot);
    });
    $('#tpl-bg-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if(!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => { state.bgCustom = img; state.bgCustomFile = f; syncPhotoSetScalars(); buildBg(); renderAll(); };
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
      buildGallery(); buildSlots(); buildTexts(); buildBg(); syncHalftoneUI(); syncTransformUI(); renderAll(); updateSaveStatus();
    });
  }

  function begin(){
    bind();
    renderAll();
    loadSamples();
    loadSavedDesigns();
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
