/* ==================== Filmlab · 照片条拼版模块 ==================== */
window.Booth = (function(){
  const $ = Util.$, $$ = Util.$$;
  const { LAYOUTS, FRAMES, FILTER_PRESETS, DOODLES, DOODLE_COLORS, EMOJIS, TEXTS } = DATA;

  const state = {
    layout:'4v', frame:'cream',
    photos:[], stickers:[], selectedId:null, stickerSeq:1,
    custom:{ count:4, w:2, h:3, open:false },
    filterId:'none',
    paperMargin:62, paperGap:58, paperRadius:12,
    headerTitle:'FILMLAB', footerOn:true, footerText:'FILMLAB · FILM & PHOTO',
    headerOn:true, grainOn:true,
    mirror:false, flashOn:false, delay:3, facing:'user',
    origin:'setup', shooting:false, stream:null, retakeAt:-1,
    sub:'b-setup',
  };

  const t = (key, vars) => I18N.t(key, vars);
  const frameOf = id => FRAMES.find(f => f.id === id);
  const filterOf = id => FILTER_PRESETS.find(f => f.id === id);
  const imageCache = new Map();
  let composeRaf = 0;
  function presetCss(f){
    if(!f) return '';
    const N = {br:1,ct:1,sa:1,se:0,hu:0,gr:0,bl:0};
    const c = { ...N, ...(f.css || {}) };
    const parts = [];
    if(Math.abs(c.br-1)>0.001) parts.push(`brightness(${c.br.toFixed(3)})`);
    if(Math.abs(c.ct-1)>0.001) parts.push(`contrast(${c.ct.toFixed(3)})`);
    if(Math.abs(c.sa-1)>0.001) parts.push(`saturate(${c.sa.toFixed(3)})`);
    if(c.se>0.001) parts.push(`sepia(${c.se.toFixed(3)})`);
    if(Math.abs(c.hu)>0.01) parts.push(`hue-rotate(${c.hu.toFixed(1)}deg)`);
    if(c.gr>0.001) parts.push(`grayscale(${c.gr.toFixed(3)})`);
    if(c.bl>0.02) parts.push(`blur(${c.bl.toFixed(2)}px)`);
    return parts.join(' ');
  }
  function cachedImage(src){
    let entry = imageCache.get(src);
    if(!entry){
      const img = new Image();
      entry = { img, ready:false, waiters:[] };
      img.onload = () => {
        entry.ready = true;
        entry.waiters.splice(0).forEach(resolve => resolve(img));
        if(state.sub === 'b-edit') scheduleCompose();
      };
      img.onerror = () => {
        entry.waiters.splice(0).forEach(resolve => resolve(null));
      };
      img.src = src;
      imageCache.set(src, entry);
    }
    return entry.ready ? entry.img : null;
  }
  function waitForImage(src){
    const img = cachedImage(src);
    if(img) return Promise.resolve(img);
    const entry = imageCache.get(src);
    return new Promise(resolve => entry.waiters.push(resolve));
  }
  function scheduleCompose(){
    if(composeRaf) return;
    composeRaf = requestAnimationFrame(() => {
      composeRaf = 0;
      composeStrip();
    });
  }
  function photoRatio(){
    if(state.layout !== 'custom') return 2/3;
    let w = Util.clamp(Math.round(+state.custom.w || 2), 1, 20);
    let h = Util.clamp(Math.round(+state.custom.h || 3), 1, 20);
    const ratio = w / h;
    if(ratio < 0.5){
      w = Math.min(w, 10);
      h = w * 2;
    } else if(ratio > 2.5){
      h = Math.min(h, 8);
      w = Math.round(h * 2.5);
    }
    return w / h;
  }
  function ratioMeta(){
    if(state.layout !== 'custom') return { w:2, h:3, value:2/3 };
    let w = Util.clamp(Math.round(+state.custom.w || 2), 1, 20);
    let h = Util.clamp(Math.round(+state.custom.h || 3), 1, 20);
    const ratio = w / h;
    if(ratio < 0.5){ w = Math.min(w, 10); h = w * 2; }
    else if(ratio > 2.5){ h = Math.min(h, 8); w = Math.round(h * 2.5); }
    return { w, h, value:w/h };
  }
  function customShape(){
    const n = Util.clamp(Math.round(+state.custom.count || 4), 1, 12);
    const ratio = photoRatio();
    if(n === 1) return { cols:1, rows:1 };
    if(n === 2) return ratio > 1.05 ? { cols:2, rows:1 } : { cols:1, rows:2 };
    if(n === 3) return ratio > 1.25 ? { cols:3, rows:1 } : { cols:1, rows:3 };
    if(n === 4) return { cols:2, rows:2 };
    if(n <= 6) return ratio > 1.6 ? { cols:3, rows:Math.ceil(n/3) } : { cols:2, rows:Math.ceil(n/2) };
    if(n <= 9) return { cols:3, rows:Math.ceil(n/3) };
    return { cols:4, rows:Math.ceil(n/4) };
  }
  function layoutOf(id){
    if(id === 'custom'){
      const shape = customShape();
      return { id:'custom', name:'Custom', cols:shape.cols, rows:shape.rows, css:'custom' };
    }
    return LAYOUTS.find(l => l.id === id) || LAYOUTS[0];
  }
  const required = () => {
    if(state.layout === 'custom') return Util.clamp(Math.round(+state.custom.count || 4), 1, 12);
    const l = layoutOf(state.layout);
    return l.cols * l.rows;
  };

  /* ---------- 视图切换 ---------- */
  function showSub(id){
    state.sub = id;
    $$('.bview').forEach(v => v.classList.toggle('active', v.id === id));
    $('#view-booth').classList.toggle('capturing', id === 'b-capture');
    if(id === 'b-capture'){
      syncCaptureAspect();
      syncLiveFilter();
      const sb = $('#capture-start-btn');
      if(sb) sb.disabled = !state.stream;
      requestAnimationFrame(scrollSelectedCaptureFilter);
    }
    window.scrollTo(0, 0);
  }
  function enter(){
    $('#view-booth').classList.add('active');
    showSub(state.sub);
    resumeCamera();
  }
  function resumeCamera(){
    if(state.sub === 'b-capture' && !state.stream) startCamera(state.facing);
  }
  function onLeave(){
    stopCamera();
  }

  /* ---------- 拼版几何 ---------- */
  function geometry(){
    const l = layoutOf(state.layout);
    const ratio = photoRatio();
    const M = state.paperMargin;
    const G = state.paperGap;
    const headerH = state.headerOn ? (l.cols===1 ? 244 : 224) : 46;
    if(l.cols === 1){
      const W = 940;
      const cellW = W - 2*M, cellH = Math.round(cellW/ratio);
      const H = 2*M + l.rows*cellH + (l.rows-1)*G + headerH;
      return {W, H, M, G, cellW, cellH, headerH};
    } else {
      const W = 1240;
      const cellW = Math.floor((W - 2*M - G*(l.cols-1)) / l.cols);
      const cellH = Math.round(cellW/ratio);
      const H = 2*M + l.rows*cellH + (l.rows-1)*G + headerH;
      return {W, H, M, G, cellW, cellH, headerH};
    }
  }

  /* ---------- 合成照片条 ---------- */
  function composeStrip(cv = $('#stripCanvas'), showSelection = true){
    const g = geometry();
    const fr = frameOf(state.frame);
    const activeFilter = filterOf(state.filterId);
    const activeCss = presetCss(activeFilter);
    if(!cv) return;
    cv.width = g.W; cv.height = g.H;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = fr.paper;
    ctx.fillRect(0, 0, g.W, g.H);

    const l = layoutOf(state.layout);
    const total = required();
    for(let idx=0; idx<total; idx++){
      const r = Math.floor(idx / l.cols);
      const c = idx % l.cols;
      const rowRemaining = total - r*l.cols;
      const rowCount = Math.min(l.cols, rowRemaining);
      const rowWidth = rowCount*g.cellW + (rowCount-1)*g.G;
      const rowX = (g.W - rowWidth)/2;
      const x = rowX + c*(g.cellW+g.G);
      const y = g.M + g.headerH + r*(g.cellH+g.G);
      const dataURL = state.photos[idx];
      const img = dataURL ? cachedImage(dataURL) : null;
        if(img){
          ctx.save();
          Util.rr(ctx, x, y, g.cellW, g.cellH, state.paperRadius);
          ctx.clip();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          if(activeCss) ctx.filter = activeCss;
          ctx.drawImage(img, x, y, g.cellW, g.cellH);
          ctx.filter = 'none';
          if(activeFilter){
            (activeFilter.ov || []).forEach(o => {
              ctx.globalCompositeOperation = o.m;
              ctx.globalAlpha = o.a;
              ctx.fillStyle = o.c;
              ctx.fillRect(x, y, g.cellW, g.cellH);
            });
          }
          ctx.restore();
        } else {
          ctx.save();
          Util.rr(ctx, x, y, g.cellW, g.cellH, state.paperRadius);
          ctx.fillStyle = fr.ink;
          ctx.globalAlpha = 0.07;
          ctx.fill();
          ctx.globalAlpha = 0.4;
          ctx.setLineDash([16,12]);
          ctx.lineWidth = 4;
          ctx.strokeStyle = fr.ink;
          Util.rr(ctx, x+16, y+16, g.cellW-32, g.cellH-32, Math.max(0, state.paperRadius - 4));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = fr.ink;
          ctx.font = `${Math.round(g.cellW*0.09)}px "Special Elite","Noto Sans SC",monospace`;
          ctx.fillText(`NO.${String(idx+1).padStart(2,'0')}`, x+g.cellW/2, y+g.cellH/2 - g.cellW*0.05);
          ctx.font = `${Math.round(g.cellW*0.05)}px "Noto Sans SC",sans-serif`;
          ctx.fillText(I18N.pair('WAITING', '等待出片'), x+g.cellW/2, y+g.cellH/2 + g.cellW*0.07);
          ctx.restore();
        }
        ctx.save();
        Util.rr(ctx, x, y, g.cellW, g.cellH, state.paperRadius);
        ctx.strokeStyle = fr.ink;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    }

    /* 页眉 */
    if(state.headerOn){
      const cx = g.W/2;
      const hy = g.M + g.headerH/2;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fr.ink;
      ctx.fillText('✦', cx, hy - 74);
      ctx.font = `58px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '8px'; }catch(e){}
      ctx.fillText(state.headerTitle || 'FILMLAB', cx, hy - 14);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
      ctx.font = `28px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '8px'; }catch(e){}
      ctx.fillText('PHOTO BOOTH', cx, hy + 44);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
      ctx.font = `26px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '5px'; }catch(e){}
      ctx.fillText(Util.todayStr(), cx, hy + 82);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
    }

    /* 底部署名 */
    if(state.footerOn){
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fr.ink;
      ctx.globalAlpha = 0.55;
      ctx.font = `21px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '5px'; }catch(e){}
      ctx.fillText(state.footerText || 'FILMLAB · FILM & PHOTO', g.W/2, g.H - g.M/2);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
      ctx.globalAlpha = 1;
    }

    /* 贴纸 */
    for(const st of state.stickers){
      ctx.save();
      ctx.translate(st.x, st.y);
      if(st.kind === 'emoji'){
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${st.s}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        ctx.fillText(st.glyph, 0, 0);
      } else if(st.kind === 'text'){
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 ${st.s}px "Special Elite","ZCOOL XiaoWei","Noto Sans SC",serif`;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = fr.paper;
        ctx.lineWidth = Math.max(6, st.s*0.1);
        ctx.strokeText(st.text, 0, 0);
        ctx.fillStyle = st.color;
        ctx.fillText(st.text, 0, 0);
      } else {
        Util.drawDoodle(ctx, st.type, st.color, fr.paper, st.s);
      }
      ctx.restore();
    }

    /* 选中框 */
    const sel = state.stickers.find(s => s.id === state.selectedId);
    if(sel && showSelection){
      ctx.save();
      ctx.strokeStyle = fr.ink;
      ctx.globalAlpha = 0.9;
      ctx.setLineDash([12,8]);
      ctx.lineWidth = 4;
      const r = sel.s*0.62;
      Util.rr(ctx, sel.x-r, sel.y-r, r*2, r*2, 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    /* 暗角 */
    const vg = ctx.createRadialGradient(g.W/2, g.H/2, Math.min(g.W,g.H)*0.35, g.W/2, g.H/2, Math.max(g.W,g.H)*0.62);
    vg.addColorStop(0, 'rgba(60,30,10,0)');
    vg.addColorStop(1, 'rgba(60,30,10,0.10)');
    ctx.fillStyle = vg;
    ctx.fillRect(0,0,g.W,g.H);

    /* 胶片颗粒 */
    if(state.grainOn){
      ctx.save();
      for(let i=0;i<2600;i++){
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,245,220,0.05)';
        ctx.fillRect(Math.random()*g.W, Math.random()*g.H, 1+Math.random()*1.6, 1+Math.random()*1.6);
      }
      ctx.restore();
    }
  }

  /* ---------- 首页渲染 ---------- */
  function layoutCardHTML(l){
    const cells = Array.from({length: l.rows*l.cols}, () => '<i></i>').join('');
    const on = l.id === state.layout;
    return `<button type="button" class="layout-card ${on?'sel':''}" data-action="pick-layout" data-id="${l.id}" aria-pressed="${on}">
      <div class="lp ${l.css}">${cells}</div>
      <span class="lname">${I18N.layoutName(l.id, l.name)}</span>
      <span class="ltip">${I18N.layoutTip(l.id, l.tip)}</span>
    </button>`;
  }
  function customLayoutCardHTML(){
    const l = layoutOf('custom');
    const meta = ratioMeta();
    const count = Util.clamp(Math.round(+state.custom.count || 4), 1, 12);
    const cells = Array.from({length:count}, () => '<i></i>').join('');
    const on = state.layout === 'custom';
    return `<button type="button" class="layout-card ${on?'sel':''}" data-action="pick-layout" data-id="custom" aria-pressed="${on}">
      <div class="lp custom-lp" style="grid-template-columns:repeat(${l.cols},1fr);grid-template-rows:repeat(${l.rows},1fr)">${cells}</div>
      <span class="lname">${t('custom')}</span>
      <span class="ltip">${count} · ${meta.w}:${meta.h}</span>
    </button>`;
  }
  function layoutCardsHTML(){
    return LAYOUTS.map(l => layoutCardHTML(l)).join('') + customLayoutCardHTML();
  }
  function frameChipHTML(f){
    const on = f.id === state.frame;
    return `<button type="button" class="frame-chip ${on?'sel':''}" data-action="pick-frame" data-id="${f.id}" aria-pressed="${on}">
      <span class="sw" style="background:${f.paper}"></span>
      <span class="fname">${I18N.frameName(f.id, f.name)}</span>
    </button>`;
  }
  function boothFilterCardHTML(f){
    const on = state.filterId === (f ? f.id : 'none');
    const id = f ? f.id : 'none';
    const name = f ? I18N.filterName(f.id, f.name) : t('filterNone');
    const css = presetCss(f);
    return `<button type="button" class="booth-filter-btn ${on?'sel':''}" data-action="pick-filter" data-id="${id}" aria-pressed="${on}">
      <span class="booth-filter-swatch" style="filter:${css || 'none'}"></span>
      <span class="booth-filter-name">${name}</span>
    </button>`;
  }
  function scrollSelectedCaptureFilter(){
    const grid = $('#capture-filter-grid');
    if(!grid || grid.offsetParent === null) return;
    const sel = grid.querySelector('.booth-filter-btn.sel');
    if(sel) sel.scrollIntoView({block:'nearest', inline:'center'});
  }
  function renderBoothFilters(){
    const grids = ['#booth-filter-grid', '#capture-filter-grid', '#upload-filter-grid', '#edit-filter-grid'].map(q => $(q)).filter(Boolean);
    if(!grids.length) return;
    const html = boothFilterCardHTML(null) + FILTER_PRESETS.map(boothFilterCardHTML).join('');
    grids.forEach(grid => { grid.innerHTML = html; });
    const preset = filterOf(state.filterId);
    const label = preset ? I18N.filterName(preset.id, preset.name) : t('filterNone');
    ['#booth-filter-summary', '#upload-filter-summary', '#edit-filter-summary'].forEach(q => { const summary = $(q); if(summary) summary.textContent = label; });
    if($('#capture-filter-grid') && $('#capture-filter-grid').offsetParent !== null) requestAnimationFrame(scrollSelectedCaptureFilter);
  }
  function syncLiveFilter(){
    const preset = filterOf(state.filterId);
    const video = $('#video');
    const overlay = $('#live-filter-overlay');
    const filterName = $('#capture-filter-name');
    if(filterName) filterName.textContent = preset ? I18N.filterName(preset.id, preset.name) : t('filterNone');
    if(video) video.style.filter = preset ? presetCss(preset) : 'none';
    if(overlay){
      overlay.innerHTML = preset
        ? (preset.ov || []).map(o => `<span style="background:${o.c};mix-blend-mode:${o.m};opacity:${o.a}"></span>`).join('')
        : '';
    }
  }
  function updateShootingState(){
    const summary = $('#shooting-summary');
    const delay = $('#shoot-delay');
    const flash = $('#shoot-flash');
    const mirror = $('#shoot-mirror');
    const date = $('#shoot-date');
    const quickDelay = $('#cap-delay-quick');
    const countdown = $('#camera-countdown-preview');
    if(delay) delay.value = String(state.delay);
    if(flash) flash.checked = !!state.flashOn;
    if(mirror) mirror.checked = !!state.mirror;
    if(date) date.checked = !!state.headerOn;
    if(quickDelay) quickDelay.value = String(state.delay);
    if(summary){
      summary.textContent = `${t('seconds', { n:state.delay })} · ${t('flash')} ${t(state.flashOn ? 'on' : 'off')}`;
    }
    if(countdown){
      countdown.textContent = state.delay === 3
        ? '3 · 2 · 1'
        : t('seconds', { n:state.delay });
    }
  }
  function syncCustomControls(){
    const input = $('#custom-count');
    const select = $('#custom-ratio');
    const wrap = $('#custom-ratio-fields');
    const wInput = $('#custom-ratio-w');
    const hInput = $('#custom-ratio-h');
    if(!input || !select || !wrap || !wInput || !hInput) return;
    const meta = ratioMeta();
    state.custom.count = Util.clamp(Math.round(+state.custom.count || 4), 1, 12);
    state.custom.w = meta.w;
    state.custom.h = meta.h;
    input.value = String(state.custom.count);
    wInput.value = String(meta.w);
    hInput.value = String(meta.h);
    const preset = `${meta.w}:${meta.h}`;
    const known = ['2:3','3:4','4:5','1:1','4:3','3:2','16:9'];
    select.value = state.custom.open ? 'custom' : (known.includes(preset) ? preset : 'custom');
    wrap.hidden = select.value !== 'custom';
  }
  function syncCaptureAspect(){
    const frame = $('#cap-frame');
    if(!frame) return;
    const meta = ratioMeta();
    frame.style.aspectRatio = `${meta.w} / ${meta.h}`;
    const maxWidth = meta.value < 0.7 ? 480 : meta.value < 1 ? 500 : meta.value <= 1.35 ? 560 : 860;
    frame.style.width = `min(100%, ${maxWidth}px)`;
  }
  function commitCustomSettings(){
    state.custom.count = Util.clamp(Math.round(+state.custom.count || 4), 1, 12);
    const meta = ratioMeta();
    state.custom.w = meta.w;
    state.custom.h = meta.h;
    state.layout = 'custom';
    renderSetup();
    renderEditPanels();
    if(state.sub === 'b-edit') composeStrip();
  }
  function renderSetup(){
    $('#layout-cards').innerHTML = layoutCardsHTML();
    $('#frame-chips').innerHTML = FRAMES.map(f => frameChipHTML(f)).join('');
    renderBoothFilters();
    const meta = ratioMeta();
    $('#layout-note').textContent = state.layout === 'custom'
      ? t('customMeta', { n:required(), w:meta.w, h:meta.h })
      : t('needPhotos', { n:required() });
    const layout = layoutOf(state.layout);
    const frame = frameOf(state.frame);
    const layoutSummary = $('#layout-summary');
    const frameSummary = $('#frame-summary');
    const frameSwatch = $('#frame-summary-swatch');
    const cameraMat = $('#camera-viewfinder');
    if(layoutSummary) layoutSummary.textContent = state.layout === 'custom'
      ? t('custom')
      : I18N.layoutName(layout.id, layout.name);
    if(frameSummary) frameSummary.textContent = I18N.frameName(frame.id, frame.name);
    if(frameSwatch) frameSwatch.style.background = frame.paper;
    if(cameraMat) cameraMat.style.setProperty('--camera-mat', frame.paper);
    const cameraLayout = $('#camera-layout-label');
    const cameraDate = $('#camera-date');
    if(cameraLayout) cameraLayout.textContent = t('framesLabel', { n:required() });
    if(cameraDate) cameraDate.textContent = Util.todayStr().replaceAll('.', ' / ');
    updateShootingState();
    syncCustomControls();
    syncCaptureAspect();
    syncLiveFilter();
  }
  function renderEditPanels(){
    $('#edit-layout-cards').innerHTML = layoutCardsHTML();
    $('#edit-frame-chips').innerHTML = FRAMES.map(f => frameChipHTML(f)).join('');
    renderStickerPanel();
  }
  function syncStripPaperControls(){
    const map = [
      ['#strip-margin', '#strip-margin-val', state.paperMargin],
      ['#strip-gap', '#strip-gap-val', state.paperGap],
      ['#strip-radius', '#strip-radius-val', state.paperRadius],
    ];
    map.forEach(([inputSel, valueSel, value]) => {
      const input = $(inputSel);
      const label = $(valueSel);
      if(input) input.value = value;
      if(label) label.textContent = value;
    });
    const header = $('#strip-header-text');
    const footerText = $('#strip-footer-text');
    const footerOn = $('#strip-footer-toggle');
    if(header) header.value = state.headerTitle;
    if(footerText) footerText.value = state.footerText;
    if(footerOn) footerOn.checked = state.footerOn;
  }
  function renderStickerPanel(){
    const cats = [
      {id:'doodle', name:t('addDoodle')}, {id:'emoji', name:t('emoji')}, {id:'text', name:t('text')},
    ];
    $('#sticker-cats').innerHTML = cats.map(c =>
      `<button class="cat ${state.stickerCat===c.id?'sel':''}" data-action="sticker-cat" data-id="${c.id}">${c.name}</button>`).join('');

    let html = '';
    if(state.stickerCat === 'doodle'){
      html = DOODLES.map((d,i) =>
        `<button class="sticker-btn" data-action="add-doodle" data-type="${d.type}" title="${I18N.doodleName(d.type, d.name)}">
          <canvas width="46" height="46" data-doodle="${d.type}" data-color="${DOODLE_COLORS[i%DOODLE_COLORS.length]}"></canvas>
        </button>`).join('');
    } else if(state.stickerCat === 'emoji'){
      html = EMOJIS.map(e => `<button class="sticker-btn" data-action="add-emoji" data-glyph="${e}">${e}</button>`).join('');
    } else {
      html = TEXTS.map(item => {
        const label = I18N.stickerText(item.text);
        return `<button class="sticker-btn txtbtn" data-action="add-text" data-text="${label}" data-color="${item.color}" style="color:${item.color}">${label}</button>`;
      }).join('');
    }
    $('#sticker-grid').innerHTML = html;

    $$('#sticker-grid canvas[data-doodle]').forEach(cv => {
      const x = cv.getContext('2d');
      x.clearRect(0,0,46,46);
      x.save();
      x.translate(23,23);
      Util.drawDoodle(x, cv.dataset.doodle, cv.dataset.color, '#FBF6E8', 34);
      x.restore();
    });
    updateSelbar();
  }
  function updateSelbar(){
    const sel = state.stickers.find(s => s.id === state.selectedId);
    const bar = $('#selbar');
    if(!bar) return;
    if(sel){
      bar.style.display = 'flex';
      $('#sticker-size').value = sel.s;
    } else {
      bar.style.display = 'none';
    }
  }

  /* ---------- 拍摄 ---------- */
  function updateCapMeta(){
    const req = required();
    const shot = state.retakeAt >= 0 ? state.retakeAt + 1 : Math.min(state.photos.length+1, req);
    $('#cap-title').textContent = t('shotOf', { a:shot, b:req });
    const counter = $('#cap-counter');
    if(counter) counter.textContent = t('shotOf', { a:shot, b:req });
    $('#cap-dots').innerHTML = Array.from({length:req}, (_,i) =>
      `<i class="${i < state.photos.length ? 'on' : ''}${state.retakeAt === i ? ' is-retake' : ''}" data-action="retake-shot" data-idx="${i}" role="button" tabindex="0" title="${t('retakeShotTitle', { n:i+1 })}"></i>`).join('');
    const doneAction = $('#cap-done').closest('.cap-action');
    if(doneAction) doneAction.style.visibility = state.photos.length >= req ? 'visible' : 'hidden';
    const hint = $('#capture-next-hint');
    if(hint){
      const more = state.photos.length > 0 && state.photos.length < req;
      hint.hidden = !more;
      hint.textContent = more
        ? t('continueShooting', {
            n:state.photos.length,
            total:req,
            delay:t('seconds', { n:state.delay }),
          })
        : '';
    }
  }

  async function startCamera(facing){
    const video = $('#video');
    if(!video) return false;
    const startShootBtn = $('#capture-start-btn');
    if(startShootBtn) startShootBtn.disabled = true;
    $('#cam-error').style.display = 'none';
    video.style.display = 'block';
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      showCamError(t('camUnavailable'));
      return false;
    }
    stopCamera();
    try{
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing || state.facing, width:{ideal:3840}, height:{ideal:2160} },
        audio: false,
      });
      state.stream = stream;
      state.facing = facing || state.facing;
      video.srcObject = stream;
      await video.play().catch(()=>{});
      syncLiveFilter();
      $('#shutter').classList.remove('disabled');
      if(startShootBtn) startShootBtn.disabled = false;
      return true;
    }catch(err){
      stopCamera();
      showCamError(err && err.name === 'NotAllowedError'
        ? t('camDenied')
        : t('camFailed'));
      return false;
    }
  }
  function stopCamera(){
    const sb = $('#capture-start-btn');
    if(sb) sb.disabled = true;
    if(state.stream){
      state.stream.getTracks().forEach(t => t.stop());
      state.stream = null;
    }
  }
  function showCamError(msg){
    const sb = $('#capture-start-btn');
    if(sb) sb.disabled = true;
    $('#cam-error').style.display = 'block';
    $('#cam-error-msg').innerHTML = msg;
    $('#video').style.display = 'none';
    $('#shutter').classList.add('disabled');
  }

  async function countdownAndShoot(){
    if(state.shooting) return;
    if(!state.stream){ Util.toast(t('cameraNotReady')); return; }
    state.shooting = true;
    const cdn = $('#countdown');
    for(let n = state.delay; n >= 1; n--){
      cdn.querySelector('.num').textContent = n;
      cdn.classList.remove('show');
      void cdn.offsetWidth;
      cdn.classList.add('show');
      await Util.sleep(1000);
    }
    cdn.classList.remove('show');
    const flash = $('#flash');
    if(state.flashOn){
      flash.classList.add('on');
      await Util.sleep(90);
    }
    captureNow();
    state.shooting = false;
    if(state.flashOn){
      await Util.sleep(60);
      flash.classList.remove('on');
    }
  }

  function captureNow(){
    const v = $('#video');
    const vw = v.videoWidth, vh = v.videoHeight;
    if(!vw || !vh) return;
    const ratio = photoRatio();
    let sw, sh, sx, sy;
    if(vw/vh > ratio){ sh = vh; sw = vh*ratio; sx = (vw-sw)/2; sy = 0; }
    else { sw = vw; sh = vw/ratio; sx = 0; sy = (vh-sh)/2; }
    const cw = ratio < 1
      ? Math.max(600, Math.round(2400 * ratio))
      : 2560;
    const ch = ratio < 1
      ? 2400
      : Math.max(600, Math.round(cw / ratio));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    if(state.flashOn) x.filter = 'brightness(1.10) contrast(1.02) saturate(1.02)';
    if(state.mirror){ x.translate(cw,0); x.scale(-1,1); }
    x.drawImage(v, sx, sy, sw, sh, 0, 0, cw, ch);
    const dataURL = c.toDataURL('image/jpeg', 0.92);
    if(state.retakeAt >= 0 && state.retakeAt < state.photos.length){
      const ri = state.retakeAt; state.retakeAt = -1; state.photos[ri] = dataURL;
      updateCapMeta();
      Util.toast(t('toastRetake', { n:ri + 1 }));
      if(state.photos.length >= required()) goEdit();
      return;
    }
    state.photos.push(dataURL);
    updateCapMeta();
    if(state.photos.length >= required()){
      Util.toast(t('toastAllDone'));
      goEdit();
    } else {
      Util.toast(t('toastShootDone', { n:state.photos.length }));
    }
  }

  function goEdit(){
    stopCamera();
    state.selectedId = null;
    renderEditPanels();
    syncStripPaperControls();
    showSub('b-edit');
    composeStrip();
    updateEditButtons();
  }
  function updateEditButtons(){
    const req = required();
    const btn = $('#btn-add-more-camera');
    if(btn) btn.style.display = state.photos.length < req ? 'inline-flex' : 'none';
  }

  /* ---------- 上传 ---------- */
  function renderUploadThumbs(){
    const req = required();
    const meta = ratioMeta();
    const box = $('#thumbs');
    box.style.setProperty('--thumb-aspect', `${meta.w} / ${meta.h}`);
    const help = $('#upload-drop-help');
    if(help) help.textContent = t('uploadDropHelp', { n:req });
    box.innerHTML = state.photos.map((p,i) => `
      <div class="thumb">
        <img src="${p}" alt="">
        <span class="tnum">${i+1}</span>
        <div class="tbtn">
          <button type="button" data-action="replace-photo" data-idx="${i}">${t('replace')}</button>
          <button type="button" data-action="remove-photo" data-idx="${i}">${t('remove')}</button>
        </div>
      </div>`).join('');
    const metaBox = $('#up-meta');
    metaBox.textContent = t('selectedCount', { n:state.photos.length });
    metaBox.style.display = state.photos.length ? 'block' : 'none';
    $('#up-done').disabled = state.photos.length < 1;
  }
  async function handleFiles(files){
    const imgs = [...files].filter(f => f.type && f.type.startsWith('image/'));
    if(!imgs.length) return;
    const req = required();
    let added = 0;
    for(const f of imgs){
      if(state.photos.length >= req){
        if(added===0) Util.toast(t('toastExtraIgnored', { n:req }));
        break;
      }
      let src = null;
      try{ src = await createImageBitmap(f); }
      catch(e){ src = await Util.loadImageUrl(URL.createObjectURL(f)); }
      if(src){
        const dataURL = Util.cropToRatio(src, photoRatio());
        if(dataURL){ state.photos.push(dataURL); added++; }
        if(src.close) src.close();
      }
    }
    if(added){
      renderUploadThumbs();
      Util.toast(state.photos.length >= req
        ? t('toastPhotosReady')
        : t('toastAddedLeft', { n:req - state.photos.length }));
    } else {
      Util.toast(t('toastNoImage'));
    }
  }
  async function addLibraryFile(file){
    if(!file) return false;
    if(state.photos.length >= required()){
      Util.toast(t('toastExtraIgnored', { n:required() }));
      return false;
    }
    state.origin = state.sub === 'b-edit' ? 'edit' : 'setup';
    await handleFiles([file]);
    renderUploadThumbs();
    showSub('b-upload');
    return true;
  }

  /* ---------- 贴纸拖拽 ---------- */
  function stickerHit(x, y){
    for(let i = state.stickers.length-1; i>=0; i--){
      const s = state.stickers[i];
      const r = s.s*0.62;
      if(Math.abs(x-s.x) <= r && Math.abs(y-s.y) <= r) return s;
    }
    return null;
  }
  function canvasPos(e){
    const cv = $('#stripCanvas');
    const rect = cv.getBoundingClientRect();
    const scale = cv.width / rect.width;
    return {
      x: (e.clientX - rect.left) * scale,
      y: (e.clientY - rect.top) * scale,
    };
  }
  function initCanvasDrag(){
    const cv = $('#stripCanvas');
    if(!cv) return;
    let dragging = null, raf = 0;

    cv.addEventListener('pointerdown', e => {
      const p = canvasPos(e);
      const hit = stickerHit(p.x, p.y);
      state.selectedId = hit ? hit.id : null;
      if(hit){
        dragging = hit;
        cv.setPointerCapture(e.pointerId);
        cv.style.cursor = 'grabbing';
      } else {
        cv.style.cursor = 'grab';
      }
      updateSelbar();
      composeStrip();
    });

    cv.addEventListener('pointermove', e => {
      if(!dragging) return;
      if(raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const g = geometry();
        const p = canvasPos(e);
        dragging.x = Util.clamp(p.x, g.M + 40, g.W - g.M - 40);
        dragging.y = Util.clamp(p.y, g.M + g.headerH + 30, g.H - g.M - 30);
        composeStrip();
      });
    });

    const endDrag = () => { dragging = null; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
  }

  async function downloadStrip(){
    const cv = document.createElement('canvas');
    await Promise.all(state.photos.map(waitForImage));
    composeStrip(cv, false);
    Util.downloadCanvas(cv, `filmlab_photostrip_${Util.todayFileName()}.png`);
  }

  async function saveStripToLibrary(){
    const cv = document.createElement('canvas');
    await Promise.all(state.photos.map(waitForImage));
    composeStrip(cv, false);
    await Library.saveCanvas(cv, 'filmlab_photostrip_' + Util.todayFileName() + '.png');
  }

  /* ---------- 动作分发 ---------- */
  function onAction(a, target){
    switch(a){
      case 'pick-layout':
        state.layout = target.dataset.id;
        renderSetup(); renderEditPanels();
        if(state.photos.length > required()) Util.toast(t('toastExtraLayout'));
        composeStrip();
        break;

      case 'pick-frame':
        state.frame = target.dataset.id;
        renderSetup(); renderEditPanels();
        composeStrip();
        break;

      case 'pick-filter':
        state.filterId = target.dataset.id;
        renderSetup();
        syncLiveFilter();
        composeStrip();
        break;

      case 'source-camera':
        state.origin = 'setup';
        state.photos = [];
        state.stickers = [];
        state.selectedId = null;
        updateCapMeta();
        showSub('b-capture');
        startCamera(state.facing);
        break;

      case 'source-upload':
        state.origin = 'setup';
        state.photos = [];
        state.stickers = [];
        state.selectedId = null;
        renderUploadThumbs();
        showSub('b-upload');
        break;

      case 'start-shoot':
        countdownAndShoot();
        break;

      case 'shutter':
        countdownAndShoot();
        break;

      case 'retake':
        if(state.photos.length){
          state.photos.pop();
          updateCapMeta();
          Util.toast(t('toastLastRemoved'));
        }
        break;

      case 'retake-shot':
        if(state.stream && state.photos.length){
          const idx = +target.dataset.idx;
          if(idx >= 0 && idx < state.photos.length){ state.retakeAt = idx; updateCapMeta(); Util.toast(t('toastRetakeSelected', { n:idx + 1 })); }
        }
        break;

      case 'cap-done':
        if(state.photos.length >= required()) goEdit();
        else Util.toast(t('continueShooting', {
          n:state.photos.length,
          total:required(),
          delay:t('seconds', { n:state.delay }),
        }));
        break;

      case 'toggle-mirror':
        state.mirror = !state.mirror;
        $('#mirror-btn').style.background = state.mirror ? '#F2D9A0' : '';
        updateShootingState();
        Util.toast(t(state.mirror ? 'toastMirrorOn' : 'toastMirrorOff'));
        break;

      case 'flip-cam':
        if(state.stream){
          state.facing = state.facing === 'user' ? 'environment' : 'user';
          startCamera(state.facing);
        }
        break;

      case 'retry-camera':
        startCamera(state.facing);
        break;

      case 'switch-upload':
        stopCamera();
        renderUploadThumbs();
        showSub('b-upload');
        break;

      case 'back-capture':
        if(state.photos.length && state.origin === 'setup'){
          Util.confirmModal(t('leaveTitle'), t('leaveText', { n:state.photos.length }), () => {
            stopCamera();
            state.photos = [];
            showSub('b-setup');
          });
        } else {
          stopCamera();
          if(state.origin === 'edit') goEdit();
          else { state.photos = []; showSub('b-setup'); }
        }
        break;

      case 'back-upload':
        if(state.origin === 'edit'){
          showSub('b-edit'); composeStrip();
        } else {
          if(state.photos.length){
            Util.confirmModal(t('backTitle'), t('backText'), () => {
              state.photos = [];
              showSub('b-setup');
            });
          } else showSub('b-setup');
        }
        break;

      case 'back-edit':
        showSub('b-setup');
        stopCamera();
        break;

      case 'open-file':
        $('#file-input').click();
        break;

      case 'up-done':
        goEdit();
        break;

      case 'replace-photo':
        $('#replace-input').dataset.idx = target.dataset.idx;
        $('#replace-input').click();
        break;

      case 'remove-photo':
        state.photos.splice(+target.dataset.idx, 1);
        renderUploadThumbs();
        break;

      case 'strip-fit': case 'strip-actual': {
        const wrap = $('#b-edit');
        wrap.classList.toggle('strip-fit', a === 'strip-fit');
        $('#b-edit .strip-zoom button').forEach(x => x.classList.toggle('sel', x === target));
        break;
      }

      case 'tab-layout': case 'tab-frame': case 'tab-sticker':
        $$('#b-edit .tab').forEach(x => x.classList.toggle('sel', x === target));
        $('#panel-layout').style.display = a==='tab-layout' ? 'block' : 'none';
        $('#panel-frame').style.display = a==='tab-frame' ? 'block' : 'none';
        $('#panel-sticker').style.display = a==='tab-sticker' ? 'block' : 'none';
        break;

      case 'sticker-cat':
        state.stickerCat = target.dataset.id;
        renderStickerPanel();
        break;

      case 'add-emoji': {
        const g = geometry();
        const s = 110;
        state.stickers.push({ id:state.stickerSeq++, kind:'emoji', glyph:target.dataset.glyph,
          x: g.W/2 + Util.rand(-60,60), y: g.H/2 + Util.rand(-160,160), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); composeStrip();
        break;
      }

      case 'add-text': {
        const g = geometry();
        const s = 96;
        state.stickers.push({ id:state.stickerSeq++, kind:'text', text:target.dataset.text, color:target.dataset.color,
          x: g.W/2 + Util.rand(-40,40), y: g.H/2 + Util.rand(-160,160), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); composeStrip();
        break;
      }

      case 'add-doodle': {
        const g = geometry();
        const s = 120;
        const color = DOODLE_COLORS[Math.floor(Math.random()*DOODLE_COLORS.length)];
        state.stickers.push({ id:state.stickerSeq++, kind:'doodle', type:target.dataset.type, color,
          x: g.W/2 + Util.rand(-60,60), y: g.H/2 + Util.rand(-160,160), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); composeStrip();
        break;
      }

      case 'del-sticker':
        if(state.selectedId){
          state.stickers = state.stickers.filter(s => s.id !== state.selectedId);
          state.selectedId = null;
          updateSelbar(); composeStrip();
        }
        break;

      case 'clear-stickers':
        state.stickers = [];
        state.selectedId = null;
        updateSelbar(); composeStrip();
        Util.toast(t('toastStickersClear'));
        break;

      case 'download':
        downloadStrip();
        break;
      case 'save-library':
        saveStripToLibrary();
        break;

      case 'reset-all':
        Util.confirmModal(t('resetTitle'), t('resetText'), () => {
          state.photos = [];
          state.stickers = [];
          state.selectedId = null;
          showSub('b-setup');
        });
        break;

      case 'add-more-camera':
        state.origin = 'edit';
        updateCapMeta();
        showSub('b-capture');
        startCamera(state.facing);
        break;

      case 'add-more-upload':
        state.origin = 'edit';
        renderUploadThumbs();
        showSub('b-upload');
        break;
    }
  }

  function onInput(e){
    const t = e.target;
    if(t.id === 'sticker-size'){
      const sel = state.stickers.find(s => s.id === state.selectedId);
      if(sel){
        sel.s = +t.value;
        composeStrip();
      }
      return;
    }
    if(t.id === 'strip-margin'){
      state.paperMargin = +t.value;
      $('#strip-margin-val').textContent = t.value;
      scheduleCompose();
      return;
    }
    if(t.id === 'strip-gap'){
      state.paperGap = +t.value;
      $('#strip-gap-val').textContent = t.value;
      scheduleCompose();
      return;
    }
    if(t.id === 'strip-radius'){
      state.paperRadius = +t.value;
      $('#strip-radius-val').textContent = t.value;
      scheduleCompose();
      return;
    }
    if(t.id === 'strip-header-text'){
      state.headerTitle = t.value;
      scheduleCompose();
      return;
    }
    if(t.id === 'strip-footer-text'){
      state.footerText = t.value;
      scheduleCompose();
      return;
    }
  }

  /* ---------- 初始化 ---------- */
  function init(){
    renderSetup();
    renderEditPanels();
    initCanvasDrag();
    updateCapMeta();
    syncStripPaperControls();

    /* 手机端：设置抽屉 2×2 前置，默认收起「拍摄设置」，一次只展开一个 */
    const mobileMq = window.matchMedia('(max-width:820px)');
    if(mobileMq.matches){
      const shootDrawer = $('#shooting-drawer');
      if(shootDrawer) shootDrawer.open = false;
    }
    $$('#b-setup .control-drawer').forEach(d => d.addEventListener('toggle', () => {
      if(!d.open || !mobileMq.matches) return;
      $$('#b-setup .control-drawer').forEach(o => { if(o !== d && o.open) o.open = false; });
    }));

    showSub('b-setup');

    /* 文件输入 */
    $('#file-input').addEventListener('change', e => {
      handleFiles(e.target.files);
      e.target.value = '';
    });
    $('#replace-input').addEventListener('change', async e => {
      const f = e.target.files[0];
      const idx = +e.target.dataset.idx;
      e.target.value = '';
      if(!f || !f.type.startsWith('image/')) return;
      let src = null;
      try{ src = await createImageBitmap(f); }catch(err){ src = await Util.loadImageUrl(URL.createObjectURL(f)); }
      if(src){
        const dataURL = Util.cropToRatio(src, photoRatio());
        if(dataURL){
          state.photos[idx] = dataURL;
          renderUploadThumbs();
          Util.toast(t('toastReplace'));
        }
        if(src.close) src.close();
      }
    });

    /* 拖拽上传 */
    const drop = $('#drop-zone');
    ['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => {
      e.preventDefault();
      drop.classList.add('drag');
    }));
    ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => {
      e.preventDefault();
      drop.classList.remove('drag');
    }));
    drop.addEventListener('drop', e => handleFiles(e.dataTransfer.files));

    /* 开关 */
    $('#tg-header').addEventListener('change', e => {
      state.headerOn = e.target.checked;
      updateShootingState();
      composeStrip();
    });
    $('#tg-grain').addEventListener('change', e => { state.grainOn = e.target.checked; composeStrip(); });
    $('#shoot-delay').addEventListener('change', e => {
      state.delay = +e.target.value;
      updateShootingState();
      updateCapMeta();
    });
    $('#cap-delay-quick').addEventListener('change', e => {
      state.delay = +e.target.value;
      updateShootingState();
      updateCapMeta();
    });
    $('#shoot-flash').addEventListener('change', e => {
      state.flashOn = e.target.checked;
      updateShootingState();
    });
    $('#shoot-mirror').addEventListener('change', e => {
      state.mirror = e.target.checked;
      $('#mirror-btn').style.background = state.mirror ? '#F2D9A0' : '';
      updateShootingState();
    });
    $('#shoot-date').addEventListener('change', e => {
      state.headerOn = e.target.checked;
      $('#tg-header').checked = state.headerOn;
      updateShootingState();
      composeStrip();
    });
    $('#custom-count').addEventListener('change', e => {
      state.custom.count = Util.clamp(Math.round(+e.target.value || 4), 1, 12);
      commitCustomSettings();
    });
    $('#custom-ratio').addEventListener('change', e => {
      if(e.target.value === 'custom'){
        state.custom.open = true;
        commitCustomSettings();
        return;
      }
      state.custom.open = false;
      const [w, h] = e.target.value.split(':').map(Number);
      state.custom.w = w;
      state.custom.h = h;
      commitCustomSettings();
    });
    ['#custom-ratio-w', '#custom-ratio-h'].forEach(selector => {
      $(selector).addEventListener('change', e => {
        state.custom.open = true;
        if(selector.endsWith('-w')) state.custom.w = +e.target.value || 2;
        else state.custom.h = +e.target.value || 3;
        commitCustomSettings();
      });
    });
    $('#strip-footer-toggle').addEventListener('change', e => {
      state.footerOn = e.target.checked;
      composeStrip();
    });

    document.addEventListener('filmlab:language', () => {
      renderSetup();
      renderEditPanels();
      updateCapMeta();
      renderUploadThumbs();
      if(state.sub === 'b-edit') composeStrip();
    });

    document.fonts && document.fonts.ready.then(() => {
      if($('#view-booth').classList.contains('active')) composeStrip();
    });
 
    document.addEventListener('keydown', function(e){
      if(e.key !== ' ' || state.sub !== 'b-capture') return;
      const tg=(e.target&&e.target.tagName)?e.target.tagName.toLowerCase():'';
      if(tg==='input'||tg==='textarea'||tg==='select'||tg==='button'||(e.target&&e.target.isContentEditable)) return;
      if(!$('#view-booth').classList.contains('active')) return;
      e.preventDefault(); const sh=$('#shutter'); if(sh) sh.click();
    });
  }

  return { init, enter, onLeave, onAction, onInput, showSub, resumeCamera, addLibraryFile };
})();
