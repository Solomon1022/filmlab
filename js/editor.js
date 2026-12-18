/* ==================== Filmlab · 图片编辑模块 ==================== */
window.Editor = (function(){
  const $ = Util.$, $$ = Util.$$;
  const { FILTER_PRESETS, FRAME_PRESETS, ADJUST_DEFS, DOODLES, DOODLE_COLORS, EMOJIS, TEXTS } = DATA;
  const t = (key, vars) => I18N.t(key, vars);

  const defAdj = {};
  ADJUST_DEFS.forEach(d => defAdj[d.key] = 0);

  const state = {
    img:null, imgName:'',
    rot:0, flipH:false, flipV:false,
    adj:{ ...defAdj },
    filters:[], filterSeq:1,
    brand:'全部',
    frame:'polaroid', frameBorder:0, caption:true, captionText:'',
    dateStamp:false, photoDate:Date.now(),
    stickers:[], selectedId:null, stickerSeq:1,
    stickerCat:'doodle',
    tab:'filter',
    sample:null, comparing:false,
  };

  const framePreset = () => FRAME_PRESETS.find(x => x.id === state.frame);
  const filterPreset = id => FILTER_PRESETS.find(x => x.id === id);

  /* ==================== 滤镜参数计算 ==================== */
  function aggregateParams(){
    const adj = state.adj;
    const p = {
      br: 1 + adj.brightness/100*0.6,
      ct: 1 + adj.contrast/100*0.6,
      sa: 1 + adj.saturation/100,
      se: 0, hu: 0, gr: 0,
      bl: adj.blur/30*5,
    };
    p.ct *= 1 + adj.sharpen/100*0.18 + adj.clarity/50*0.10;
    p.sa *= 1 + adj.sharpen/100*0.08 + adj.clarity/50*0.06;
    if(adj.clarity < 0) p.bl += -adj.clarity/50*1.2;
    for(const fl of state.filters){
      const f = filterPreset(fl.id);
      if(!f) continue;
      const c = f.css || {};
      const N = {br:1, ct:1, sa:1, se:0, hu:0, gr:0, bl:0};
      const v = key => N[key] + ((c[key] ?? N[key]) - N[key]) * fl.k;
      p.br *= v('br'); p.ct *= v('ct'); p.sa *= v('sa');
      p.se = 1 - (1-p.se) * (1 - v('se'));
      p.hu += v('hu');
      p.gr = Math.max(p.gr, v('gr'));
      p.bl += v('bl');
    }
    return p;
  }

  function cssFromParams(p, blurScale){
    const parts = [];
    if(Math.abs(p.br-1)>0.001) parts.push(`brightness(${p.br.toFixed(3)})`);
    if(Math.abs(p.ct-1)>0.001) parts.push(`contrast(${p.ct.toFixed(3)})`);
    if(Math.abs(p.sa-1)>0.001) parts.push(`saturate(${p.sa.toFixed(3)})`);
    if(p.se>0.001) parts.push(`sepia(${p.se.toFixed(3)})`);
    if(Math.abs(p.hu)>0.01) parts.push(`hue-rotate(${p.hu.toFixed(1)}deg)`);
    if(p.gr>0.001) parts.push(`grayscale(${p.gr.toFixed(3)})`);
    if(p.bl>0.02) parts.push(`blur(${(p.bl/blurScale).toFixed(2)}px)`);
    return parts.join(' ');
  }

  function presetCss(c){
    const N = {br:1, ct:1, sa:1, se:0, hu:0, gr:0, bl:0};
    return cssFromParams({ ...N, ...c }, 1);
  }

  function overlays(){
    const list = [];
    const adj = state.adj;
    if(adj.temperature > 0) list.push({c:'#FF8A2A', m:'soft-light', a: adj.temperature/50*0.45});
    if(adj.temperature < 0) list.push({c:'#3A7BFF', m:'soft-light', a: -adj.temperature/50*0.45});
    if(adj.tint > 0) list.push({c:'#2FD06A', m:'soft-light', a: adj.tint/50*0.30});
    if(adj.tint < 0) list.push({c:'#E033D0', m:'soft-light', a: -adj.tint/50*0.30});
    if(adj.fade > 0) list.push({c:'#FFFFFF', m:'screen', a: adj.fade/100*0.35});
    if(adj.highlights > 0) list.push({c:'#FFF6E8', m:'soft-light', a: adj.highlights/50*0.26});
    if(adj.highlights < 0) list.push({c:'#17120E', m:'soft-light', a: -adj.highlights/50*0.24});
    if(adj.shadows > 0) list.push({c:'#DCC9AE', m:'screen', a: adj.shadows/50*0.18});
    if(adj.shadows < 0) list.push({c:'#5C4130', m:'multiply', a: -adj.shadows/50*0.16});
    if(adj.flash > 0) list.push({c:'#FFF4DA', m:'screen', a: adj.flash/100*0.18});
    for(const fl of state.filters){
      const f = filterPreset(fl.id);
      if(!f) continue;
      (f.ov || []).forEach(o => list.push({c:o.c, m:o.m, a:o.a*fl.k}));
    }
    return list.filter(o => o.a > 0.004);
  }

  function grainLevel(){
    let g = state.adj.grain/100*0.6;
    for(const fl of state.filters){
      const f = filterPreset(fl.id);
      if(f && f.grain) g = Math.max(g, f.grain*fl.k);
    }
    return g;
  }
  function vigLevel(){
    let v = state.adj.vignette/100*0.65;
    for(const fl of state.filters){
      const f = filterPreset(fl.id);
      if(f && f.vig) v = Math.max(v, f.vig*fl.k);
    }
    return v;
  }

  /* ==================== 相纸几何 ==================== */
  function frameGeomFor(pw, ph, f, b){
    if(f.type === 'none'){
      return { f, L:0, R:0, T:0, B:0, W:pw, H:ph, pw, ph, capH:0 };
    }
    let p;
    switch(f.type){
      case 'polaroid': p = Math.round(pw*0.07) + b; break;
      case 'instax':   p = Math.round(pw*0.045) + b; break;
      case 'peel':     p = Math.round(pw*0.07) + b; break;
      case 'film135':  p = Math.round(pw*0.05) + Math.round(b*0.6); break;
      case 'film120':  p = Math.round(pw*0.06) + Math.round(b*0.6); break;
      case 'dark':     p = Math.round(pw*0.09) + b; break;
      case 'cream':    p = Math.round(pw*0.08) + b; break;
      case 'cinema':   p = Math.round(pw*0.04) + Math.round(b*0.5); break;
      case 'square':   p = Math.round(pw*0.06) + b; break;
      case 'shadow':   p = Math.round(pw*0.05) + b; break;
      default:         p = Math.round(pw*0.07) + b;
    }
    let L, R, T, B;
    switch(f.type){
      case 'polaroid': case 'cream':
        L = R = p; T = Math.round(p*0.9); B = Math.round(f.type==='polaroid' ? p*3.4 : p*2.8); break;
      case 'instax':
        L = R = p; T = Math.round(p*0.8); B = Math.round(p*4.6); break;
      case 'peel':
        L = R = p; T = Math.round(p*0.9); B = Math.round(p*4.0); break;
      case 'film135':
        L = R = Math.round(p*0.8); T = B = Math.round(p*1.15); break;
      case 'film120':
        L = R = Math.round(p*0.7); T = B = Math.round(p*1.2); break;
      case 'dark': case 'square': case 'shadow':
        L = R = T = B = p; break;
      case 'cinema':
        L = R = Math.round(p*0.6);
        T = B = Math.round(ph*0.09) + Math.round(b*0.8); break;
      default:
        L = R = T = B = p;
    }
    const capH = (f.type==='polaroid' || f.type==='cream') ? Math.max(26, Math.round(p*0.9)) : 0;
    return { f, L, R, T, B, W:L+pw+R, H:T+ph+B, pw, ph, capH };
  }

  function frameGeom(){
    const img = state.img;
    const f = framePreset();
    const rot90 = state.rot % 180 !== 0;
    const pw = rot90 ? img.height : img.width;
    const ph = rot90 ? img.width : img.height;
    return frameGeomFor(pw, ph, f, state.frameBorder);
  }

  /* ==================== 绘制 ==================== */
  function drawPhoto(ctx, g){
    const img = state.img;
    const cx = g.L + g.pw/2, cy = g.T + g.ph/2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.rot*Math.PI/180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
    ctx.drawImage(img, -img.width/2, -img.height/2);
    ctx.restore();
  }

  function stampText(){
    const d = new Date(state.photoDate || Date.now());
    const p = value => String(value).padStart(2, '0');
    return `${d.getFullYear()}.${p(d.getMonth()+1)}.${p(d.getDate())}  ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function drawDeco(ctx, g, showDateStamp = true){
    const f = g.f;
    const cx = g.W/2;
    if(f.type === 'polaroid' || f.type === 'cream'){
      if(state.caption){
        const txt = (state.captionText || '').trim() || `FILMLAB · ${Util.todayStr()}`;
        ctx.fillStyle = f.ink;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${g.capH*0.85}px "Special Elite","ZCOOL XiaoWei","Noto Sans SC",monospace`;
        ctx.fillText(txt, cx, g.T + g.ph + g.B*0.52, g.pw*0.92);
      }
    } else if(f.type === 'peel'){
      const tabH = Math.max(30, Math.round(g.B*0.36));
      const y0 = g.H - tabH;
      ctx.fillStyle = f.tab;
      ctx.fillRect(0, y0, g.W, tabH);
      ctx.fillStyle = f.paper;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(14, Math.round(tabH*0.42))}px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '4px'; }catch(e){}
      ctx.fillText(I18N.pair('PEEL-APART', 'PEEL-APART · 撕拉片'), cx, y0 + tabH/2);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
    } else if(f.type === 'film135' || f.type === 'film120'){
      const hs = f.type === 'film135'
        ? Math.max(6, Math.round(g.T*0.34))
        : Math.max(7, Math.round(g.T*0.42));
      const step = hs*1.9;
      ctx.fillStyle = f.paper;
      [g.T/2, g.H - g.B/2].forEach(y => {
        for(let x = hs*0.5; x < g.W - hs*0.5; x += step){
          Util.rr(ctx, x-hs/2, y-hs/2, hs, hs*1.25, 2);
          ctx.fill();
        }
      });
      ctx.fillStyle = f.ink;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(12, Math.round(g.T*0.42))}px "Special Elite",monospace`;
      ctx.fillText(f.type === 'film135' ? 'COLOR 200 · 35MM · NO.7A' : '120 FILM · NO.8', cx, g.H - g.B/2, g.W*0.9);
    } else if(f.type === 'dark'){
      ctx.strokeStyle = f.ink;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.strokeRect(g.L-1, g.T-1, g.pw+2, g.ph+2);
      ctx.globalAlpha = 1;
    } else if(f.type === 'cinema'){
      ctx.fillStyle = f.ink;
      ctx.globalAlpha = 0.55;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(10, Math.round(g.T*0.3))}px "Special Elite",monospace`;
      ctx.fillText('FILMLAB · 35MM', cx, g.T/2, g.W*0.9);
      ctx.globalAlpha = 1;
    } else if(f.type === 'square' || f.type === 'shadow'){
      ctx.strokeStyle = f.ink;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.strokeRect(g.L-0.5, g.T-0.5, g.pw+1, g.ph+1);
      ctx.globalAlpha = 1;
    }
    if(state.dateStamp && showDateStamp){
      ctx.save();
      ctx.beginPath();
      ctx.rect(g.L, g.T, g.pw, g.ph);
      ctx.clip();
      const size = Math.max(14, Math.round(Math.min(g.pw, g.ph)*0.035));
      ctx.font = `${size}px "Special Elite",monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#F3A24A';
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = Math.max(2, size*0.18);
      ctx.fillText(stampText(), g.L + g.pw - size*0.7, g.T + g.ph - size*0.65);
      ctx.restore();
    }
  }

  function drawFinish(ctx, g){
    const grain = grainLevel(), vig = vigLevel();
    if(grain <= 0.004 && vig <= 0.004) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(g.L, g.T, g.pw, g.ph); ctx.clip();
    if(vig > 0.004){
      const grd = ctx.createRadialGradient(
        g.L+g.pw/2, g.T+g.ph/2, Math.min(g.pw,g.ph)*0.35,
        g.L+g.pw/2, g.T+g.ph/2, Math.max(g.pw,g.ph)*0.72);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, `rgba(10,6,2,${vig.toFixed(3)})`);
      ctx.fillStyle = grd;
      ctx.fillRect(g.L, g.T, g.pw, g.ph);
    }
    if(grain > 0.004){
      const n = Math.round(Util.clamp(g.pw*g.ph/1400, 300, 3600));
      for(let i=0;i<n;i++){
        ctx.fillStyle = Math.random() > 0.5
          ? `rgba(0,0,0,${(grain*0.18).toFixed(3)})`
          : `rgba(255,245,220,${(grain*0.15).toFixed(3)})`;
        ctx.fillRect(g.L + Math.random()*g.pw, g.T + Math.random()*g.ph, 1+Math.random()*1.6, 1+Math.random()*1.6);
      }
    }
    ctx.restore();
  }

  function drawStickers(ctx, g, showSelection = true){
    const paper = g.f.paper;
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
        ctx.strokeStyle = paper;
        ctx.lineWidth = Math.max(4, st.s*0.1);
        ctx.strokeText(st.text, 0, 0);
        ctx.fillStyle = st.color;
        ctx.fillText(st.text, 0, 0);
      } else {
        Util.drawDoodle(ctx, st.type, st.color, paper, st.s);
      }
      ctx.restore();
    }
    const sel = state.stickers.find(s => s.id === state.selectedId);
    if(sel && showSelection){
      ctx.save();
      ctx.strokeStyle = '#C14B3C';
      ctx.globalAlpha = 0.95;
      ctx.setLineDash([10,7]);
      ctx.lineWidth = 3;
      const r = sel.s*0.62;
      Util.rr(ctx, sel.x-r, sel.y-r, r*2, r*2, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawComposite(ctx, s, compare, showSelection = true){
    const g = frameGeom();
    ctx.save();
    ctx.scale(s, s);
    ctx.imageSmoothingQuality = 'high';

    /* 相纸 */
    if(g.f.type !== 'none'){
      ctx.fillStyle = g.f.paper;
      ctx.fillRect(0, 0, g.W, g.H);
    }
    if(g.f.type === 'shadow'){
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      Util.rr(ctx, g.L+10, g.T+12, g.pw, g.ph, 4);
      ctx.fill();
    }

    /* 照片 */
    ctx.save();
    ctx.beginPath(); ctx.rect(g.L, g.T, g.pw, g.ph); ctx.clip();
    if(compare){
      drawPhoto(ctx, g);
    } else {
      const p = aggregateParams();
      const fs = cssFromParams(p, s);
      if(fs) ctx.filter = fs;
      drawPhoto(ctx, g);
    }
    ctx.restore();

    /* 叠色层 */
    if(!compare){
      const ols = overlays();
      if(ols.length){
        ctx.save();
        ctx.beginPath(); ctx.rect(g.L, g.T, g.pw, g.ph); ctx.clip();
        for(const o of ols){
          ctx.globalCompositeOperation = o.m;
          ctx.globalAlpha = o.a;
          ctx.fillStyle = o.c;
          ctx.fillRect(g.L, g.T, g.pw, g.ph);
        }
        ctx.restore();
      }
    }

    /* 相纸装饰 */
    if(g.f.type !== 'none') drawDeco(ctx, g);

    /* 贴纸 */
    if(!compare) drawStickers(ctx, g, showSelection);

    /* 颗粒与暗角 */
    if(!compare) drawFinish(ctx, g);

    ctx.restore();
  }

  /* ==================== 预览与导出 ==================== */
  let rafPending = 0;
  function schedule(){
    if(rafPending) return;
    rafPending = requestAnimationFrame(() => {
      rafPending = 0;
      renderPreview();
    });
  }

  function renderPreview(){
    if(!state.img) return;
    const cv = $('#ed-canvas');
    const stage = $('#ed-stage');
    const g = frameGeom();
    const avail = Math.max(240, stage.clientWidth - 40);
    const s = Math.min(1, Math.min(1500, avail) / g.W);
    cv.width = Math.max(2, Math.round(g.W*s));
    cv.height = Math.max(2, Math.round(g.H*s));
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawComposite(ctx, s, state.comparing);
    cv.style.display = 'block';
    $('#ed-drop').style.display = 'none';
  }

  function exportPNG(){
    if(!state.img) return;
    const g = frameGeom();
    if(g.W > 8000 || g.H > 8000){
      Util.toast(t('toastImageTooLarge'));
      return;
    }
    const cv = document.createElement('canvas');
    cv.width = g.W; cv.height = g.H;
    const ctx = cv.getContext('2d');
    drawComposite(ctx, 1, false, false);
    Util.downloadCanvas(cv, `filmlab_${Util.todayFileName()}.png`);
  }

  /* ==================== 图片加载 ==================== */
  function placeholder(){
    const c = document.createElement('canvas');
    c.width = 160; c.height = 120;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 160, 120);
    g.addColorStop(0, '#d8c39a'); g.addColorStop(0.5, '#8a6d4c'); g.addColorStop(1, '#5c4a33');
    x.fillStyle = g; x.fillRect(0, 0, 160, 120);
    return c.toDataURL();
  }

  function makeSample(){
    const img = state.img;
    const w = 160, h = Math.max(2, Math.round(w * img.height/img.width));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.8);
  }

  async function loadFile(file){
    if(!file || !file.type.startsWith('image/')) return;
    let bmp = null;
    try{ bmp = await createImageBitmap(file, { imageOrientation:'from-image' }); }
    catch(e){ try{ bmp = await createImageBitmap(file); }catch(e2){ bmp = null; } }
    let img = null;
    if(bmp){
      const c = document.createElement('canvas');
      const maxEdge = 4096;
      const sc = Math.min(1, maxEdge/Math.max(bmp.width, bmp.height));
      c.width = Math.max(2, Math.round(bmp.width*sc));
      c.height = Math.max(2, Math.round(bmp.height*sc));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      img = await Util.loadImageUrl(c.toDataURL('image/jpeg', 0.92)).catch(()=>null);
    }
    if(!img){
      img = await Util.loadImageUrl(URL.createObjectURL(file)).catch(()=>null);
    }
    if(!img){ Util.toast(t('toastImageFail')); return; }

    state.img = img;
    state.imgName = file.name || 'image';
    state.rot = 0; state.flipH = false; state.flipV = false;
    state.adj = { ...defAdj };
    state.filters = []; state.stickers = []; state.selectedId = null;
    state.frame = 'polaroid'; state.frameBorder = 0;
    state.caption = true; state.captionText = '';
    state.dateStamp = false;
    state.photoDate = file.lastModified || Date.now();
    state.comparing = false;
    state.sample = makeSample();
    renderAll();
    schedule();
    Util.toast(t('toastImageLoaded'));
  }

  /* ==================== 面板渲染 ==================== */
  function renderAll(){
    renderFilterPanel();
    renderAdjustPanel();
    renderFramePanel();
    renderStickerPanel();
    updateInfo();
  }

  function renderFilterPanel(){
    const brands = ['全部', ...new Set(FILTER_PRESETS.map(f => f.brand))];
    $('#ed-brands').innerHTML = brands.map(b =>
      `<button type="button" class="cat ${state.brand===b?'sel':''}" data-action="ed-brand" data-id="${b}">${I18N.brandName(b)}</button>`).join('');
    const list = state.brand === '全部' ? FILTER_PRESETS : FILTER_PRESETS.filter(f => f.brand === state.brand);
    const sample = state.sample || placeholder();
    $('#ed-filter-grid').innerHTML = list.map(f => {
      const css = presetCss(f.css);
      const on = state.filters.some(x => x.id === f.id);
      const name = I18N.filterName(f.id, f.name);
      return `<button type="button" class="ed-fcard ${on?'on':''}" data-action="ed-filter" data-id="${f.id}" aria-pressed="${on}">
        <div class="ed-fthumb"><img src="${sample}" style="filter:${css}" alt=""></div>
        <div class="ed-fname">${name}</div>
        <div class="ed-fdesc">${I18N.brandName(f.brand)} · ${I18N.filterDesc(f.id, f.desc)}</div>
      </button>`;
    }).join('');
    renderStack();
  }

  function renderStack(){
    const box = $('#ed-stack');
    if(!state.filters.length){
      box.innerHTML = `<div class="ed-stack-empty">${t('stackEmpty')}</div>`;
      return;
    }
    box.innerHTML = state.filters.map(fl => {
      const f = filterPreset(fl.id);
      const name = I18N.filterName(f.id, f.name);
      return `<div class="ed-stack-item">
        <span class="ed-stack-name">${name}</span>
        <input type="range" min="0" max="100" step="1" value="${Math.round(fl.k*100)}" data-uid="${fl.uid}">
        <button type="button" class="ed-stack-del" data-action="ed-del-filter" data-uid="${fl.uid}" title="${t('delete')}" aria-label="${t('removeFilter', { name })}">✕</button>
      </div>`;
    }).join('');
  }

  function renderAdjustPanel(){
    const groups = [
      { id:'light', key:'groupLight' },
      { id:'color', key:'groupColor' },
      { id:'detail', key:'groupDetail' },
    ];
    $('#ed-adj-rows').innerHTML = groups.map((group, index) => {
      const rows = ADJUST_DEFS.filter(d => d.group === group.id).map(d => {
        const v = state.adj[d.key];
        return `<div class="adj-row">
          <label>${I18N.adjustName(d.key, d.name)}</label>
          <input type="range" min="${d.min}" max="${d.max}" step="1" value="${v}" data-ed-adj="${d.key}">
          <span class="adj-val">${v}</span>
        </div>`;
      }).join('');
      return `<details class="adjust-group" ${index === 0 ? 'open' : ''}>
        <summary>${t(group.key)}</summary>
        <div class="adjust-group-body">${rows}</div>
      </details>`;
    }).join('');
  }

  function drawFrameThumb(cv, fid){
    const f = FRAME_PRESETS.find(x => x.id === fid);
    const x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    const pw = 96, ph = 64;
    const g = frameGeomFor(pw, ph, f, 0);
    const s = Math.min(cv.width/g.W, cv.height/g.H);
    x.save();
    x.translate((cv.width - g.W*s)/2, (cv.height - g.H*s)/2);
    x.scale(s, s);
    if(f.type !== 'none'){
      x.fillStyle = f.paper;
      x.fillRect(0, 0, g.W, g.H);
    }
    const grd = x.createLinearGradient(g.L, g.T, g.L, g.T+g.ph);
    grd.addColorStop(0, '#d8c39a'); grd.addColorStop(0.5, '#7d6242'); grd.addColorStop(1, '#4c3a24');
    x.fillStyle = grd;
    x.fillRect(g.L, g.T, g.pw, g.ph);
    drawDeco(x, g, false);
    x.restore();
  }

  function renderFramePanel(){
    $('#ed-frame-grid').innerHTML = FRAME_PRESETS.map(f => {
      const on = state.frame === f.id;
      return `<button type="button" class="ed-fcard ${on?'on':''}" data-action="ed-frame" data-id="${f.id}" aria-pressed="${on}">
        <div class="ed-fthumb"><canvas width="132" height="88" data-fthumb="${f.id}"></canvas></div>
        <div class="ed-fname">${I18N.framePresetName(f.id, f.name)}</div>
      </button>`;
    }).join('');
    $$('#ed-frame-grid canvas[data-fthumb]').forEach(cv => drawFrameThumb(cv, cv.dataset.fthumb));
    $('#ed-frame-border').value = state.frameBorder;
    $('#ed-border-val').textContent = state.frameBorder;
    $('#ed-caption').checked = state.caption;
    $('#ed-caption-text').value = state.captionText;
    $('#ed-datestamp').checked = state.dateStamp;
    const f = framePreset();
    $('#ed-frame-opts').style.display = f.type === 'none' ? 'none' : 'block';
    $('#ed-caption-row').style.display = (f.deco === 'caption') ? 'flex' : 'none';
  }

  function renderStickerPanel(){
    const cats = [
      {id:'doodle', name:t('addDoodle')}, {id:'emoji', name:t('emoji')}, {id:'text', name:t('text')},
    ];
    $('#ed-sticker-cats').innerHTML = cats.map(c =>
      `<button class="cat ${state.stickerCat===c.id?'sel':''}" data-action="ed-sticker-cat" data-id="${c.id}">${c.name}</button>`).join('');

    let html = '';
    if(state.stickerCat === 'doodle'){
      html = DOODLES.map((d,i) =>
        `<button class="sticker-btn" data-action="ed-add-doodle" data-type="${d.type}" title="${I18N.doodleName(d.type, d.name)}">
          <canvas width="46" height="46" data-doodle="${d.type}" data-color="${DOODLE_COLORS[i%DOODLE_COLORS.length]}"></canvas>
        </button>`).join('');
    } else if(state.stickerCat === 'emoji'){
      html = EMOJIS.map(e => `<button class="sticker-btn" data-action="ed-add-emoji" data-glyph="${e}">${e}</button>`).join('');
    } else {
      html = TEXTS.map(item => {
        const label = I18N.stickerText(item.text);
        return `<button class="sticker-btn txtbtn" data-action="ed-add-text" data-text="${label}" data-color="${item.color}" style="color:${item.color}">${label}</button>`;
      }).join('');
    }
    $('#ed-sticker-grid').innerHTML = html;

    $$('#ed-sticker-grid canvas[data-doodle]').forEach(cv => {
      const x = cv.getContext('2d');
      x.clearRect(0, 0, 46, 46);
      x.save();
      x.translate(23, 23);
      Util.drawDoodle(x, cv.dataset.doodle, cv.dataset.color, '#FBF6E8', 34);
      x.restore();
    });
    updateSelbar();
  }

  function updateSelbar(){
    const sel = state.stickers.find(s => s.id === state.selectedId);
    const bar = $('#ed-selbar');
    if(sel){
      bar.style.display = 'flex';
      $('#ed-sticker-size').value = sel.s;
    } else {
      bar.style.display = 'none';
    }
  }

  function updateInfo(){
    if(state.img){
      $('#ed-info').textContent = `${state.img.width} × ${state.img.height} px`;
    } else {
      $('#ed-info').textContent = '';
    }
  }

  /* ==================== 贴纸拖拽 ==================== */
  function stickerHit(x, y){
    for(let i = state.stickers.length-1; i>=0; i--){
      const s = state.stickers[i];
      const r = s.s*0.62;
      if(Math.abs(x-s.x) <= r && Math.abs(y-s.y) <= r) return s;
    }
    return null;
  }
  function canvasPos(e){
    const cv = $('#ed-canvas');
    const rect = cv.getBoundingClientRect();
    const g = frameGeom();
    return {
      x: (e.clientX - rect.left) / rect.width * g.W,
      y: (e.clientY - rect.top) / rect.height * g.H,
    };
  }
  function initCanvasDrag(){
    const cv = $('#ed-canvas');
    let dragging = null, raf = 0;

    cv.addEventListener('pointerdown', e => {
      if(!state.img) return;
      const p = canvasPos(e);
      const hit = stickerHit(p.x, p.y);
      state.selectedId = hit ? hit.id : null;
      if(hit){
        dragging = hit;
        cv.setPointerCapture(e.pointerId);
        cv.style.cursor = 'grabbing';
      } else {
        cv.style.cursor = 'default';
      }
      updateSelbar();
      schedule();
    });

    cv.addEventListener('pointermove', e => {
      if(!dragging) return;
      if(raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const g = frameGeom();
        const p = canvasPos(e);
        dragging.x = Util.clamp(p.x, g.L + 16, g.L + g.pw - 16);
        dragging.y = Util.clamp(p.y, g.T + 16, g.T + g.ph - 16);
        schedule();
      });
    });

    const endDrag = () => { dragging = null; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
  }

  /* ==================== 动作 ==================== */
  function onAction(a, target){
    switch(a){
      case 'ed-open':
        $('#ed-file').click();
        break;

      case 'ed-download':
        exportPNG();
        break;

      case 'ed-rot':
        state.rot = (state.rot + 90) % 360;
        renderFramePanel(); schedule();
        break;

      case 'ed-flip-h':
        state.flipH = !state.flipH;
        schedule();
        break;

      case 'ed-flip-v':
        state.flipV = !state.flipV;
        schedule();
        break;

      case 'ed-reset-adj':
        state.adj = { ...defAdj };
        renderAdjustPanel(); schedule();
        Util.toast(t('toastResetAdjust'));
        break;

      case 'ed-brand':
        state.brand = target.dataset.id;
        renderFilterPanel();
        break;

      case 'ed-filter': {
        const id = target.dataset.id;
        if(state.filters.some(x => x.id === id)){
          Util.toast(t('toastFilterExists'));
          return;
        }
        state.filters.push({ uid:state.filterSeq++, id, k:1 });
        renderFilterPanel();
        schedule();
        Util.toast(t('toastFilterAdded'));
        break;
      }

      case 'ed-del-filter':
        state.filters = state.filters.filter(x => x.uid !== +target.dataset.uid);
        renderFilterPanel();
        schedule();
        break;

      case 'ed-frame':
        state.frame = target.dataset.id;
        if(!state.captionText){
          state.captionText = '';
        }
        renderFramePanel();
        schedule();
        break;

      case 'ed-sticker-cat':
        state.stickerCat = target.dataset.id;
        renderStickerPanel();
        break;

      case 'ed-add-emoji': {
        if(!state.img) return;
        const g = frameGeom();
        const s = 150;
        state.stickers.push({ id:state.stickerSeq++, kind:'emoji', glyph:target.dataset.glyph,
          x: g.L + g.pw/2 + Util.rand(-80,80), y: g.T + g.ph/2 + Util.rand(-100,100), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); schedule();
        break;
      }

      case 'ed-add-text': {
        if(!state.img) return;
        const g = frameGeom();
        const s = 140;
        state.stickers.push({ id:state.stickerSeq++, kind:'text', text:target.dataset.text, color:target.dataset.color,
          x: g.L + g.pw/2 + Util.rand(-60,60), y: g.T + g.ph/2 + Util.rand(-100,100), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); schedule();
        break;
      }

      case 'ed-add-doodle': {
        if(!state.img) return;
        const g = frameGeom();
        const s = 180;
        const color = DOODLE_COLORS[Math.floor(Math.random()*DOODLE_COLORS.length)];
        state.stickers.push({ id:state.stickerSeq++, kind:'doodle', type:target.dataset.type, color,
          x: g.L + g.pw/2 + Util.rand(-80,80), y: g.T + g.ph/2 + Util.rand(-100,100), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); schedule();
        break;
      }

      case 'ed-del-sticker':
        if(state.selectedId){
          state.stickers = state.stickers.filter(s => s.id !== state.selectedId);
          state.selectedId = null;
          updateSelbar(); schedule();
        }
        break;

      case 'ed-clear-stickers':
        state.stickers = [];
        state.selectedId = null;
        updateSelbar(); schedule();
        Util.toast(t('toastStickersClear'));
        break;

      case 'ed-tab-filter': case 'ed-tab-adjust': case 'ed-tab-frame': case 'ed-tab-sticker':
        $$('#view-editor .tab').forEach(x => x.classList.toggle('sel', x === target));
        $('#ed-panel-filter').style.display = a==='ed-tab-filter' ? 'block' : 'none';
        $('#ed-panel-adjust').style.display = a==='ed-tab-adjust' ? 'block' : 'none';
        $('#ed-panel-frame').style.display = a==='ed-tab-frame' ? 'block' : 'none';
        $('#ed-panel-sticker').style.display = a==='ed-tab-sticker' ? 'block' : 'none';
        break;
    }
  }

  function onInput(e){
    const t = e.target;

    if(t.dataset.edAdj){
      state.adj[t.dataset.edAdj] = +t.value;
      const row = t.closest('.adj-row');
      if(row) row.querySelector('.adj-val').textContent = t.value;
      schedule();
      return;
    }
    if(t.dataset.uid){
      const fl = state.filters.find(x => x.uid === +t.dataset.uid);
      if(fl){ fl.k = +t.value/100; schedule(); }
      return;
    }
    switch(t.id){
      case 'ed-frame-border':
        state.frameBorder = +t.value;
        $('#ed-border-val').textContent = t.value;
        renderFramePanel(); schedule();
        break;
      case 'ed-sticker-size': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.s = +t.value; schedule(); }
        break;
      }
      case 'ed-caption-text':
        state.captionText = t.value;
        schedule();
        break;
    }
  }

  function onChange(e){
    const t = e.target;
    if(t.id === 'ed-caption'){
      state.caption = t.checked;
      schedule();
    } else if(t.id === 'ed-datestamp'){
      state.dateStamp = t.checked;
      schedule();
    }
  }

  /* ==================== 进入/离开 ==================== */
  function enter(){
    $('#view-editor').classList.add('active');
    if(state.img){
      renderPreview();
    } else {
      $('#ed-canvas').style.display = 'none';
      $('#ed-drop').style.display = 'flex';
    }
    renderFramePanel();
  }
  function onLeave(){}

  /* ==================== 初始化 ==================== */
  function init(){
    renderFilterPanel();
    renderAdjustPanel();
    renderFramePanel();
    renderStickerPanel();
    initCanvasDrag();

    /* 文件输入 */
    $('#ed-file').addEventListener('change', e => {
      const f = e.target.files[0];
      e.target.value = '';
      if(f) loadFile(f);
    });

    /* 拖拽载入 */
    const stage = $('#ed-stage');
    ['dragenter','dragover'].forEach(ev => stage.addEventListener(ev, e => {
      e.preventDefault();
      stage.classList.add('drag');
    }));
    ['dragleave','drop'].forEach(ev => stage.addEventListener(ev, e => {
      e.preventDefault();
      stage.classList.remove('drag');
    }));
    stage.addEventListener('drop', e => {
      const f = e.dataTransfer.files[0];
      if(f) loadFile(f);
    });

    /* 按住对比原图 */
    const cmp = $('#ed-compare');
    cmp.addEventListener('pointerdown', e => {
      if(!state.img) return;
      e.preventDefault();
      state.comparing = true;
      schedule();
    });
    ['pointerup','pointercancel','pointerleave'].forEach(ev => cmp.addEventListener(ev, () => {
      if(state.comparing){
        state.comparing = false;
        schedule();
      }
    }));

    document.addEventListener('filmlab:language', () => {
      renderAll();
      if(state.img) schedule();
    });
  }

  return { init, enter, onLeave, onAction, onInput, onChange, loadFile };
})();
