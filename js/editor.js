/* ==================== Filmlab · 图片编辑模块 ==================== */
window.Editor = (function(){
  const $ = Util.$, $$ = Util.$$;
  const { FILTER_PRESETS, FRAME_PRESETS, ADJUST_DEFS, DOODLES, DOODLE_COLORS, EMOJIS, TEXTS } = DATA;
  const t = (key, vars) => I18N.t(key, vars);

  const ADJUST_DEFS_EXTRA = [
    { key:'grainSize', name:'颗粒大小', group:'detail', min:0, max:100 },
    { key:'grainTexture', name:'颗粒质感', group:'detail', min:0, max:100 },
    { key:'perspV', name:'垂直校正', group:'detail', min:-50, max:50 },
    { key:'perspH', name:'水平校正', group:'detail', min:-50, max:50 },
    { key:'tiltAngle', name:'角度', group:'detail', min:-30, max:30, suffix:'°' },
  ];
  const ALL_ADJUST_DEFS = ADJUST_DEFS.concat(ADJUST_DEFS_EXTRA);
  const ADJ_BY_KEY = {};
  ALL_ADJUST_DEFS.forEach(d => { ADJ_BY_KEY[d.key] = d; });
  const OWN_STICKERS = [
    { file:'8aa351b178e410ab50701c59e20da8eb.png', w:1543, h:1440 },
    { file:'Bulby.png', w:1529, h:2741 },
    { file:'Bulboy-Activated state.png', w:1733, h:2418 },
    { file:'P2.png', w:2048, h:2048 },
    { file:'断虚线-横线.png', w:1117, h:622 },
    { file:'小方格.png', w:1112, h:621 },
    { file:'断虚线-竖线.png', w:313, h:617 },
    { file:'Collective Intelligence.png', w:1254, h:1254 },
  ];
  const ownerStickerCache = new Map();
  function getOwnerSticker(file){
    if(ownerStickerCache.has(file)) return ownerStickerCache.get(file);
    const im = new Image();
    im.onload = () => schedule();
    im.src = (window.OWN_STICKER_DATA && window.OWN_STICKER_DATA[file]) || ('stickers/' + encodeURIComponent(file));
    ownerStickerCache.set(file, im);
    return im;
  }

  const defAdj = {};
  ALL_ADJUST_DEFS.forEach(d => defAdj[d.key] = 0);

  const state = {
    img:null, imgName:'',
    rot:0, flipH:false, flipV:false,
    adj:{ ...defAdj },
    filters:[], filterSeq:1, activeFilterUid:null,
    brand:'全部',
    frame:'polaroid', frameBorder:0, caption:true, captionText:'',
    dateStamp:false, photoDate:Date.now(),
    paperColor:'', dateColor:'',
    stickers:[], selectedId:null, stickerSeq:1,
    stickerCat:'doodle',
    tab:'filter',
    adjMode:'basic',
    grainSeed:1,
    sample:null, comparing:false,
  };

  /* 2026-12-23: 20-step undo / redo for the editor state */
  const HISTORY_LIMIT = 20;
  let history = [], historyPos = -1, historyTimer = 0, applyingHistory = false;
  function snapState(){
    const o = {};
    for(const k in state){ if(k === 'img' || k === 'comparing' || k === 'selectedId') continue; o[k] = state[k]; }
    try{ return JSON.stringify(o); }catch(err){ return ''; }
  }
  function updateHistoryButtons(){
    const u = $('#ed-undo'), r = $('#ed-redo');
    if(u) u.disabled = historyPos <= 0;
    if(r) r.disabled = historyPos < 0 || historyPos >= history.length - 1;
  }
  function pushHistory(){
    if(applyingHistory || !state.img) return;
    const sn = snapState();
    if(history[historyPos] === sn) return;
    history = history.slice(0, historyPos + 1);
    history.push(sn);
    if(history.length > HISTORY_LIMIT + 1) history.shift();
    historyPos = history.length - 1;
    updateHistoryButtons();
  }
  function queueHistory(){
    if(applyingHistory || !state.img) return;
    if(historyTimer) return;
    historyTimer = setTimeout(function(){ historyTimer = 0; pushHistory(); }, 420);
  }
  function flushHistory(){ if(historyTimer){ clearTimeout(historyTimer); historyTimer = 0; } pushHistory(); }
  function resetHistory(){ if(historyTimer){ clearTimeout(historyTimer); historyTimer = 0; } history = []; historyPos = -1; pushHistory(); }
  function moveHistory(delta){
    flushHistory();
    const i = historyPos + delta;
    if(i < 0 || i >= history.length) return;
    historyPos = i;
    applyingHistory = true;
    try{
      const sn = JSON.parse(history[i]);
      Object.assign(state, sn);
      state.comparing = false; state.selectedId = null;
      if(state.img && snapState().length){ renderAll(); schedule(); updateInfo(); }
    }catch(err){ historyPos = i - delta; }
    finally{ applyingHistory = false; updateHistoryButtons(); }
  }
  function undoHistory(){ moveHistory(-1); }
  function redoHistory(){ moveHistory(1); }

  /* 2026-12-23: editor draft autosave in IndexedDB (restore after reload) */
  const DRAFT_DB='filmlab-editor-drafts-v2', DRAFT_STORE='draft', DRAFT_KEY='editor';
  let draftTimer=0, restoringDraft=false, draftSavedAt=0;
  function updateDraftButton(){
    const b=$('#ed-resume-draft'); if(!b) return;
    if(!draftSavedAt){ b.hidden=true; return; }
    b.hidden=false;
    let time='';
    try{ time=new Date(draftSavedAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); }catch(e){}
    b.textContent=t('resumeDraftTime', { time });
  }
  function draftDB(){ return new Promise((resolve,reject)=>{ const r=indexedDB.open(DRAFT_DB,1); r.onupgradeneeded=()=>{ if(!r.result.objectStoreNames.contains(DRAFT_STORE)) r.result.createObjectStore(DRAFT_STORE); }; r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error); }); }
  function readDraft(){ return draftDB().then(db=>new Promise((res,rej)=>{ const req=db.transaction(DRAFT_STORE,'readonly').objectStore(DRAFT_STORE).get(DRAFT_KEY); req.onsuccess=()=>res(req.result||null); req.onerror=()=>rej(req.error); })).catch(()=>null); }
  function putDraft(rec){ return draftDB().then(db=>new Promise((res,rej)=>{ const tx=db.transaction(DRAFT_STORE,'readwrite'); tx.objectStore(DRAFT_STORE).put(rec,DRAFT_KEY); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); })); }
  function clearDraft(){ if(draftTimer){ clearTimeout(draftTimer); draftTimer=0; } draftDB().then(db=>{ const tx=db.transaction(DRAFT_STORE,'readwrite'); tx.objectStore(DRAFT_STORE).delete(DRAFT_KEY); }).catch(()=>{}); draftSavedAt=0; const b=$('#ed-resume-draft'); if(b) b.hidden=true; }
  function draftImage(img){
    const s=document.createElement('canvas'); const max=1600; const sc=Math.min(1, max/Math.max(img.width||1,img.height||1));
    s.width=Math.max(2,Math.round(img.width*sc)); s.height=Math.max(2,Math.round(img.height*sc));
    s.getContext('2d').drawImage(img,0,0,s.width,s.height);
    return s.toDataURL('image/jpeg',.88);
  }
  async function saveDraftNow(){
    if(!state.img || restoringDraft) return;
    try{
      await putDraft({ state: JSON.parse(snapState()), img: draftImage(state.img), savedAt: Date.now() });
      draftSavedAt=Date.now();
      if(state.img) updateDraftButton();
    }catch(err){}
  }
  function queueDraft(){
    if(restoringDraft || !state.img) return;
    if(draftTimer) return;
    draftTimer=setTimeout(function(){ draftTimer=0; saveDraftNow(); }, 900);
  }
  async function resumeDraft(){
    const rec=await readDraft(); if(!rec || !rec.img) return;
    restoringDraft=true;
    try{
      const img=await Util.loadImageUrl(rec.img);
      Object.assign(state, rec.state||{});
      state.img=img; state.comparing=false; state.selectedId=null;
      if(!state.imgName) state.imgName='draft';
      renderAll(); schedule(); resetHistory(); updateInfo(); updateHistoryButtons();
      $('#ed-drop').style.display='none';
      Util.toast(t('toastDraftRestored'));
    }catch(err){ Util.toast(t('toastImageFail')); }
    finally{ restoringDraft=false; }
  }

  const framePreset = () => FRAME_PRESETS.find(x => x.id === state.frame);
  const filterPreset = id => FILTER_PRESETS.find(x => x.id === id);
  const activeFilter = () => state.filters.find(x => x.uid === state.activeFilterUid) || null;
  function toColorHex(c){
    c=String(c||'').trim();
    if(/^#[0-9a-f]{6}$/i.test(c)) return c.slice(0,7);
    if(/^#[0-9a-f]{3}$/i.test(c)) return '#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3];
    return '#000000';
  }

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
    const f0 = framePreset();
    const f = state.paperColor ? Object.assign({}, f0, {paper: state.paperColor}) : f0;
    const rot90 = state.rot % 180 !== 0;
    const pw = rot90 ? img.height : img.width;
    const ph = rot90 ? img.width : img.height;
    return frameGeomFor(pw, ph, f, state.frameBorder);
  }

  /* ==================== 绘制 ==================== */
  function perspectiveActive(){
    const a = state.adj;
    return Math.abs(a.perspV || 0) > 0.01 || Math.abs(a.perspH || 0) > 0.01 || Math.abs(a.tiltAngle || 0) > 0.01;
  }

  function solveUnitToQuad(q){
    const A = [];
    function add(u,v,x,y){
      A.push([u,v,1,0,0,0,-u*x,-v*x,x]);
      A.push([0,0,0,u,v,1,-u*y,-v*y,y]);
    }
    add(0,0,q[0][0],q[0][1]); add(1,0,q[1][0],q[1][1]); add(1,1,q[2][0],q[2][1]); add(0,1,q[3][0],q[3][1]);
    for(let c=0;c<8;c++){
      let piv=c;
      for(let r=c+1;r<8;r++) if(Math.abs(A[r][c])>Math.abs(A[piv][c])) piv=r;
      const tmp=A[c]; A[c]=A[piv]; A[piv]=tmp;
      if(Math.abs(A[c][c])<1e-12) return null;
      const pv=A[c][c];
      for(let j=c;j<9;j++) A[c][j]/=pv;
      for(let r=0;r<8;r++){
        if(r===c) continue;
        const f=A[r][c]; if(!f) continue;
        for(let j=c;j<9;j++) A[r][j]-=f*A[c][j];
      }
    }
    return [A[0][8],A[1][8],A[2][8],A[3][8],A[4][8],A[5][8],A[6][8],A[7][8],1];
  }

  function invert3(m){
    if(!m) return null;
    const a=m[0],b=m[1],c=m[2],d=m[3],e=m[4],f=m[5],g=m[6],h=m[7],i=m[8];
    const A=e*i-f*h, B=f*g-d*i, C=d*h-e*g;
    const det=a*A+b*B+c*C;
    if(Math.abs(det)<1e-12) return null;
    return [A/det,(c*h-b*i)/det,(b*f-c*e)/det, B/det,(a*i-c*g)/det,(c*d-a*f)/det, C/det,(b*g-a*h)/det,(a*e-b*d)/det];
  }

  function perspectiveQuad(w,h,opt){
    const a=opt || state.adj;
    const pv=(a.perspV||0), ph=(a.perspH||0), ang=(a.tiltAngle||0)*Math.PI/180;
    const k=0.004, cs=Math.cos(ang), sn=Math.sin(ang), hw=w/2, hh=h/2;
    let zoom=1/(1-k*Math.max(Math.abs(pv),Math.abs(ph)));
    function make(zz){
      const sT=1-k*pv, sB=1+k*pv, sL=1-k*ph, sR=1+k*ph;
      const raw=[[-hw*sT,-hh*sL],[hw*sT,-hh*sR],[hw*sB,hh*sR],[-hw*sB,hh*sL]];
      return raw.map(function(p){ return [p[0]*zz*cs-p[1]*zz*sn+hw, p[0]*zz*sn+p[1]*zz*cs+hh]; });
    }
    let q=make(zoom);
    for(let n=0;n<80;n++){
      const inv=invert3(solveUnitToQuad(q));
      let ok=!!inv;
      if(ok){
        const ps=[[0,0],[w,0],[w,h],[0,h]];
        for(const p of ps){
          const den=inv[6]*p[0]+inv[7]*p[1]+inv[8];
          const u=(inv[0]*p[0]+inv[1]*p[1]+inv[2])/den;
          const v=(inv[3]*p[0]+inv[4]*p[1]+inv[5])/den;
          if(!(den>0 && u>=-1e-5 && u<=1.00001 && v>=-1e-5 && v<=1.00001)){ ok=false; break; }
        }
      }
      if(ok) return q;
      zoom*=1.02; q=make(zoom);
    }
    return q;
  }

  function drawPhotoAffine(ctx,g){
    const img=state.img;
    const cx=g.L+g.pw/2, cy=g.T+g.ph/2;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(state.rot*Math.PI/180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
    ctx.drawImage(img,-img.width/2,-img.height/2);
    ctx.restore();
  }
  function warpBitmap(src,w,h,quad){
    const inv=invert3(solveUnitToQuad(quad));
    if(!inv) return null;
    const sd=src.getContext('2d').getImageData(0,0,w,h).data;
    const od=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++){
        const X=x+0.5, Y=y+0.5;
        const den=inv[6]*X+inv[7]*Y+inv[8];
        if(den<=0) continue;
        const u=(inv[0]*X+inv[1]*Y+inv[2])/den;
        const v=(inv[3]*X+inv[4]*Y+inv[5])/den;
        if(u<0||u>1||v<0||v>1) continue;
        const sxf=u*w-0.5, syf=v*h-0.5;
        let x0=Math.floor(sxf), y0=Math.floor(syf);
        const fx=sxf-x0, fy=syf-y0;
        let x1=x0+1, y1=y0+1;
        x0=Math.max(0,Math.min(w-1,x0)); x1=Math.max(0,Math.min(w-1,x1));
        y0=Math.max(0,Math.min(h-1,y0)); y1=Math.max(0,Math.min(h-1,y1));
        const i00=(y0*w+x0)*4, i10=(y0*w+x1)*4, i01=(y1*w+x0)*4, i11=(y1*w+x1)*4;
        const j=(y*w+x)*4;
        for(let c=0;c<4;c++){
          const top=sd[i00+c]+(sd[i10+c]-sd[i00+c])*fx;
          const bot=sd[i01+c]+(sd[i11+c]-sd[i01+c])*fx;
          od[j+c]=top+(bot-top)*fy;
        }
      }
    }
    const out=document.createElement('canvas'); out.width=w; out.height=h;
    out.getContext('2d').putImageData(new ImageData(od,w,h),0,0);
    return out;
  }

  function drawPhotoWarp(ctx,g,s){
    const w=Math.max(2,Math.round(g.pw*s)), h=Math.max(2,Math.round(g.ph*s));
    const sc=document.createElement('canvas'); sc.width=w; sc.height=h;
    const sx=sc.getContext('2d', { willReadFrequently:true });
    sx.save(); sx.scale(s,s); sx.translate(-g.L,-g.T);
    if(ctx.filter && ctx.filter!=='none') sx.filter=ctx.filter;
    sx.imageSmoothingQuality='high';
    drawPhotoAffine(sx,g);
    sx.restore();
    const out=warpBitmap(sc,w,h,perspectiveQuad(w,h));
    if(!out){ drawPhotoAffine(ctx,g); return; }
    const prev=ctx.filter; ctx.filter='none';
    ctx.drawImage(out,g.L,g.T,g.pw,g.ph);
    ctx.filter=prev;
  }

  function drawPhoto(ctx,g,s){
    if(!perspectiveActive()){ drawPhotoAffine(ctx,g); return; }
    drawPhotoWarp(ctx,g,s);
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
        ctx.fillStyle = state.dateColor || f.ink;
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
      ctx.fillStyle = state.dateColor || '#F3A24A';
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = Math.max(2, size*0.18);
      ctx.fillText(stampText(), g.L + g.pw - size*0.7, g.T + g.ph - size*0.65);
      ctx.restore();
    }
  }

  function grainRng(seed){
    let a = seed >>> 0;
    return function(){
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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
      const rnd = grainRng(state.grainSeed || 1);
      const sizeFactor = 1 + (state.adj.grainSize || 0)/100*2.6;
      const texture = 1 + (state.adj.grainTexture || 0)/100*1.2;
      const n = Math.round(Util.clamp(g.pw*g.ph/1400, 300, 3600) / Math.max(1, sizeFactor*0.85));
      const darkA = Math.min(0.6, grain*0.18*texture).toFixed(3);
      const lightA = Math.min(0.6, grain*0.15*texture).toFixed(3);
      for(let i=0;i<n;i++){
        ctx.fillStyle = rnd() > 0.5
          ? `rgba(0,0,0,${darkA})`
          : `rgba(255,245,220,${lightA})`;
        const sz = (1 + rnd()*1.6) * sizeFactor;
        ctx.fillRect(g.L + rnd()*g.pw, g.T + rnd()*g.ph, sz, sz);
      }
    }
    ctx.restore();
  }

  function stickerBox(st){
    if(st.kind === 'image'){
      const iw = st.iw || 1, ih = st.ih || 1, k = (st.s || 1) / Math.max(iw, ih);
      return { w: iw*k, h: ih*k };
    }
    const side = st.s * 1.24;
    return { w: side, h: side };
  }

  function paintSticker(ctx, st, paper){
    if(st.kind === 'image'){
      const im = getOwnerSticker(st.file);
      if(im && im.complete && im.naturalWidth){
        const bx = stickerBox(st);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(im, -bx.w/2, -bx.h/2, bx.w, bx.h);
      }
      return;
    }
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
  }

  function stickerWarped(st){
    return Math.abs(st.warpV || 0) > 0.01 || Math.abs(st.warpH || 0) > 0.01 || Math.abs(st.warpAngle || 0) > 0.01;
  }

  function stickerWarpQuad(side, st){
    const k=0.004, pv=st.warpV||0, ph=st.warpH||0, ang=(st.warpAngle||0)*Math.PI/180;
    const cs=Math.cos(ang), sn=Math.sin(ang), hw=side/2;
    const sT=1-k*pv, sB=1+k*pv, sL=1-k*ph, sR=1+k*ph;
    const raw=[[-hw*sT,-hw*sL],[hw*sT,-hw*sR],[hw*sB,hw*sR],[-hw*sB,hw*sL]];
    return raw.map(p => [p[0]*cs-p[1]*sn+hw, p[0]*sn+p[1]*cs+hw]);
  }

  function stickerTextWidth(st){
    if(st.kind !== 'text') return 0;
    const c=document.createElement('canvas').getContext('2d');
    c.font = `700 ${st.s}px "Special Elite","ZCOOL XiaoWei","Noto Sans SC",serif`;
    return c.measureText(st.text).width;
  }

  function drawStickerWarped(ctx, st, paper, opacity){
    const s = Math.max(1, st.s || 150);
    const tw = stickerTextWidth(st);
    const side = Math.max(64, Math.ceil(Math.max(s*2.2, tw*1.6, 64)));
    const c=document.createElement('canvas'); c.width=side; c.height=side;
    const x=c.getContext('2d');
    x.save(); x.translate(side/2, side/2); paintSticker(x, st, paper); x.restore();
    const out=warpBitmap(c,side,side,stickerWarpQuad(side,st));
    if(!out) return;
    ctx.save(); ctx.translate(st.x, st.y); ctx.rotate((st.rot||0)*Math.PI/180);
    ctx.globalAlpha *= opacity; ctx.imageSmoothingQuality='high';
    ctx.drawImage(out, -side/2, -side/2, side, side);
    ctx.restore();
  }

  function drawStickers(ctx, g, showSelection = true, s = 1){
    const paper = g.f.paper;
    for(const st of state.stickers){
      const opacity = (st.opacity == null ? 100 : st.opacity) / 100;
      if(stickerWarped(st)){
        drawStickerWarped(ctx, st, paper, opacity);
      } else {
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.globalAlpha *= opacity;
        ctx.rotate((st.rot||0)*Math.PI/180);
        paintSticker(ctx, st, paper);
        ctx.restore();
      }
    }
    const sel = state.stickers.find(s => s.id === state.selectedId);
    if(sel && showSelection){
      ctx.save();
      ctx.strokeStyle = '#C14B3C';
      ctx.globalAlpha = 0.95;
      ctx.setLineDash([10,7]);
      ctx.lineWidth = 3;
      const ui = 1 / Math.max(0.001, s);
      ctx.translate(sel.x, sel.y); ctx.rotate((sel.rot||0)*Math.PI/180);
      const sbx = stickerBox(sel);
      ctx.setLineDash([10*ui, 7*ui]);
      ctx.lineWidth = 3*ui;
      Util.rr(ctx, -sbx.w/2, -sbx.h/2, sbx.w, sbx.h, 10*ui);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 2*ui;
      ctx.fillStyle = '#fffaf1';
      const hs = 6*ui;
      [[-sbx.w/2,-sbx.h/2],[sbx.w/2,-sbx.h/2],[sbx.w/2,sbx.h/2],[-sbx.w/2,sbx.h/2]].forEach(cp => {
        Util.rr(ctx, cp[0]-hs, cp[1]-hs, hs*2, hs*2, 3*ui);
        ctx.fill(); ctx.stroke();
      });
      const hgap = 32*ui;
      const hy = -sbx.h/2 - hgap;
      ctx.beginPath(); ctx.moveTo(0, -sbx.h/2); ctx.lineTo(0, hy); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, hy, 7.5*ui, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, hy, 4*ui, -Math.PI*0.8, Math.PI*0.55); ctx.stroke();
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
      drawPhoto(ctx, g, s);
    } else {
      const p = aggregateParams();
      const fs = cssFromParams(p, s);
      if(fs) ctx.filter = fs;
      drawPhoto(ctx, g, s);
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
    if(!compare) drawStickers(ctx, g, showSelection, s);

    /* 颗粒与暗角 */
    if(!compare) drawFinish(ctx, g);

    ctx.restore();
  }

  /* ==================== 预览与导出 ==================== */
  let rafPending = 0;
  function schedule(){
    queueHistory();
    queueDraft();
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

  async function saveToLibrary(){
    if(!state.img) return;
    const g = frameGeom();
    if(g.W > 8000 || g.H > 8000){ Util.toast(t('toastImageTooLarge')); return; }
    const cv = document.createElement('canvas'); cv.width = g.W; cv.height = g.H;
    drawComposite(cv.getContext('2d'), 1, false, false);
    const ex = window.FILMLAB_EXPORT || { mime:'image/png', ext:'png', quality:0.92 };
    await Library.saveCanvas(cv, 'filmlab_saved_' + Util.todayFileName() + '.' + ex.ext, ex.mime, ex.quality);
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
    state.activeFilterUid = null;
    state.frame = 'polaroid'; state.frameBorder = 0;
    state.caption = true; state.captionText = '';
    state.dateStamp = false;
    state.paperColor = ''; state.dateColor = '';
    state.photoDate = file.lastModified || Date.now();
    state.grainSeed = ((file.lastModified || 1) >>> 0) || 987654321;
    state.comparing = false;
    state.sample = makeSample();
    renderAll();
    schedule();
    resetHistory();
    Util.toast(t('toastImageLoaded'));
  }

  async function loadSampleFile(){
    try{ const r=await fetch('assets/sample-photo.jpg'); const b=await r.blob(); await loadFile(new File([b], 'filmlab-sample.jpg', { type:b.type || 'image/jpeg', lastModified:Date.now() })); }
    catch(err){ Util.toast(t('toastImageFail')); }
  }

  /* ==================== 面板渲染 ==================== */
  function renderAll(){
    syncImageButtons();
    renderFilterPanel();
    renderAdjustPanel();
    renderFramePanel();
    renderStickerPanel();
    updateInfo();
  }

  function sizeFilterGrid(){
    const grid = $('#ed-filter-grid');
    const cards = grid.querySelectorAll('.ed-fcard');
    if(cards.length > 9){
      grid.classList.add('is-scroll');
      /* Not affected by scroll position: 3 rows of cards + the grid's row gap. getBoundingClientRect made this shrink after the list was scrolled. */
      const rowGap = parseFloat(getComputedStyle(grid).rowGap) || 0;
      grid.style.maxHeight = Math.ceil(cards[0].offsetHeight * 3 + rowGap * 2) + 'px';
    } else {
      grid.classList.remove('is-scroll');
      grid.style.maxHeight = '';
    }
  }

  function renderFilterPanel(){
    const brands = ['全部', ...new Set(FILTER_PRESETS.map(f => f.brand))];
    $('#ed-brands').innerHTML = brands.map(b =>
      `<button type="button" class="cat ${state.brand===b?'sel':''}" data-action="ed-brand" data-id="${b}">${I18N.brandName(b)}</button>`).join('');
    const list = state.brand === '全部' ? FILTER_PRESETS : FILTER_PRESETS.filter(f => f.brand === state.brand);
    const sample = state.sample || placeholder();
    const filterGrid = $('#ed-filter-grid');
    const filterScroll = filterGrid.scrollTop;
    filterGrid.innerHTML = list.map(f => {
      const css = presetCss(f.css);
      const af = activeFilter();
      const on = !!af && af.id === f.id;
      const name = I18N.filterName(f.id, f.name);
      return `<button type="button" class="ed-fcard ${on?'on':''}" data-action="ed-filter" data-id="${f.id}" aria-pressed="${on}">
        <div class="ed-fthumb"><img src="${sample}" style="filter:${css}" alt=""></div>
        <div class="ed-fname">${name}</div>
        <div class="ed-fdesc">${I18N.brandName(f.brand)} · ${I18N.filterDesc(f.id, f.desc)}</div>
      </button>`;
    }).join('');
    sizeFilterGrid();
    filterGrid.scrollTop = filterScroll;
    renderStack();
  }

  function renderStack(){
    const box = $('#ed-stack');
    const af = activeFilter();
    const addBtn = '<button type="button" class="btn btn-sm ed-stack-add" data-action="ed-add-filter-layer">' + t('stackAddLayer') + '</button>';
    const head = '<div class="ed-stack-head"><span class="ed-stack-title">' + t('stackTitle') + '</span>' + addBtn + '</div>';
    if(!state.filters.length){
      box.innerHTML = head + '<div class="ed-stack-empty">' + t('editorStackEmpty') + '</div>';
      return;
    }
    box.innerHTML = head + state.filters.map((fl, i) => {
      const f = fl.id ? filterPreset(fl.id) : null;
      const name = f ? I18N.filterName(f.id, f.name) : t('chooseFilter');
      const on = !!af && af.uid === fl.uid;
      return `<div class="ed-stack-item${on ? ' is-active' : ''}" data-action="ed-stack-select" data-uid="${fl.uid}" title="${t('clickLayerTitle')}">
        <span class="ed-stack-index">${String(i + 1).padStart(2, '0')}</span>
        <span class="ed-stack-name">${name}</span>
        <input type="range" min="0" max="100" step="1" value="${Math.round(fl.k*100)}" data-uid="${fl.uid}" ${f ? '' : 'disabled'}>
        <button type="button" class="ed-stack-del" data-action="ed-del-filter" data-uid="${fl.uid}" title="${t('delete')}" aria-label="${t('removeFilter', { name })}">✕</button>
      </div>`;
    }).join('');
  }

  function renderAdjustPanel(){
    const level = state.adjMode === 'advanced' ? 'advanced' : 'basic';
    const modeBar = '<div class="adj-mode-bar" role="group" aria-label="' + t('adjustLevelAria') + '">' +
      '<button type="button" class="adj-mode-btn' + (level === 'basic' ? ' sel' : '') + '" data-action="ed-adj-mode" data-mode="basic" aria-pressed="' + (level === 'basic') + '">' + t('adjBasic') + '</button>' +
      '<button type="button" class="adj-mode-btn' + (level === 'advanced' ? ' sel' : '') + '" data-action="ed-adj-mode" data-mode="advanced" aria-pressed="' + (level === 'advanced') + '">' + t('adjAdvanced') + '</button>' +
    '</div>';
    function row(key){
      const d = ADJ_BY_KEY[key];
      const v = state.adj[key];
      const label = key === 'grain' ? t('grainAmount') : I18N.adjustName(d.key, d.name);
      return `<div class="adj-row">
          <label>${label}</label>
          <input type="range" min="${d.min}" max="${d.max}" step="1" value="${v}" data-ed-adj="${d.key}">
          <span class="adj-val">${v}${d.suffix || ''}</span>
        </div>`;
    }
    let body = '';
    if(level === 'basic'){
      const keys = ['brightness','contrast','highlights','shadows','saturation','temperature'];
      body = `<details class="adjust-group" open><summary>${t('basicAdjust')}</summary><div class="adjust-group-body">${keys.map(row).join('')}</div></details>` +
        `<div class="adj-mode-hint">${t('basicHint')}</div>`;
    } else {
      const groups = [
        { name:t('groupLight'), keys:['highlights','shadows','flash'] },
        { name:t('groupColor'), keys:['tint','fade'] },
        { name:t('groupDetail'), keys:['clarity','sharpen','blur','vignette'] },
        { name:t('groupGrain'), keys:['grain','grainSize','grainTexture'] },
        { name:t('group3D'), keys:['perspV','perspH','tiltAngle'] },
      ];
      body = groups.map(g => `<details class="adjust-group" open><summary>${g.name}</summary><div class="adjust-group-body">${g.keys.map(row).join('')}</div></details>`).join('') +
        `<div class="adj-mode-hint">${t('advancedHint')}</div>`;
    }
    $('#ed-adj-rows').innerHTML = modeBar + body;
  }

  function drawFrameThumb(cv, fid){
    let f = FRAME_PRESETS.find(x => x.id === fid);
    if(state.paperColor && state.frame === fid) f = Object.assign({}, f, {paper: state.paperColor});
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
    $('#ed-paper-color').value = toColorHex(state.paperColor || f.paper);
    $('#ed-date-color').value = toColorHex(state.dateColor || (state.dateStamp ? '#F3A24A' : f.ink));
    $('#ed-date-color').disabled = !((f.deco === 'caption' && state.caption) || state.dateStamp);
  }

  function renderStickerPanel(){
    const cats = [
      {id:'doodle', name:t('addDoodle')}, {id:'emoji', name:t('emoji')}, {id:'text', name:t('text')},
      {id:'owner', name:t('addOwnerStickers')},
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
    } else if(state.stickerCat === 'owner'){
      html = OWN_STICKERS.map((item,i) => {
        getOwnerSticker(item.file);
        return '<button class="sticker-btn ownersticker" data-action="ed-add-owner-sticker" data-index="' + i + '" title="' + t('addOwnerStickerTitle', { file:item.file }) + '">' +
          '<img src="stickers/' + encodeURIComponent(item.file) + '" alt="' + item.file + '" draggable="false">' +
          '<span>' + item.file + '</span>' +
        '</button>';
      }).join('');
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
      bar.style.display = 'block';
      const rot = sel.rot || 0;
      const opacity = sel.opacity == null ? 100 : sel.opacity;
      const wv = sel.warpV || 0, wh = sel.warpH || 0, wa = sel.warpAngle || 0;
      $('#ed-sticker-size').value = sel.s; $('#ed-sticker-size-val').textContent = sel.s;
      $('#ed-sticker-rot').value = rot; $('#ed-sticker-rot-val').textContent = rot + '°';
      $('#ed-sticker-opacity').value = opacity; $('#ed-sticker-opacity-val').textContent = opacity + '%';
      $('#ed-sticker-warp-v').value = wv; $('#ed-sticker-warp-v-val').textContent = wv;
      $('#ed-sticker-warp-h').value = wh; $('#ed-sticker-warp-h-val').textContent = wh;
      $('#ed-sticker-warp-a').value = wa; $('#ed-sticker-warp-a-val').textContent = wa + '°';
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

  function syncImageButtons(){
    const has = !!state.img;
    const open = $('#ed-open-btn');
    if(open){
      const span = open.querySelector('span');
      if(span) span.textContent = has ? t('replaceImage') : t('selectImage');
      open.setAttribute('aria-label', has ? t('replaceImage') : t('selectImage'));
      open.title = has ? t('replaceImageTitle') : t('chooseImageTitle');
    }
    const rm = $('#ed-remove-image');
    if(rm) rm.disabled = !has;
  }

  function removeImage(){
    if(!state.img) return;
    state.img = null; state.imgName = '';
    state.rot = 0; state.flipH = false; state.flipV = false;
    state.adj = { ...defAdj };
    state.filters = []; state.filterSeq = 1; state.activeFilterUid = null; state.brand = '全部';
    state.stickers = []; state.selectedId = null; state.stickerSeq = 1;
    state.frame = 'polaroid'; state.frameBorder = 0; state.caption = true; state.captionText = '';
    state.dateStamp = false; state.paperColor = ''; state.dateColor = '';
    state.photoDate = Date.now(); state.grainSeed = 1; state.comparing = false; state.sample = null;
    const cv = $('#ed-canvas');
    cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    cv.style.display = 'none';
    $('#ed-drop').style.display = 'flex';
    renderAll();
    resetHistory();
    clearDraft();
    Util.toast(t('toastImageRemoved'));
  }

  /* ==================== 贴纸拖拽 ==================== */
  function stickerHandleAt(st, px, py, sc){
    const b = stickerBox(st);
    const hw = b.w/2, hh = b.h/2;
    const a = (st.rot||0)*Math.PI/180, c = Math.cos(a), sn = Math.sin(a);
    const tol = 15 / Math.max(0.01, sc || 1);
    const hit = (lx, ly) => Math.hypot(px - (st.x + lx*c - ly*sn), py - (st.y + lx*sn + ly*c)) <= tol;
    if(hit(0, -hh - 32/(sc || 1))) return 'rotate';
    for(const p of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]]) if(hit(p[0], p[1])) return 'resize';
    return null;
  }
  function stickerHit(x, y){
    for(let i = state.stickers.length-1; i>=0; i--){
      const s = state.stickers[i];
      const sbx = stickerBox(s);
      const ang = -(s.rot||0)*Math.PI/180;
      const dx = x-s.x, dy = y-s.y;
      const rx = dx*Math.cos(ang) - dy*Math.sin(ang);
      const ry = dx*Math.sin(ang) + dy*Math.cos(ang);
      if(Math.abs(rx) <= sbx.w/2 && Math.abs(ry) <= sbx.h/2) return s;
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
    let dragging = null, dragMode = null, raf = 0;
    let startAng = 0, startRot = 0, startDist = 1, startS = 0;
    const pointerScale = () => {
      const r = cv.getBoundingClientRect();
      const g = frameGeom();
      return (r.width && g.W) ? (r.width / g.W) : 1;
    };

    cv.addEventListener('pointerdown', e => {
      if(!state.img) return;
      const p = canvasPos(e);
      const sel = state.stickers.find(s => s.id === state.selectedId);
      const handle = sel ? stickerHandleAt(sel, p.x, p.y, pointerScale()) : null;
      if(handle){
        dragging = sel; dragMode = handle;
        const dx = p.x - sel.x, dy = p.y - sel.y;
        startAng = Math.atan2(dy, dx) * 180 / Math.PI;
        startRot = sel.rot || 0;
        startDist = Math.max(1, Math.hypot(dx, dy));
        startS = sel.s;
        cv.setPointerCapture(e.pointerId);
        cv.style.cursor = handle === 'rotate' ? 'grabbing' : 'nwse-resize';
        e.preventDefault();
        updateSelbar(); schedule();
        return;
      }
      const hit = stickerHit(p.x, p.y);
      state.selectedId = hit ? hit.id : null;
      if(hit){
        dragging = hit; dragMode = 'move';
        cv.setPointerCapture(e.pointerId);
        cv.style.cursor = 'grabbing';
      } else {
        dragMode = null;
        cv.style.cursor = 'default';
      }
      updateSelbar(); schedule();
    });

    cv.addEventListener('pointermove', e => {
      if(!dragging){
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){
          const p = canvasPos(e);
          const h = stickerHandleAt(sel, p.x, p.y, pointerScale());
          cv.style.cursor = h === 'rotate' ? 'grab' : h === 'resize' ? 'nwse-resize' : (stickerHit(p.x,p.y) ? 'grab' : 'default');
        }
        return;
      }
      if(raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if(!dragging) return;
        const g = frameGeom();
        const p = canvasPos(e);
        if(dragMode === 'move'){
          dragging.x = Util.clamp(p.x, g.L + 16, g.L + g.pw - 16);
          dragging.y = Util.clamp(p.y, g.T + 16, g.T + g.ph - 16);
        } else if(dragMode === 'rotate'){
          let deg = Math.atan2(p.y - dragging.y, p.x - dragging.x) * 180 / Math.PI;
          let rot = startRot + (deg - startAng);
          if(e.shiftKey) rot = Math.round(rot / 15) * 15;
          rot = ((rot + 180) % 360 + 360) % 360 - 180;
          dragging.rot = Math.round(rot * 10) / 10;
          updateSelbar();
        } else if(dragMode === 'resize'){
          const d = Math.max(1, Math.hypot(p.x - dragging.x, p.y - dragging.y));
          dragging.s = Util.clamp(Math.round(startS * d / startDist), 40, 500);
          updateSelbar();
        }
        schedule();
      });
    });

    const endDrag = () => { dragging = null; dragMode = null; cv.style.cursor = 'default'; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
  }

  /* ==================== 动作 ==================== */
  function onAction(a, target){
    switch(a){
      case 'ed-undo':
        undoHistory();
        break;
      case 'ed-redo':
        redoHistory();
        break;

      case 'ed-open':
        $('#ed-file').click();
        break;

      case 'ed-sample':
        loadSampleFile();
        break;

      case 'ed-resume-draft':
        resumeDraft();
        break;

      case 'ed-remove-image':
        removeImage();
        break;

      case 'ed-reset-frame-color':
        state.paperColor = ''; state.dateColor = '';
        renderFramePanel(); schedule();
        break;

      case 'ed-download':
        exportPNG();
        break;
      case 'ed-save-library':
        saveToLibrary();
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

      case 'ed-adj-mode': {
        const m = target.dataset.mode;
        if(m === 'basic' || m === 'advanced'){ state.adjMode = m; renderAdjustPanel(); }
        break;
      }

      case 'ed-brand':
        state.brand = target.dataset.id;
        renderFilterPanel();
        $('#ed-filter-grid').scrollTop = 0;
        break;

      case 'ed-filter': {
        const id = target.dataset.id;
        let af = activeFilter();
        if(!af){
          af = { uid:state.filterSeq++, id, k:1 };
          state.filters.push(af);
          state.activeFilterUid = af.uid;
        } else {
          af.id = id;
        }
        renderFilterPanel();
        schedule();
        break;
      }

      case 'ed-add-filter-layer': {
        const fl = { uid:state.filterSeq++, id:null, k:1 };
        state.filters.push(fl);
        state.activeFilterUid = fl.uid;
        renderFilterPanel();
        break;
      }

      case 'ed-stack-select': {
        const uid = +target.dataset.uid;
        if(state.filters.some(x => x.uid === uid)){
          state.activeFilterUid = uid;
          renderFilterPanel();
        }
        break;
      }

      case 'ed-del-filter': {
        const uid = +target.dataset.uid;
        const idx = state.filters.findIndex(x => x.uid === uid);
        state.filters = state.filters.filter(x => x.uid !== uid);
        if(state.activeFilterUid === uid){
          const next = state.filters[Math.max(0, Math.min(idx, state.filters.length - 1))];
          state.activeFilterUid = next ? next.uid : null;
        }
        renderFilterPanel();
        schedule();
        break;
      }

      case 'ed-frame':
        state.frame = target.dataset.id;
        state.paperColor = ''; state.dateColor = '';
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
        Object.assign(state.stickers[state.stickers.length-1], { rot:0, opacity:100, warpV:0, warpH:0, warpAngle:0 });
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
        Object.assign(state.stickers[state.stickers.length-1], { rot:0, opacity:100, warpV:0, warpH:0, warpAngle:0 });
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
        Object.assign(state.stickers[state.stickers.length-1], { rot:0, opacity:100, warpV:0, warpH:0, warpAngle:0 });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); schedule();
        break;
      }

      case 'ed-add-owner-sticker': {
        if(!state.img) return;
        const ownerItem = OWN_STICKERS[+target.dataset.index];
        if(!ownerItem) return;
        getOwnerSticker(ownerItem.file);
        const og = frameGeom();
        state.stickers.push({ id:state.stickerSeq++, kind:'image', file:ownerItem.file, iw:ownerItem.w, ih:ownerItem.h,
          x: og.L + og.pw/2 + Util.rand(-70,70), y: og.T + og.ph/2 + Util.rand(-90,90), s:220 });
        Object.assign(state.stickers[state.stickers.length-1], { rot:0, opacity:100, warpV:0, warpH:0, warpAngle:0 });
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
      if(row) row.querySelector('.adj-val').textContent = t.value + ((ADJ_BY_KEY[t.dataset.edAdj] || {}).suffix || '');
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
        if(sel){ sel.s = +t.value; $('#ed-sticker-size-val').textContent = t.value; schedule(); }
        break;
      }
      case 'ed-sticker-rot': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.rot = +t.value; $('#ed-sticker-rot-val').textContent = t.value + '°'; schedule(); }
        break;
      }
      case 'ed-sticker-opacity': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.opacity = +t.value; $('#ed-sticker-opacity-val').textContent = t.value + '%'; schedule(); }
        break;
      }
      case 'ed-sticker-warp-v': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.warpV = +t.value; $('#ed-sticker-warp-v-val').textContent = t.value; schedule(); }
        break;
      }
      case 'ed-sticker-warp-h': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.warpH = +t.value; $('#ed-sticker-warp-h-val').textContent = t.value; schedule(); }
        break;
      }
      case 'ed-sticker-warp-a': {
        const sel = state.stickers.find(s => s.id === state.selectedId);
        if(sel){ sel.warpAngle = +t.value; $('#ed-sticker-warp-a-val').textContent = t.value + '°'; schedule(); }
        break;
      }
      case 'ed-caption-text':
        state.captionText = t.value;
        schedule();
        break;
      case 'ed-paper-color':
        state.paperColor = t.value;
        schedule();
        break;
      case 'ed-date-color':
        state.dateColor = t.value;
        schedule();
        break;
    }
  }

  function onChange(e){
    const t = e.target;
    if(t.id === 'ed-caption'){
      state.caption = t.checked;
      renderFramePanel(); schedule();
    } else if(t.id === 'ed-datestamp'){
      state.dateStamp = t.checked;
      renderFramePanel(); schedule();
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
    syncImageButtons();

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
      updateDraftButton();
      if(state.img) schedule();
    });

    /* draft restore button + page-leave warning */
    readDraft().then(function(rec){ if(rec && rec.img){ draftSavedAt=rec.savedAt||Date.now(); updateDraftButton(); } });
    window.addEventListener('beforeunload', function(e){ if(state.img){ e.preventDefault(); e.returnValue=''; } });
  }
  // initialize history state and keyboard undo/redo
  updateHistoryButtons();
  document.addEventListener('keydown', function(e){
    if(!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const tg = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if(tg === 'input' || tg === 'textarea' || (e.target && e.target.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if(k === 'z'){ e.preventDefault(); if(e.shiftKey) redoHistory(); else undoHistory(); }
    else if(k === 'y'){ e.preventDefault(); redoHistory(); }
    else if(k === 's'){
      const ve = $('#view-editor');
      if(ve && ve.classList.contains('active') && ve.dataset.edtheme !== 'instagram'){ e.preventDefault(); exportPNG(); }
    }
  });
  document.addEventListener('keydown', function(e){
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(!state.selectedId || !state.img) return;
    const tg = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if(tg === 'input' || tg === 'textarea' || tg === 'select' || (e.target && e.target.isContentEditable)) return;
    const ve = $('#view-editor'); if(!ve || !ve.classList.contains('active') || ve.dataset.edtheme === 'instagram') return;
    const step = e.shiftKey ? 10 : 1;
    let dx=0, dy=0;
    if(e.key === 'ArrowLeft') dx = -step; else if(e.key === 'ArrowRight') dx = step;
    else if(e.key === 'ArrowUp') dy = -step; else if(e.key === 'ArrowDown') dy = step;
    else return;
    const sel = state.stickers.find(s => s.id === state.selectedId); if(!sel) return;
    e.preventDefault(); sel.x += dx; sel.y += dy; schedule();
  });
  resetHistory();

  return { init, enter, onLeave, onAction, onInput, onChange, loadFile, resizeFilterGrid: sizeFilterGrid, getState: () => state, getFrameGeom: frameGeom };
})();
