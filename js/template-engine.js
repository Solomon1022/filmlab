/* ==================== FILMLAB · 模板渲染引擎（THEME 03） ==================== */
/* 图层顺序：背景 → behind 文字 → 照片槽位 → INS 卡片 → 前景文字 → 装饰 → 颗粒/暗角 */
window.TPL_ENGINE = (function(){
  const BASE_W = 1350;

  /* ---- 确定性随机（避免纸纹/颗粒每次重绘闪烁） ---- */
  function mulberry32(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const bgCache = {};
  function bgImage(bg){
    if(bg.kind !== 'img') return null;
    if(bgCache[bg.id]) return bgCache[bg.id];
    const img = new Image();
    img.src = bg.src;
    bgCache[bg.id] = img;
    return img;
  }

  function tplById(id){ return TPL_DATA.TEMPLATES.find(t => t.id === id) || TPL_DATA.TEMPLATES[0]; }
  function fontCss(id){ const f = TPL_DATA.FONTS.find(x => x.id === id); return f ? f.css : 'sans-serif'; }

  /* ---- 画布尺寸 ---- */
  function sizeFor(tpl){ return { w:BASE_W, h:Math.round(BASE_W * tpl.ratio[1] / tpl.ratio[0]) }; }

  /* ---- 纸纹程序纹理 ---- */
  const PAPER = {
    paper:{base:'#f4efe6', spec:'#b7aa90', fiber:'#dcd2bd'},
    beige:{base:'#efe3c8', spec:'#c4b184', fiber:'#dccfae'},
    kraft:{base:'#d9b98c', spec:'#a9865a', fiber:'#c8a878'},
    dark: {base:'#17130f', spec:'#3a322a', fiber:'#241f1a'},
  };
  function drawPaperBg(ctx, w, h, kind, seed){
    const p = PAPER[kind] || PAPER.paper;
    ctx.fillStyle = p.base; ctx.fillRect(0,0,w,h);
    const rnd = mulberry32(seed || 7);
    /* 斑点 */
    for(let i=0;i<(w*h)/22000;i++){
      ctx.fillStyle = rnd()>0.5 ? p.spec : p.fiber;
      ctx.globalAlpha = 0.04 + rnd()*0.05;
      const s = 0.5 + rnd()*1.6;
      ctx.beginPath(); ctx.arc(rnd()*w, rnd()*h, s, 0, 7); ctx.fill();
    }
    /* 纤维横纹 */
    ctx.globalAlpha = 0.05; ctx.strokeStyle = p.fiber; ctx.lineWidth = 1;
    for(let y=0;y<h;y+=3 + rnd()*4){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w, y + (rnd()-0.5)*2); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  function drawImageCover(ctx, img, x, y, w, h, zoom, ox, oy, flipH, flipV, rotate){
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if(!iw || !ih) return;
    const z = (typeof zoom === 'number' && isFinite(zoom)) ? Math.max(1, Math.min(3, zoom)) : 1;
    const rot = (typeof rotate === 'number' && isFinite(rotate)) ? rotate : 0;
    const rad = rot * Math.PI / 180;
    const ac = Math.abs(Math.cos(rad)), as = Math.abs(Math.sin(rad));
    const s0 = Math.max(w/iw, h/ih) * z;
    const dw0 = iw*s0, dh0 = ih*s0;
    /* Keep a rotated photo covering the whole slot: expand just enough for the rotation. */
    let cvr = 1;
    if(rot){ cvr = Math.max((w*ac + h*as) / dw0, (w*as + h*ac) / dh0, 1); }
    const sc = s0 * cvr;
    const dw = iw*sc, dh = ih*sc;
    const maxX = Math.max(0, (dw-w)/2), maxY = Math.max(0, (dh-h)/2);
    const sx = Math.max(-maxX, Math.min(maxX, (ox || 0)*w));
    const sy = Math.max(-maxY, Math.min(maxY, (oy || 0)*h));
    if(rot || flipH || flipV){
      ctx.save();
      ctx.translate(x + w/2 + sx, y + h/2 + sy);
      if(rot) ctx.rotate(rad);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -dw/2, -dh/2, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(img, x + (w-dw)/2 + sx, y + (h-dh)/2 + sy, dw, dh);
    }
  }
  function photoToneCss(pa){
    if(!pa) return '';
    let out = '';
    const b = pa.brightness == null ? 1 : +pa.brightness;
    const ct = pa.contrast == null ? 1 : +pa.contrast;
    const sa = pa.saturation == null ? 1 : +pa.saturation;
    if(b !== 1) out += ' brightness(' + b + ')';
    if(ct !== 1) out += ' contrast(' + ct + ')';
    if(sa !== 1) out += ' saturate(' + sa + ')';
    if(+pa.blur > 0) out += ' blur(' + (+pa.blur) + 'px)';
    if(pa.grayscale) out += ' grayscale(1)';
    return out;
  }

  /* ---- 背景（含上下硬切/左右双栏的固定纸区、窗格的格底） ---- */
  function drawBackground(ctx, tpl, st, w, h){
    if(tpl.cat === 'ins'){ ctx.fillStyle = '#16140f'; ctx.fillRect(0,0,w,h); return; }
    const bgId = (st.bg && st.bg[tpl.id]) || tpl.bg || 'paper';
    const bg = TPL_DATA.BACKGROUNDS.find(b => b.id === bgId) || TPL_DATA.BACKGROUNDS[0];
    const custom = st.bgCustom;

    if(tpl.id === 'split-v'){
      const topId = (st.bgBySlot && st.bgBySlot[tpl.id] && st.bgBySlot[tpl.id][0]) || tpl.topBg || 'paper';
      const topBg = TPL_DATA.BACKGROUNDS.find(b => b.id === topId) || TPL_DATA.BACKGROUNDS[0];
      paintBg(ctx, 0, 0, w, h*0.50, topBg, custom, 11);
      paintBg(ctx, 0, h*0.50, w, h*0.50, bg, custom, 12);
    } else if(tpl.id === 'split-h'){
      const leftId = (st.bgBySlot && st.bgBySlot[tpl.id] && st.bgBySlot[tpl.id][0]) || tpl.leftBg || 'paper';
      const leftBg = TPL_DATA.BACKGROUNDS.find(b => b.id === leftId) || TPL_DATA.BACKGROUNDS[0];
      paintBg(ctx, 0, 0, w*0.50, h, leftBg, custom, 13);
      paintBg(ctx, w*0.50, 0, w*0.50, h, bg, custom, 14);
    } else if(tpl.id === 'grid4'){
      paintBg(ctx, 0, 0, w, h, bg, custom, 15);
      const cells = [[0,0],[0.5,0],[0,0.5],[0.5,0.5]];
      (tpl.cellBgs||[]).forEach((c, i)=>{
        if(!c) return;
        const cb = TPL_DATA.BACKGROUNDS.find(b => b.id === c);
        if(cb) paintBg(ctx, cells[i][0]*w, cells[i][1]*h, w*0.5, h*0.5, cb, null, 16+i);
      });
    } else if(tpl.id === 'contact'){
      paintBg(ctx, 0, 0, w, h, bg, custom, 17);
    } else {
      paintBg(ctx, 0, 0, w, h, bg, custom, 18);
    }
  }
  function paintBg(ctx, x, y, w, h, bg, custom, seed){
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if(custom && custom.complete && (custom.naturalWidth || custom.width)){ drawImageCover(ctx, custom, x, y, w, h); ctx.restore(); return; }
    if(bg.kind === 'img'){
      const img = bgImage(bg);
      if(img && img.complete && (img.naturalWidth || img.width)){ drawImageCover(ctx, img, x, y, w, h); }
      else { ctx.translate(x, y); drawPaperBg(ctx, w, h, 'paper', seed); }
      ctx.restore();
      return;
    }
    ctx.translate(x, y);
    drawPaperBg(ctx, w, h, bg.id, seed);
    ctx.restore();
  }

  /* ---- 滤镜 CSS（槽位照片：预设滤镜 + 模板调色） ---- */
  function presetCss(id){
    if(!id || !window.DATA) return '';
    const f = window.DATA.FILTER_PRESETS.find(x => x.id === id);
    if(!f) return '';
    const c = f.css || {};
    const p = v => (v===undefined || v===null) ? '' : v;
    return `brightness(${p(c.br)||1}) contrast(${p(c.ct)||1}) saturate(${p(c.sa)||1}) sepia(${p(c.se)||0}) hue-rotate(${p(c.hu)||0}deg) grayscale(${p(c.gr)||0}) blur(${p(c.bl)||0}px)`;
  }
  function slotFilter(st, tpl, idx){
    const g = TPL_DATA.GRADES[tpl.photoGrade] || TPL_DATA.GRADES.none;
    const pre = presetCss(st.filters && st.filters[idx]);
    let grade = `brightness(${g.br}) contrast(${g.ct}) saturate(${g.sa}) sepia(${g.se}) hue-rotate(${g.hu}deg)`;
    if((tpl.bw||[]).includes(idx)) grade = `grayscale(1) contrast(${g.ct}) brightness(${g.br})`;
    return (pre ? pre + ' ' : '') + grade;
  }

  /* ---- 半色调波点（每张照片独立设置：密度 / 大小 / 对比度 / 亮度 / 网角 / 形状 / 颜色 / 原色 / 反相） ---- */
  const HT_DEFAULTS = { density:110, size:1, contrast:1.15, brightness:0, angle:45, shape:'circle', color:'#2b211b', colorMode:'mono', invert:false };
  function halftoneOpts(tpl, st, idx){
    const arr = st && st.htBy && st.htBy[tpl.id];
    const h = (arr && arr[idx]) || {};
    const num = (v, d) => (v === undefined || v === null || !isFinite(+v)) ? d : +v;
    const defOn = (tpl.halftone||[]).includes(idx);
    return {
      on: h.on === undefined ? defOn : !!h.on,
      density: Math.max(20, Math.min(180, num(h.density, HT_DEFAULTS.density))),
      size: Math.max(0.35, Math.min(1.6, num(h.size, HT_DEFAULTS.size))),
      contrast: Math.max(0.5, Math.min(2.5, num(h.contrast, HT_DEFAULTS.contrast))),
      brightness: Math.max(-0.35, Math.min(0.35, num(h.brightness, HT_DEFAULTS.brightness))),
      angle: num(h.angle, HT_DEFAULTS.angle),
      shape: h.shape === 'square' ? 'square' : 'circle',
      color: /^#[0-9a-f]{6}$/i.test(h.color || '') ? h.color : HT_DEFAULTS.color,
      colorMode: h.colorMode === 'color' ? 'color' : 'mono',
      invert: !!h.invert
    };
  }
  function halftoneCanvas(img, ho){
    /* Use a 720px working image: 260px was far too coarse for real halftone dots. */
    const maxW = 720;
    const s = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(8, Math.round(img.naturalWidth * s));
    const h = Math.max(8, Math.round(img.naturalHeight * s));
    const src = document.createElement('canvas'); src.width = w; src.height = h;
    const c1 = src.getContext('2d', { willReadFrequently:true });
    c1.drawImage(img, 0, 0, w, h);
    const data = c1.getImageData(0, 0, w, h).data;
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const c2 = out.getContext('2d');
    const spacing = w / ho.density;
    const rad = ho.angle * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const rng = Math.ceil(Math.hypot(w, h) / 2 / spacing) + 2;
    c2.save(); c2.translate(w/2, h/2); c2.rotate(rad);
    for(let gy=-rng; gy<=rng; gy++) {
      for(let gx=-rng; gx<=rng; gx++) {
        const u = gx*spacing, v = gy*spacing;
        const x = w/2 + u*cs - v*sn, y = h/2 + u*sn + v*cs;
        if(x < 0 || y < 0 || x >= w || y >= h) continue;
        const p = (((y|0) * w) + (x|0)) * 4;
        const cr = data[p], cg = data[p+1], cb = data[p+2];
        const lum = (0.2126*cr + 0.7152*cg + 0.0722*cb) / 255;
        let t = (0.5 - lum - ho.brightness) * ho.contrast + 0.5;
        if(ho.invert) t = 1 - t;
        t = Math.max(0, Math.min(1, t));
        const r = spacing * 0.5 * Math.sqrt(t) * ho.size;
        if(r < 0.22) continue;
        c2.fillStyle = ho.colorMode === 'color' ? 'rgb(' + cr + ',' + cg + ',' + cb + ')' : ho.color;
        if(ho.shape === 'square') c2.fillRect(u-r, v-r, r*2, r*2);
        else { c2.beginPath(); c2.arc(u, v, r, 0, Math.PI*2); c2.fill(); }
      }
    }
    c2.restore();
    return out;
  }
  let halftoneCache = {__n:0};
  function halftoneFor(img, opts){
    const k = img.src + '|' + [opts.density,opts.size,opts.contrast,opts.brightness,opts.angle,opts.shape,opts.color,opts.colorMode,opts.invert].join('|');
    if(halftoneCache[k]) return halftoneCache[k];
    if(halftoneCache.__n > 36){ halftoneCache = {__n:0}; }
    const c = halftoneCanvas(img, opts);
    halftoneCache[k] = c; halftoneCache.__n++;
    return c;
  }

  /* ---- 槽位照片 ---- */
  function slotGeom(st, tpl, idx){
    const g = tpl.slotsGeom[idx]; if(!g) return g;
    const o = st.slotBoxes && st.slotBoxes[tpl.id] && st.slotBoxes[tpl.id][idx];
    if(!o) return g;
    return Object.assign({}, g, {nx:o.nx, ny:o.ny, nw:o.nw, nh:o.nh});
  }
  function drawSlot(ctx, tpl, st, idx, w, h){
    const img = st.photos && st.photos[idx];
    const g = slotGeom(st, tpl, idx);
    if(!g) return;
    const x = g.nx*w, y = g.ny*h, sw = g.nw*w, sh = g.nh*h;
    const padj = (st.photoAdj && st.photoAdj[tpl.id] && st.photoAdj[tpl.id][idx]) || {};
    const rawFrame = g.frame || '';
    const borderOn = (padj.borderOn === undefined || padj.borderOn === null) ? !!rawFrame : !!padj.borderOn;
    const frameType = borderOn ? (rawFrame || 'white') : '';
    const frameW = (typeof padj.borderWidth === 'number' && isFinite(padj.borderWidth)) ? padj.borderWidth : (g.frameW != null ? g.frameW : 0.012);
    const frameColor = /^#[0-9a-f]{6}$/i.test(padj.borderColor || '') ? padj.borderColor : '#fbfbf7';
    const fg = Object.assign({}, g, {frame:frameType, frameW:frameW, _frameColor:frameColor});
    ctx.save();
    if(g.rot){ ctx.translate(x+sw/2, y+sh/2); ctx.rotate(g.rot*Math.PI/180); ctx.translate(-(x+sw/2), -(y+sh/2)); }
    /* 相框 / 描边（可在样式里开/关、调粗细和颜色） */
    if(fg.frame){
      drawFrame(ctx, fg, x, y, sw, sh, w);
    }
    if(!img) { ctx.restore(); return; }
    /* 裁剪 */
    const shape = g.shape || 'rect';
    const pad = fg.frame === 'polaroid' ? 0.045*sw : (fg.frame ? fg.frameW*w : 0);
    ctx.beginPath();
    if(shape === 'circle'){ ctx.arc(x+sw/2, y+sh/2, Math.max(1, Math.min(sw,sh)/2 - pad), 0, 7); }
    else { roundRect(ctx, x+pad, y+pad, sw-2*pad, sh-2*pad, fg.frame === 'polaroid' ? 0 : pad*0.6); }
    ctx.clip();

    let source = img;
    const ho = halftoneOpts(tpl, st, idx);
    if(ho.on) source = halftoneFor(img, ho);
    ctx.filter = slotFilter(st, tpl, idx) + photoToneCss(padj);
    drawImageCover(ctx, source, x+pad, y+pad, sw-2*pad, sh-2*pad, padj.zoom || 1, padj.x || 0, padj.y || 0, !!padj.flipH, !!padj.flipV, padj.rotate || 0);
    ctx.filter = 'none';
    ctx.restore();
  }
  function drawFrame(ctx, g, x, y, sw, sh, w){
    ctx.save();
    if(g.frame === 'polaroid'){
      const fw = 0.05*sw, fb = 0.20*sh;
      ctx.fillStyle = g._frameColor || '#fbfbf7';
      ctx.shadowColor = 'rgba(40,30,20,0.35)'; ctx.shadowBlur = 0.02*w; ctx.shadowOffsetY = 0.008*w;
      roundRect(ctx, x, y, sw, sh, 0.008*w); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.restore();
      return;
    }
    if(g.frame === 'white' || g.frame === 'thin'){
      const bw = g.frameW*w;
      ctx.fillStyle = g._frameColor || '#fbfbf7';
      ctx.shadowColor = 'rgba(30,25,15,0.3)'; ctx.shadowBlur = 0.015*w; ctx.shadowOffsetY = 0.006*w;
      roundRect(ctx, x-bw, y-bw, sw+2*bw, sh+2*bw, 0.006*w); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.restore();
      return;
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r){
    r = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  /* ---- 文字 ---- */
  function textValue(st, tpl, t){
    const o = st.texts && st.texts[tpl.id] && st.texts[tpl.id][t.key];
    if(o !== undefined && o !== null) return o;
    return t.def[I18N.lang] || t.def.zh;
  }
  function wrapLines(ctx, text, maxW){
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for(const wd of words){
      const test = cur ? cur + ' ' + wd : wd;
      if(ctx.measureText(test).width > maxW && cur){ lines.push(cur); cur = wd; }
      else cur = test;
    }
    if(cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function textScaleFor(st, tpl, key){ const v = st.textScales && st.textScales[tpl.id] && st.textScales[tpl.id][key]; return (typeof v === 'number' && isFinite(v) && v > 0) ? v : 1; }
  function textColorFor(st, tpl, key, fallback){ const v = st.textColors && st.textColors[tpl.id] && st.textColors[tpl.id][key]; return /^#[0-9a-f]{6}$/i.test(v || '') ? v : fallback; }
  function drawText(ctx, t, tpl, st, w, h){
    if(st.textHidden && st.textHidden[tpl.id] && st.textHidden[tpl.id][t.key]) return;
    const val = textValue(st, tpl, t);
    if(!val) return;
    const tp = st.textPos && st.textPos[tpl.id] && st.textPos[tpl.id][t.key];
    const tnx = (tp && typeof tp.nx === 'number') ? tp.nx : t.nx;
    const tny = (tp && typeof tp.ny === 'number') ? tp.ny : t.ny;
    const font = (st.fonts && st.fonts[tpl.id] && st.fonts[tpl.id][t.key]) || t.font || 'hand';
    const align = (st.aligns && st.aligns[tpl.id] && st.aligns[tpl.id][t.key]) || t.align || 'center';
    const size = t.size * w * textScaleFor(st, tpl, t.key);
    const color = textColorFor(st, tpl, t.key, t.color || '#2b211b');
    ctx.font = `${size}px ${fontCss(font)}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';

    if(t.arc){
      const arc = tp ? Object.assign({}, t.arc, {cx:t.arc.cx + (tnx - t.nx)*w, cy:t.arc.cy + (tny - t.ny)*h}) : t.arc;
      drawArcText(ctx, val, arc, size, color, align);
      return;
    }
    ctx.textAlign = align === 'center' ? 'center' : align;
    const maxW = t.nw * w;
    const lines = (t.wrap || val.length > 40) ? wrapLines(ctx, val, maxW) : [val];
    const lh = size * (t.lineH || 1.25);
    const startY = tny*h - (lines.length-1)*lh/2;
    lines.forEach((ln, i) => {
      const tx = align === 'center' ? tnx*w + maxW/2 : align === 'right' ? tnx*w + maxW : tnx*w;
      ctx.fillText(ln, tx, startY + i*lh, maxW);
    });
  }
  function drawExtraTexts(ctx, tpl, st, w, h){
    const arr = (st.extraTexts && st.extraTexts[tpl.id]) || [];
    arr.forEach(ex => {
      const val = String(ex.text == null ? '' : ex.text); if(!val) return;
      const size = Math.max(0.012, Math.min(0.2, ex.size || 0.04)) * w;
      const align = ex.align || 'center';
      const maxW = Math.max(0.05, ex.nw || 0.76) * w;
      ctx.save();
      ctx.font = size + 'px ' + fontCss(ex.font || 'hand');
      ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(ex.color || '') ? ex.color : '#2b211b';
      ctx.textBaseline = 'middle';
      ctx.textAlign = align === 'center' ? 'center' : align;
      const lines = wrapLines(ctx, val, maxW);
      const lh = size * 1.25;
      const startY = (ex.ny != null ? ex.ny : 0.15) * h - (lines.length - 1) * lh / 2;
      const nx = ex.nx != null ? ex.nx : 0.12;
      lines.forEach((ln, i) => {
        const tx = align === 'center' ? nx*w + maxW/2 : align === 'right' ? nx*w + maxW : nx*w;
        ctx.fillText(ln, tx, startY + i*lh, maxW);
      });
      ctx.restore();
    });
  }
  function drawArcText(ctx, val, arc, size, color){
    const {cx, cy, r} = arc;
    const chars = Array.from(String(val));
    const total = chars.length * size * 0.62;
    const span = Math.min(1.9, total / r);
    let ang = Math.PI/2 + span/2;
    ctx.save();
    ctx.font = `${size}px ${fontCss('hand')}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for(const ch of chars){
      const x = cx + r*Math.cos(ang);
      const y = cy + r*Math.sin(ang);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang - Math.PI/2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      ang -= size*0.62 / r;
    }
    ctx.restore();
  }

  /* ---- 装饰 ---- */
  function drawDeco(ctx, tpl, st, w, h){
    (tpl.deco||[]).forEach(d => {
      if(d === 'tape') drawTape(ctx, w, h);
      else if(d === 'stamps') drawStamps(ctx, w, h);
      else if(d === 'sprocket') drawSprocket(ctx, w, h);
      else if(d === 'gridlines') drawGridlines(ctx, w, h);
      else if(d === 'pagedivide') drawPageDivide(ctx, w, h);
    });
  }
  function drawTape(ctx, w, h){
    ctx.save();
    ctx.globalAlpha = 0.55; ctx.fillStyle = '#e8dfc8';
    const rnd = mulberry32(21);
    for(let i=0;i<4;i++){
      const x = (i%2===0 ? 0.03 : 0.93)*w, y = (i<2 ? 0.05 : 0.93)*h;
      ctx.save();
      ctx.translate(x, y); ctx.rotate((rnd()-0.5)*0.5);
      ctx.fillRect(-0.05*w, -0.008*h, 0.1*w, 0.016*h);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawStamps(ctx, w, h){
    ctx.save();
    ctx.strokeStyle = '#8c5b3f'; ctx.lineWidth = 0.0028*w; ctx.globalAlpha = 0.75;
    const rnd = mulberry32(31);
    for(let i=0;i<2;i++){
      const x = (0.88 + rnd()*0.02)*w, y = (0.10 + rnd()*0.12)*h, r = 0.045*w;
      roundRect(ctx, x-r, y-r, 2*r, 2*r, 0.004*w);
      ctx.setLineDash([0.008*w, 0.006*w]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(x, y, r*0.5, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x-r*0.8, y); ctx.lineTo(x+r*0.8, y);
      ctx.moveTo(x, y-r*0.8); ctx.lineTo(x, y+r*0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawSprocket(ctx, w, h){
    ctx.save();
    ctx.fillStyle = '#0c0a08';
    const rnd = mulberry32(41);
    const r = 0.011*w;
    for(let i=0;i<16;i++){
      const x = (i+0.5)*w/16, y1 = 0.045*h, y2 = 0.955*h;
      roundRect(ctx, x-r, y1-r, 2*r, 2*r, r*0.4); ctx.fill();
      roundRect(ctx, x-r, y2-r, 2*r, 2*r, r*0.4); ctx.fill();
    }
    ctx.restore();
  }
  function drawGridlines(ctx, w, h){
    ctx.save();
    ctx.strokeStyle = '#b9ad92'; ctx.lineWidth = 0.0016*w;
    ctx.beginPath();
    ctx.moveTo(w*0.5, 0); ctx.lineTo(w*0.5, h);
    ctx.moveTo(0, h*0.5); ctx.lineTo(w, h*0.5);
    ctx.stroke();
    ctx.restore();
  }
  function drawPageDivide(ctx, w, h){
    ctx.save();
    ctx.strokeStyle = '#b9ad92'; ctx.lineWidth = 0.0016*w;
    ctx.beginPath(); ctx.moveTo(w*0.5, h*0.03); ctx.lineTo(w*0.5, h*0.97); ctx.stroke();
    ctx.restore();
  }

  /* ---- INS 系统提示卡片 ---- */
  function cardText(st, tpl, key, fallback){
    const o = st.texts && st.texts[tpl.id] && st.texts[tpl.id][key];
    if(o !== undefined && o !== null) return o;
    if(fallback && typeof fallback === 'object') return fallback[I18N.lang] || fallback.zh || '';
    return fallback;
  }
  function drawIcon(ctx, icon, x, y, s, color){
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(1.5, s*0.06);
    if(icon === 'eye'){
      ctx.beginPath(); ctx.arc(x, y, s*0.34, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, s*0.12, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x-s*0.55, y+s*0.55); ctx.lineTo(x+s*0.55, y-s*0.55); ctx.stroke();
    } else if(icon === 'wifi'){
      ctx.beginPath(); ctx.arc(x, y+s*0.08, s*0.30, Math.PI*0.75, Math.PI*2.25); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y+s*0.08, s*0.5, Math.PI*0.75, Math.PI*2.25); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y-s*0.1, s*0.06, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x-s*0.55, y-s*0.45); ctx.lineTo(x+s*0.55, y+s*0.45); ctx.stroke();
    } else if(icon === 'bang'){
      ctx.beginPath();
      ctx.moveTo(x, y-s*0.5); ctx.lineTo(x+s*0.4, y+s*0.3); ctx.lineTo(x-s*0.4, y+s*0.3);
      ctx.closePath(); ctx.stroke();
      ctx.fillRect(x-s*0.05, y+s*0.42, s*0.1, s*0.1);
    } else if(icon === 'spinner'){
      ctx.beginPath(); ctx.arc(x, y, s*0.34, 0, 7);
      ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, y, s*0.34, -Math.PI/2, -Math.PI/2 + Math.PI*0.7); ctx.stroke();
    }
    ctx.restore();
  }
  function drawCard(ctx, tpl, st, w, h){
    const c = tpl.card; if(!c) return;
    const pos = (st.cardPos && st.cardPos[tpl.id]) ? Object.assign({}, c.pos, st.cardPos[tpl.id]) : c.pos;
    const x = pos.nx*w, y = pos.ny*h, cw = pos.nw*w;
    const title = cardText(st, tpl, (c.title&&c.title.key), c.title ? c.title.def : '');
    const desc = c.desc ? cardText(st, tpl, c.desc.key, c.desc.def) : '';
    const btn = c.btn ? cardText(st, tpl, c.btn.key, c.btn.def) : '';

    if(c.mini){
      /* 左下角小加载卡 */
      const mh = 0.085*h;
      ctx.save();
      ctx.fillStyle = 'rgba(18,18,20,0.72)';
      roundRect(ctx, x, y, cw, mh, 0.02*w); ctx.fill();
      const s = mh*0.5;
      drawIcon(ctx, 'spinner', x + s, y + mh/2, s*0.9, '#f5f5f7');
      ctx.fillStyle = textColorFor(st, tpl, c.title.key, '#f5f5f7');
      ctx.font = `${(c.title.size || 0.024)*w*textScaleFor(st,tpl,c.title.key)}px ${fontCss((st.fonts&&st.fonts[tpl.id]&&st.fonts[tpl.id][c.title.key]) || c.title.font || 'sans')}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(title, x + s*2.2, y + mh/2);
      ctx.restore();
      return;
    }

    /* 内容高度估算（每个字段可单独调字号/颜色/字体） */
    const cid = tpl.id;
    const tKey = c.title.key, dKey = c.desc ? c.desc.key : '', bKey = c.btn ? c.btn.key : '';
    const titleSize = (c.title.size||0.035)*w*textScaleFor(st,tpl,tKey);
    const descSize = (c.desc? c.desc.size : 0.021)*w*(c.desc ? textScaleFor(st,tpl,dKey) : 1);
    const btnSize = (c.btn? c.btn.size : 0.023)*w*(c.btn ? textScaleFor(st,tpl,bKey) : 1);
    const titleFont = fontCss((st.fonts && st.fonts[cid] && st.fonts[cid][tKey]) || c.title.font || 'sans');
    const descFont = c.desc ? fontCss((st.fonts && st.fonts[cid] && st.fonts[cid][dKey]) || c.desc.font || 'sans') : 'sans-serif';
    const btnFont = c.btn ? fontCss((st.fonts && st.fonts[cid] && st.fonts[cid][bKey]) || c.btn.font || 'sans') : 'sans-serif';
    const titleColor = textColorFor(st,tpl,tKey, c.dark ? '#f5f5f7' : '#1c1c1e');
    const descColor = c.desc ? textColorFor(st,tpl,dKey, c.dark ? '#a7a7ad' : '#5c5c60') : '';
    const btnColor = c.btn ? textColorFor(st,tpl,bKey, c.dark ? '#f5f5f7' : '#1c1c1e') : '';
    const titleAlign = (st.aligns && st.aligns[cid] && st.aligns[cid][tKey]) || 'left';
    const descAlign = c.desc ? ((st.aligns && st.aligns[cid] && st.aligns[cid][dKey]) || 'left') : 'left';
    const pad = 0.05*cw;
    const hasIcon = !!(c.icon && c.icon !== 'none');
    const iconS = titleSize*1.5;
    let descLines = [];
    if(desc){ ctx.save(); ctx.font = `${descSize}px ${descFont}`; descLines = wrapLines(ctx, desc, cw - 2*pad); ctx.restore(); }
    const descH = desc ? descLines.length*descSize*1.6 : 0;
    const btnH = btn ? btnSize*2.6 : 0;
    /* Use the same flow as the actual text placement below (it used to undercount by ~0.9 title + wrapped lines). */
    const chh = pad*0.8 + (hasIcon ? iconS + titleSize*2.4 : iconS*0.8 + titleSize*1.5) + descH + btnH + pad*0.9;

    ctx.save();
    if(c.dark){
      ctx.fillStyle = 'rgba(20,20,22,0.74)';
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 0.03*w;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.90)';
      ctx.shadowColor = 'rgba(0,0,0,0.22)'; ctx.shadowBlur = 0.03*w;
    }
    roundRect(ctx, x, y, cw, chh, 0.028*cw); ctx.fill();
    ctx.shadowColor = 'transparent';

    let cy = y + pad*0.8 + iconS/2;
    const ink = c.dark ? '#f5f5f7' : '#1c1c1e';
    const sub = c.dark ? '#a7a7ad' : '#5c5c60';
    if(c.icon && c.icon !== 'none'){ drawIcon(ctx, c.icon, x + iconS*0.72, cy, iconS*0.72, ink); cy += iconS/2 + titleSize*0.9; }
    else cy += iconS*0.3;

    ctx.fillStyle = titleColor;
    ctx.font = `${titleSize}px ${titleFont}`;
    ctx.textAlign = titleAlign === 'center' ? 'center' : titleAlign; ctx.textBaseline = 'middle';
    const titleX = titleAlign === 'center' ? x + cw/2 : titleAlign === 'right' ? x + cw - pad : x + pad;
    ctx.fillText(title, titleX, cy, cw - 2*pad);
    cy += titleSize*1.5;

    if(desc){
      ctx.fillStyle = descColor;
      ctx.font = `${descSize}px ${descFont}`;
      const dl = descLines;
      const descX = descAlign === 'center' ? x + cw/2 : descAlign === 'right' ? x + cw - pad : x + pad;
      ctx.textAlign = descAlign === 'center' ? 'center' : descAlign;
      dl.forEach(ln => { ctx.fillText(ln, descX, cy, cw - 2*pad); cy += descSize*1.6; });
    }
    if(btn){
      const bw = ctx.measureText(btn).width + btnSize*1.4;
      const bh = btnSize*2.0;
      cy += btnSize*0.6;
      ctx.strokeStyle = btnColor; ctx.lineWidth = Math.max(1.2, btnSize*0.08);
      roundRect(ctx, x + pad, cy, bw, bh, bh*0.5); ctx.stroke();
      ctx.fillStyle = btnColor;
      ctx.font = `${btnSize}px ${btnFont}`;
      ctx.textAlign = 'center';
      ctx.fillText(btn, x + pad + bw/2, cy + bh/2, bw);
    }
    ctx.restore();
  }

  /* ---- 颗粒 + 暗角 ---- */
  function drawFinish(ctx, w, h, tpl){
    const rnd = mulberry32(51);
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#000';
    const n = (w*h)/16000;
    for(let i=0;i<n;i++){ ctx.fillRect(rnd()*w, rnd()*h, 1.2, 1.2); }
    ctx.restore();
    ctx.save();
    const g = ctx.createRadialGradient(w/2, h/2, Math.min(w,h)*0.45, w/2, h/2, Math.max(w,h)*0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, tpl.cat === 'ins' ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* ---- 主渲染 ---- */
  function render(canvas, st){
    const tpl = tplById(st.tplId);
    const {w, h} = sizeFor(tpl);
    if(canvas.width !== w) canvas.width = w;
    if(canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.textBaseline = 'middle';

    drawBackground(ctx, tpl, st, w, h);
    (tpl.texts||[]).filter(t => t.behind).forEach(t => drawText(ctx, t, tpl, st, w, h));
    for(let i=0;i<tpl.slots;i++) drawSlot(ctx, tpl, st, i, w, h);
    drawCard(ctx, tpl, st, w, h);
    (tpl.texts||[]).filter(t => !t.behind).forEach(t => drawText(ctx, t, tpl, st, w, h));
    drawDeco(ctx, tpl, st, w, h);
    drawExtraTexts(ctx, tpl, st, w, h);
    drawFinish(ctx, w, h, tpl);
  }

  function exportPNG(canvas, st){
    const tpl = tplById(st.tplId);
    return new Promise(res => {
      canvas.toBlob(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'filmlab-' + tpl.id + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        res(true);
      }, 'image/png');
    });
  }

  return { render, exportPNG, sizeFor, tplById, backgroundOf:function(st, tpl){ return (st.bg && st.bg[tpl.id]) || tpl.bg || 'paper'; } };
})();
