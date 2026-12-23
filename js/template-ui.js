/* ==================== FILMLAB · 模板主题 UI（THEME 03） ==================== */
window.TemplateTheme = (function(){
  const $ = Util.$, $$ = Util.$$;

  const state = {
    tplId: 'paper-collage',
    photos: {},      /* slotIdx -> Image */
    names: {},       /* slotIdx -> original file name */
    texts: {},       /* tplId -> {key: value} */
    fonts: {},       /* tplId -> {key: fontId} */
    aligns: {},      /* tplId -> {key: align} */
    bg: {},          /* tplId -> bgId */
    filters: {},     /* slotIdx -> filterId */
    pitch: 7,
    bgCustom: null,
    predicted: false,
    userPicked: false,
  };

  const tpl = () => TPL_ENGINE.tplById(state.tplId);
  let inited = false;

  function t(key){ return I18N.t(key); }

  /* ---------------- 渲染 ---------------- */
  function renderAll(){
    const canvas = $('#tpl-canvas');
    TPL_ENGINE.render(canvas, state);
    const t = tpl();
    const el = $('#tpl-dim');
    if(el) el.textContent = t.ratio[0] + ':' + t.ratio[1] + ' · ' + canvas.width + ' × ' + canvas.height;
    renderMinis();
    photoNamesText();
  }
  function photoNamesText(){
    const el = $('#tpl-photo-name'); if(!el) return;
    const used = Object.keys(state.photos).filter(k => state.photos[k]);
    if(!used.length){ el.textContent = ''; return; }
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
        buildSlots(); buildTexts(); buildBg();
        renderAll();
      });
    });
  }

  /* ---------------- 照片槽 ---------------- */
  function buildSlots(){
    const box = $('#tpl-slots'); if(!box) return;
    const tp = tpl();
    const list = TPL_DATA.filterList();
    box.innerHTML = '';
    for(let i=0;i<tp.slots;i++){
      const item = document.createElement('div');
      item.className = 'tpl-slot';
      const img = state.photos[i];
      item.innerHTML =
        '<div class="tpl-slot-thumb" data-slot="' + i + '">' +
          (img ? '<img alt="" src="' + img.src + '">' : '<span class="tpl-slot-empty">' + (I18N.lang==='zh'?'空':'EMPTY') + '</span>') +
        '</div>' +
        '<div class="tpl-slot-ops">' +
          '<button type="button" class="ig-btn tpl-slot-pick" data-slot="' + i + '">' + t('selectImage') + '</button>' +
          '<select class="tpl-slot-filter" data-slot="' + i + '" aria-label="' + t('filter') + '">' +
            list.map(f => '<option value="' + f.id + '"' + ((state.filters[i]||'') === f.id ? ' selected' : '') + '>' + f.name[I18N.lang] + '</option>').join('') +
          '</select>' +
        '</div>';
      box.appendChild(item);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'tpl-slot-del'; del.dataset.slot = i;
      del.textContent = '×'; del.title = t('removeImageBtn');
      item.querySelector('.tpl-slot-thumb').appendChild(del);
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
      buildSlots(); buildTexts(); buildBg(); buildGallery(); renderAll();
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
    const bgHead = box.previousElementSibling, bgKick = bgHead && bgHead.previousElementSibling, pitchRow = box.nextElementSibling;
    if(bgHead) bgHead.style.display = showBg ? '' : 'none';
    if(bgKick) bgKick.style.display = showBg ? '' : 'none';
    if(pitchRow) pitchRow.style.display = showBg ? '' : 'none';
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

  /* ---------------- 杂项 ---------------- */
  function say(msg){
    const el = $('#tpl-msg');
    if(el){ el.textContent = msg || ''; clearTimeout(say._t); say._t = setTimeout(() => { el.textContent = ''; }, 6000); }
  }
  function reset(){
    state.photos = {}; state.texts = {}; state.fonts = {}; state.aligns = {}; state.bg = {};
    state.filters = {}; state.bgCustom = null; state.predicted = false; state.userPicked = false; state.tplId = 'paper-collage';
    state.names = {}; state.pitch = 7;
    const pitchEl = $('#tpl-pitch'); if(pitchEl) pitchEl.value = '7';
    buildSlots(); buildTexts(); buildBg(); buildGallery(); renderAll();
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind(){
    if(inited) return;
    inited = true;
    buildGallery(); buildSlots(); buildTexts(); buildBg();

    $('#tpl-export').addEventListener('click', () => {
      TPL_ENGINE.exportPNG($('#tpl-canvas'), state).then(() => Util.toast(t('exported')));
    });
    const saveBtn = $('#tpl-save-library');
    if(saveBtn) saveBtn.addEventListener('click', () => {
      Library.saveCanvas($('#tpl-canvas'), 'filmlab-' + tpl().id + '.png');
      Util.toast(I18N.lang === 'zh' ? '已存入本地图库' : 'Saved to local library');
    });
    $('#tpl-reset').addEventListener('click', reset);

    $('#tpl-pitch').addEventListener('input', e => {
      state.pitch = parseInt(e.target.value, 10) || 7;
      renderAll();
    });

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
      buildGallery(); buildSlots(); buildTexts(); buildBg(); renderAll();
    });
  }

  function begin(){
    bind();
    renderAll();
  }

  /* 照片库/归档选择器把图送进来时用 */
  function addPhoto(file){
    loadImageFile(file, firstEmptySlot());
  }

  return { begin, addPhoto, renderAll };
})();
