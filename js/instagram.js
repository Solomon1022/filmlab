/* FILMLAB · Theme 02 / Instagram — standalone module. Render helpers lifted from the provided _ig_sim design. */
(function(){
  'use strict';
  const t = (key, vars) => I18N.t(key, vars);
  /* ================= 字体 & 图标 ================= */
  const FF = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Noto Sans SC", "Microsoft YaHei", Arial, sans-serif';
  const font = (w, s) => `${w} ${s}px ${FF}`;

  const ICONS = {
    heart: ['M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'],
    comment: ['M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z'],
    send: ['M22 2 11 13', 'M22 2 15 22l-4-9-9-4 20-7z'],
    bookmark: ['M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'],
    music: ['M9 18V5l12-2v13', 'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', 'M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
    camera: ['M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z', 'M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    x: ['M18 6 6 18', 'm6 6 12 12'],
    plus: ['M12 5v14', 'M5 12h14']
  };

  function drawIcon(ctx, name, x, y, size, opt){
    opt = opt || {};
    const stroke = opt.stroke || '#262626';
    const fill = opt.fill || null;
    const lw = opt.lw || 1.9;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    for (const d of ICONS[name]) {
      const p = new Path2D(d);
      if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
      if (stroke) {
        ctx.strokeStyle = stroke; ctx.lineWidth = lw;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.stroke(p);
      }
    }
    ctx.restore();
  }

  /* ================= 基础绘制工具 ================= */
  function rr(ctx, x, y, w, h, r){
    r = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  function drawCover(ctx, img, x, y, w, h, fx, fy){
    fx = fx == null ? 0.5 : fx; fy = fy == null ? 0.5 : fy;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.max(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) * fx, y + (h - dh) * fy, dw, dh);
  }

  const fmt = n => (Number(n) || 0).toLocaleString('en-US');
  const fmtShort = n => {
    n = Number(n) || 0;
    if (n >= 1000000) return (n/1000000).toFixed(1).replace(/\.0$/,'') + 'M';
    if (n >= 1000) return (n/1000).toFixed(1).replace(/\.0$/,'') + 'K';
    return String(n);
  };

  let _mc;
  function mctx(){ if (!_mc) _mc = document.createElement('canvas').getContext('2d'); return _mc; }

  function captionLines(user, caption, maxW){
    const c = mctx();
    let lines = 1, x = 0;
    c.font = font(700, 34);
    x = c.measureText(user + ' ').width;
    c.font = font(400, 34);
    for (const ch of caption) {
      const cw = c.measureText(ch).width;
      if (x + cw > maxW) { lines++; x = 0; }
      x += cw;
    }
    return lines;
  }

  /* ================= 01 / 02 · FEED POST ================= */
  const POST = { W: 1080, padX: 48, headerH: 128 };
  const POST_WRAP = 48;

  function postGeometry(st, ratio){
    const W = POST.W, padX = POST.padX;
    const photoH = Math.round(W * ratio);
    const dotsH = st.carousel ? 56 : 0;
    const y0 = POST.headerH + photoH + dotsH;
    const lines = captionLines(st.user, st.caption, W - padX * 2);
    const likesTop = y0 + 118;
    const captionTop = likesTop + 50;
    const commentsTop = captionTop + lines * 48 + 12;
    const dateTop = commentsTop + 38 + 16;
    const H = dateTop + 26 + 44;
    return { W, H, photoH, dotsH, y0, likesTop, captionTop, commentsTop, dateTop, lines };
  }

  function renderPost(cv, img, avatar, ratio, st, focusY){
    const g = postGeometry(st, ratio);
    const { W, H, photoH, dotsH, y0, likesTop, captionTop, commentsTop, dateTop } = g;
    const padX = POST.padX;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const dark = st.theme === 'dark';
    const C = dark ? {
      bg:'#000000', text:'#F5F5F5', sub:'#A8A8A8', line:'#262626'
    } : {
      bg:'#FFFFFF', text:'#262626', sub:'#8E8E8E', line:'#DBDBDB'
    };
    const heartC = '#FF3040';

    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

    /* ---- header ---- */
    const avSize = 84, avX = padX, avY = (POST.headerH - avSize) / 2;
    ctx.save();
    ctx.beginPath(); ctx.arc(avX + avSize/2, avY + avSize/2, avSize/2, 0, Math.PI*2); ctx.clip();
    drawCover(ctx, avatar, avX, avY, avSize, avSize);
    ctx.restore();
    ctx.beginPath(); ctx.arc(avX + avSize/2, avY + avSize/2, avSize/2, 0, Math.PI*2);
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = C.text; ctx.font = font(600, 34); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(st.user, avX + avSize + 24, POST.headerH/2 + 1);

    for (const o of [-23, 0, 23]) {
      ctx.beginPath(); ctx.arc(W - 68 + o, POST.headerH/2, 6, 0, Math.PI*2); ctx.fill();
    }

    /* ---- photo ---- */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, POST.headerH, W, photoH); ctx.clip();
    drawCover(ctx, img, 0, POST.headerH, W, photoH, 0.5, focusY == null ? 0.5 : focusY);
    ctx.restore();

    /* ---- carousel dots ---- */
    if (dotsH) {
      const cx = W/2, cy = POST.headerH + photoH + 28;
      const offs = [-24, 0, 24];
      offs.forEach((o, i) => {
        ctx.beginPath(); ctx.arc(cx + o, cy, 5.5, 0, Math.PI*2);
        if (i === 0) { ctx.fillStyle = C.text; ctx.fill(); }
        else { ctx.globalAlpha = 0.38; ctx.fillStyle = C.sub; ctx.fill(); ctx.globalAlpha = 1; }
      });
    }

    /* ---- action row ---- */
    const rowCy = y0 + 54;
    drawIcon(ctx, 'heart', padX, rowCy - 29, 58,
      st.liked ? { stroke: heartC, fill: heartC, lw: 1.7 } : { stroke: C.text, lw: 1.9 });
    drawIcon(ctx, 'comment', padX + 80, rowCy - 29, 58, { stroke: C.text, lw: 1.9 });
    drawIcon(ctx, 'send', padX + 160, rowCy - 29, 58, { stroke: C.text, lw: 1.9 });
    drawIcon(ctx, 'bookmark', W - padX - 54, rowCy - 27, 54, { stroke: C.text, lw: 1.9 });

    /* ---- likes ---- */
    ctx.fillStyle = C.text; ctx.font = font(700, 34); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(fmt(st.likes) + ' likes', padX, likesTop);

    /* ---- caption ---- */
    ctx.font = font(700, 34); ctx.textBaseline = 'top';
    ctx.fillText(st.user, padX, captionTop);
    const uw = ctx.measureText(st.user + ' ').width;
    ctx.font = font(400, 34);
    let x = padX + uw, y = captionTop;
    const maxX = W - padX;
    for (const ch of st.caption) {
      const cw = ctx.measureText(ch).width;
      if (x + cw > maxX) { y += 48; x = padX; }
      ctx.fillText(ch, x, y);
      x += cw;
    }

    /* ---- comments & date ---- */
    ctx.fillStyle = C.sub; ctx.font = font(400, 32); ctx.textBaseline = 'top';
    ctx.fillText('View all ' + fmt(st.comments) + ' comments', padX, commentsTop);

    ctx.font = font(400, 24);
    try { ctx.letterSpacing = '1.5px'; } catch(e){}
    ctx.fillText(String(st.date || '').toUpperCase(), padX, dateTop);
    try { ctx.letterSpacing = '0px'; } catch(e){}

    return { W, H };
  }

  /* ================= 03 · STORY ================= */
  function renderStory(cv, img, avatar, st){
    const W = 1080, H = 1920;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    drawCover(ctx, img, 0, 0, W, H);

    let g1 = ctx.createLinearGradient(0, 0, 0, 380);
    g1.addColorStop(0, 'rgba(0,0,0,.62)'); g1.addColorStop(.62, 'rgba(0,0,0,.22)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, 380);

    let g2 = ctx.createLinearGradient(0, 1380, 0, H);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(.55, 'rgba(0,0,0,.34)'); g2.addColorStop(1, 'rgba(0,0,0,.72)');
    ctx.fillStyle = g2; ctx.fillRect(0, 1380, W, H - 1380);

    /* progress bars */
    const barY = 34, barH = 5, gap = 8, bx = 24, bw = W - bx*2;
    const segW = (bw - gap*2) / 3;
    const prog = [1, .42, 0];
    for (let i = 0; i < 3; i++) {
      const sx = bx + i * (segW + gap);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      rr(ctx, sx, barY, segW, barH, barH/2); ctx.fill();
      if (prog[i] > 0) {
        ctx.fillStyle = '#fff';
        rr(ctx, sx, barY, segW * prog[i], barH, barH/2); ctx.fill();
      }
    }

    /* header */
    const hy = 120, av = 88, avX = 24, avY = hy - av/2;
    ctx.save();
    ctx.beginPath(); ctx.arc(avX + av/2, hy, av/2, 0, Math.PI*2); ctx.clip();
    drawCover(ctx, avatar, avX, avY, av, av);
    ctx.restore();
    ctx.beginPath(); ctx.arc(avX + av/2, hy, av/2, 0, Math.PI*2);
    ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = '#fff'; ctx.font = font(600, 36); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(st.user, avX + av + 20, hy - 10);
    ctx.font = font(400, 30); ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.fillText('2h', avX + av + 20, hy + 26);

    for (const o of [-22, 0, 22]) {
      ctx.beginPath(); ctx.arc(W - 124 + o, hy, 5.5, 0, Math.PI*2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    drawIcon(ctx, 'x', W - 84, hy - 28, 56, { stroke: '#fff', lw: 2.1 });

    /* music sticker */
    const stX = 40, stY = 1546, stH = 78;
    ctx.font = font(600, 30);
    const mTxt = st.music || 'Original audio';
    const mW = ctx.measureText(mTxt).width;
    const pillW = 26 + 34 + 14 + mW + 30;
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    rr(ctx, stX, stY, pillW, stH, 20); ctx.fill();
    drawIcon(ctx, 'music', stX + 26, stY + (stH - 34)/2, 34, { stroke: '#111', lw: 2.2 });
    ctx.fillStyle = '#111'; ctx.font = font(600, 30); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(mTxt, stX + 26 + 34 + 14, stY + stH/2 + 1);

    /* reply bar */
    const rbX = 36, rbY = 1752, rbH = 86, rbW = 800;
    ctx.strokeStyle = 'rgba(255,255,255,.62)'; ctx.lineWidth = 3.5;
    rr(ctx, rbX, rbY, rbW, rbH, rbH/2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = font(400, 34); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText('Send message', rbX + 40, rbY + rbH/2 + 1);

    drawIcon(ctx, 'heart', 852, rbY + 14, 58, { stroke: '#fff', fill: '#fff', lw: 1.6 });
    drawIcon(ctx, 'send', 958, rbY + 12, 62, { stroke: '#fff', lw: 2 });

    return { W, H };
  }

  /* ================= 04 · REELS ================= */
  function renderReels(cv, img, avatar, st){
    const W = 1080, H = 1920;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    drawCover(ctx, img, 0, 0, W, H);

    let g1 = ctx.createLinearGradient(0, 0, 0, 290);
    g1.addColorStop(0, 'rgba(0,0,0,.5)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, 290);

    let g2 = ctx.createLinearGradient(0, 1120, 0, H);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(.5, 'rgba(0,0,0,.38)'); g2.addColorStop(1, 'rgba(0,0,0,.8)');
    ctx.fillStyle = g2; ctx.fillRect(0, 1120, W, H - 1120);

    /* top bar */
    ctx.fillStyle = '#fff'; ctx.font = font(700, 46); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Reels', 48, 108);
    drawIcon(ctx, 'camera', W - 108, 78, 60, { stroke: '#fff', lw: 2 });

    /* right rail */
    const rx = W - 78;
    let y = 1150;
    ctx.save();
    ctx.beginPath(); ctx.arc(rx, y, 46, 0, Math.PI*2); ctx.clip();
    drawCover(ctx, avatar, rx - 46, y - 46, 92, 92);
    ctx.restore();
    ctx.beginPath(); ctx.arc(rx, y, 46, 0, Math.PI*2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.stroke();

    ctx.beginPath(); ctx.arc(rx, y + 46, 20, 0, Math.PI*2); ctx.fillStyle = '#FF3040'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rx - 9, y + 46); ctx.lineTo(rx + 9, y + 46);
    ctx.moveTo(rx, y + 37); ctx.lineTo(rx, y + 55); ctx.stroke();

    const items = [
      ['heart', fmtShort(st.likes), st.liked],
      ['comment', fmtShort(st.comments)],
      ['send', '1,204'],
      ['bookmark', '8,912']
    ];
    y += 118;
    for (const it of items) {
      const name = it[0], label = it[1], filled = it[2];
      drawIcon(ctx, name, rx - 29, y - 29, 58,
        filled ? { stroke: '#FF3040', fill: '#FF3040', lw: 1.7 } : { stroke: '#fff', lw: 1.9 });
      ctx.fillStyle = '#fff'; ctx.font = font(600, 27); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(label, rx, y + 36);
      y += 118;
    }

    /* bottom-left text */
    const lx = 44;
    let ly = 1632;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.font = font(700, 38);
    ctx.fillText(st.user, lx, ly);

    ctx.font = font(400, 33);
    let cap = String(st.caption || '');
    while (ctx.measureText(cap).width > 760 && cap.length > 1) cap = cap.slice(0, -1);
    if (cap.length < String(st.caption || '').length) cap += '…';
    ctx.fillText(cap, lx, ly + 52);

    drawIcon(ctx, 'music', lx, ly + 92, 32, { stroke: 'rgba(255,255,255,.92)', lw: 2 });
    ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.font = font(400, 28);
    ctx.fillText(st.music || 'Original audio', lx + 46, ly + 109);

    return { W, H };
  }



  /* ================= Inside the standalone Instagram theme module ================= */
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const TPL = {
    post1: {labelKey:'igTplPost1', file:'ig-post-1x1.png', ratio:1, focus:0.16},
    post4: {labelKey:'igTplPost4', file:'ig-post-4x5.png', ratio:1.25, focus:0.32},
    story: {labelKey:'igTplStory', file:'ig-story-9x16.png'},
    reels: {labelKey:'igTplReels', file:'ig-reels-9x16.png'}
  };
  const tplLabel = k => t(TPL[k].labelKey);
  const DEFAULT_FILE = {post1:'DgchP-OE-Lo_01.jpg', post4:'DgchP-OE-Lo_02.jpg', story:'DS6w9KJleLw_01.jpg', reels:'DfoZH_TGS_5_08.jpg'};
  const DEFAULTS = {user:'ming_weilai', caption:'friday mood 🤍', likes:59739, comments:421, date:'DECEMBER 2', music:'Golden Hour · JVKE', liked:true, carousel:true, theme:'light'};
  const state = Object.assign({tpl:'post1', photo:null, avatar:null, photoName:''}, DEFAULTS);
  const IMG = {};
  let ready = false;
  let msgTimer = 0;

  function loadImg(src){
    return new Promise((resolve,reject)=>{
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(t('igSampleAssetFailed')));
      im.src = src;
    });
  }
  let assetsRequested=false;
  function loadAssets(){
    function useAssets(){
      const A = window.IGTHEME_ASSETS || {};
      return Promise.all(['post1','post4','story','reels','avatar'].map(k=>loadImg(A[k]))).then(arr=>{
        IMG.post1=arr[0]; IMG.post4=arr[1]; IMG.story=arr[2]; IMG.reels=arr[3]; IMG.avatar=arr[4];
        ready = true;
      });
    }
    if(window.IGTHEME_ASSETS) return useAssets();
    return new Promise((resolve,reject)=>{
      const sc=document.createElement('script');
      sc.src='js/instagram-assets.js?v=1';
      sc.onload=()=>useAssets().then(resolve,reject);
      sc.onerror=()=>reject(new Error(t('igSampleAssetFailed')));
      document.head.appendChild(sc);
    });
  }
  function beginInstagram(){ if(ready){ render(); return; } if(assetsRequested) return; assetsRequested=true; loadAssets().then(render).catch(err=>say(err.message)); }
  function say(text){
    $('#ig-msg').textContent = text || '';
    clearTimeout(msgTimer);
    if(text) msgTimer = setTimeout(()=>{ $('#ig-msg').textContent=''; }, 4200);
  }
  function syncFields(){
    $('#ig-user').value = state.user;
    $('#ig-caption').value = state.caption;
    $('#ig-likes').value = state.likes;
    $('#ig-comments').value = state.comments;
    $('#ig-date').value = state.date;
    $('#ig-music').value = state.music;
    $('#ig-liked').checked = state.liked;
    $('#ig-carousel').checked = state.carousel;
    $('#ig-dark').checked = state.theme === 'dark';
  }
  function syncTemplate(){
    $$('.ig-chip').forEach(b=>{
      const on = b.dataset.tpl === state.tpl;
      b.classList.toggle('sel', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function syncMeta(){
    const cv = $('#ig-canvas');
    $('#ig-dim').textContent = tplLabel(state.tpl) + ' · ' + cv.width + ' × ' + cv.height;
    $('#ig-photo-name').textContent = state.photo ? state.photoName : t('igExamplePhoto', { file:DEFAULT_FILE[state.tpl] });
    $('#ig-photo-remove').disabled = !state.photo;
  }
  function render(){
    if(!ready) return;
    const cv = $('#ig-canvas');
    const img = state.photo || IMG[state.tpl];
    const av = state.avatar || IMG.avatar;
    try{
      if(state.tpl === 'post1') renderPost(cv, img, av, 1, state, TPL.post1.focus);
      else if(state.tpl === 'post4') renderPost(cv, img, av, 1.25, state, TPL.post4.focus);
      else if(state.tpl === 'story') renderStory(cv, img, av, state);
      else renderReels(cv, img, av, state);
      syncTemplate(); syncMeta();
    }catch(err){ say(t('igPreviewFailed', { msg:err.message })); }
  }

  function acceptPhoto(file){
    if(!file) return;
    if(file.type && !/^image\//.test(file.type)){ say(t('igChooseImageFile')); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        state.photo = im; state.photoName = file.name || t('igMyPhoto');
        render();
        say(t('igPhotoChanged', { label:tplLabel(state.tpl) }));
      };
      im.onerror = () => say(t('igImageReadFail'));
      im.src = String(fr.result);
    };
    fr.onerror = () => say(t('igFileReadFail'));
    fr.readAsDataURL(file);
  }
  function acceptAvatar(file){
    if(!file) return;
    if(file.type && !/^image\//.test(file.type)){ say(t('igChooseAvatarFile')); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => { state.avatar = im; render(); say(t('igAvatarChanged')); };
      im.onerror = () => say(t('igAvatarReadFail'));
      im.src = String(fr.result);
    };
    fr.onerror = () => say(t('igFileReadFail'));
    fr.readAsDataURL(file);
  }
  function resetAll(){
    state.tpl = 'post1';
    Object.assign(state, DEFAULTS);
    state.photo = null; state.avatar = null; state.photoName = '';
    $('#ig-photo-file').value = ''; $('#ig-avatar-file').value = '';
    syncFields(); syncTemplate(); render(); say(t('igResetDone'));
  }
  function exportPng(){
    if(!ready){ say(t('igAssetsLoading')); return; }
    const cv = $('#ig-canvas');
    const filename = TPL[state.tpl].file;
    Util.downloadCanvas(cv, filename);
  }
  function bind(){
    $$('.ig-chip').forEach(b=>b.addEventListener('click', ()=>{
      state.tpl = b.dataset.tpl;
      render();
    }));
    $('#ig-user').addEventListener('input', e=>{ state.user = e.target.value.trim() || 'ming_weilai'; render(); });
    $('#ig-caption').addEventListener('input', e=>{ state.caption = e.target.value; render(); });
    $('#ig-likes').addEventListener('input', e=>{ state.likes = Math.max(0, Math.floor(Number(e.target.value)||0)); render(); });
    $('#ig-comments').addEventListener('input', e=>{ state.comments = Math.max(0, Math.floor(Number(e.target.value)||0)); render(); });
    $('#ig-date').addEventListener('input', e=>{ state.date = e.target.value; render(); });
    $('#ig-music').addEventListener('input', e=>{ state.music = e.target.value; render(); });
    $('#ig-liked').addEventListener('change', e=>{ state.liked = e.target.checked; render(); });
    $('#ig-carousel').addEventListener('change', e=>{ state.carousel = e.target.checked; render(); });
    $('#ig-dark').addEventListener('change', e=>{ state.theme = e.target.checked ? 'dark' : 'light'; render(); });

    $('#ig-photo-pick').addEventListener('click', ()=> $('#ig-photo-file').click());
    $('#ig-avatar-pick').addEventListener('click', ()=> $('#ig-avatar-file').click());
    $('#ig-photo-file').addEventListener('change', e=>{
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if(f) acceptPhoto(f);
    });
    $('#ig-avatar-file').addEventListener('change', e=>{
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if(f) acceptAvatar(f);
    });
    $('#ig-photo-remove').addEventListener('click', ()=>{
      if(!state.photo) return;
      state.photo = null; state.photoName = '';
      $('#ig-photo-file').value = '';
      render(); say(t('igPhotoRemoved'));
    });
    $('#ig-export').addEventListener('click', exportPng);
    const _igSave = $('#ig-save-library');
    if(_igSave) _igSave.addEventListener('click', ()=>{ if(!ready){ say(t('igAssetsLoading')); return; } Library.saveCanvas($('#ig-canvas'), TPL[state.tpl].file); });
    $('#ig-reset').addEventListener('click', resetAll);

    const drop = $('#igDrop');
    ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev, e=>{
      e.preventDefault(); e.stopPropagation(); drop.classList.add('drag');
    }));
    drop.addEventListener('dragleave', e=>{ if(!drop.contains(e.relatedTarget)) drop.classList.remove('drag'); });
    drop.addEventListener('drop', e=>{
      e.preventDefault(); e.stopPropagation(); drop.classList.remove('drag');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if(f) acceptPhoto(f);
    });
    window.addEventListener('dragover', e=>e.preventDefault());
    window.addEventListener('drop', e=>e.preventDefault());
  }

  const viewEditor = document.getElementById('view-editor');
  function setEditorTheme(name, fromClick){
    if(!viewEditor) return;
    name = (name === 'instagram' || name === 'template') ? name : 'retro';
    viewEditor.dataset.edtheme = name;
    $$('.ed-theme-tab').forEach(b=>{
      const on = b.dataset.edtheme === name;
      b.classList.toggle('sel', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if(fromClick){
      try{
        const u = new URL(location.href);
        if(name === 'instagram') u.searchParams.set('theme','instagram');
        else if(name === 'template') u.searchParams.set('theme','template');
        else u.searchParams.delete('theme');
        u.hash = 'view-editor';
        history.replaceState(null, '', u);
      }catch(e){}
    }
    if(name === 'instagram') beginInstagram();
    if(name === 'template' && window.TemplateTheme) TemplateTheme.begin();
  }
  $$('.ed-theme-tab').forEach(b=>b.addEventListener('click', ()=>setEditorTheme(b.dataset.edtheme, true)));
  if(new URLSearchParams(location.search).get('theme') === 'instagram') setEditorTheme('instagram', false);
  if(new URLSearchParams(location.search).get('theme') === 'template') setEditorTheme('template', false);
  if(location.hash === '#view-editor'){
    function jumpToEditor(){
      if(!viewEditor) return;
      document.documentElement.style.scrollBehavior = 'auto';
      viewEditor.scrollIntoView({block:'start'});
      document.documentElement.style.scrollBehavior = '';
    }
    setTimeout(jumpToEditor, 0);
    window.addEventListener('load', function(){ setTimeout(jumpToEditor, 150); });
  }

  window.InstagramTheme = { loadFile: acceptPhoto, isReady: function(){ return ready; } };

  document.addEventListener('filmlab:language', ()=>{
    const msg = $('#ig-msg'); if(msg) msg.textContent = '';
    syncTemplate(); syncMeta();
  });
  bind(); syncFields(); syncTemplate(); syncMeta();
  if(viewEditor && viewEditor.dataset.edtheme === 'instagram') beginInstagram();
})();
