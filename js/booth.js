/* ==================== Filmlab · 照片条拼版模块 ==================== */
window.Booth = (function(){
  const $ = Util.$, $$ = Util.$$;
  const { LAYOUTS, FRAMES, DOODLES, DOODLE_COLORS, EMOJIS, TEXTS } = DATA;

  const state = {
    layout:'4v', frame:'cream',
    photos:[], stickers:[], selectedId:null, stickerSeq:1,
    headerOn:true, grainOn:true,
    mirror:false, facing:'user',
    origin:'setup', shooting:false, stream:null,
    sub:'b-setup',
  };

  const layoutOf = id => LAYOUTS.find(l => l.id === id);
  const frameOf = id => FRAMES.find(f => f.id === id);
  const required = () => { const l = layoutOf(state.layout); return l.cols * l.rows; };

  /* ---------- 视图切换 ---------- */
  function showSub(id){
    state.sub = id;
    $$('.bview').forEach(v => v.classList.toggle('active', v.id === id));
    window.scrollTo(0, 0);
  }
  function enter(){
    $('#view-booth').classList.add('active');
    showSub(state.sub);
  }
  function onLeave(){
    stopCamera();
  }

  /* ---------- 拼版几何 ---------- */
  function geometry(){
    const l = layoutOf(state.layout);
    const headerH = state.headerOn ? (l.cols===1 ? 244 : 224) : 46;
    if(l.cols === 1){
      const W = 940, M = 62, G = 58;
      const cellW = W - 2*M, cellH = Math.round(cellW*1.5);
      const H = 2*M + l.rows*cellH + (l.rows-1)*G + headerH;
      return {W, H, M, G, cellW, cellH, headerH};
    } else {
      const W = 1240, M = 64, G = 48;
      const cellW = Math.floor((W - 2*M - G*(l.cols-1)) / l.cols);
      const cellH = Math.round(cellW*1.5);
      const H = 2*M + l.rows*cellH + (l.rows-1)*G + headerH;
      return {W, H, M, G, cellW, cellH, headerH};
    }
  }

  /* ---------- 合成照片条 ---------- */
  function composeStrip(){
    const g = geometry();
    const fr = frameOf(state.frame);
    const cv = $('#stripCanvas');
    if(!cv) return;
    cv.width = g.W; cv.height = g.H;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = fr.paper;
    ctx.fillRect(0, 0, g.W, g.H);

    const l = layoutOf(state.layout);
    let idx = 0;
    for(let r=0; r<l.rows; r++){
      for(let c=0; c<l.cols; c++){
        const x = g.M + c*(g.cellW+g.G);
        const y = g.M + g.headerH + r*(g.cellH+g.G);
        const dataURL = state.photos[idx];
        if(dataURL){
          const img = new Image();
          img.src = dataURL;
          if(img.complete && img.naturalWidth){
            ctx.save();
            Util.rr(ctx, x, y, g.cellW, g.cellH, 10);
            ctx.clip();
            ctx.drawImage(img, x, y, g.cellW, g.cellH);
            ctx.restore();
          }
        } else {
          ctx.save();
          Util.rr(ctx, x, y, g.cellW, g.cellH, 10);
          ctx.fillStyle = fr.ink;
          ctx.globalAlpha = 0.07;
          ctx.fill();
          ctx.globalAlpha = 0.4;
          ctx.setLineDash([16,12]);
          ctx.lineWidth = 4;
          ctx.strokeStyle = fr.ink;
          Util.rr(ctx, x+16, y+16, g.cellW-32, g.cellH-32, 8);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = fr.ink;
          ctx.font = `${Math.round(g.cellW*0.09)}px "Special Elite","Noto Sans SC",monospace`;
          ctx.fillText(`NO.${String(idx+1).padStart(2,'0')}`, x+g.cellW/2, y+g.cellH/2 - g.cellW*0.05);
          ctx.font = `${Math.round(g.cellW*0.05)}px "Noto Sans SC",sans-serif`;
          ctx.fillText('等待出片', x+g.cellW/2, y+g.cellH/2 + g.cellW*0.07);
          ctx.restore();
        }
        ctx.save();
        Util.rr(ctx, x, y, g.cellW, g.cellH, 10);
        ctx.strokeStyle = fr.ink;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        idx++;
      }
    }

    /* 页眉 */
    if(state.headerOn){
      const cx = g.W/2;
      const hy = g.M + g.headerH/2;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fr.ink;
      ctx.fillText('✦', cx, hy - 74);
      ctx.font = `66px "ZCOOL XiaoWei","Noto Sans SC",serif`;
      ctx.fillText('老相馆', cx, hy - 14);
      ctx.font = `30px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '10px'; }catch(e){}
      ctx.fillText('PHOTO BOOTH', cx, hy + 44);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
      ctx.font = `26px "Special Elite",monospace`;
      try{ ctx.letterSpacing = '5px'; }catch(e){}
      ctx.fillText(Util.todayStr(), cx, hy + 82);
      try{ ctx.letterSpacing = '0px'; }catch(e){}
    }

    /* 底部署名 */
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fr.ink;
    ctx.globalAlpha = 0.55;
    ctx.font = `21px "Special Elite","Noto Sans SC",monospace`;
    try{ ctx.letterSpacing = '6px'; }catch(e){}
    ctx.fillText('老相馆 PHOTO BOOTH', g.W/2, g.H - g.M/2);
    try{ ctx.letterSpacing = '0px'; }catch(e){}
    ctx.globalAlpha = 1;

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
    if(sel){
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
    return `<div class="layout-card ${l.id===state.layout?'sel':''}" data-action="pick-layout" data-id="${l.id}">
      <div class="lp ${l.css}">${cells}</div>
      <span class="lname">${l.name}</span>
      <span class="ltip">${l.tip}</span>
    </div>`;
  }
  function frameChipHTML(f){
    return `<div class="frame-chip ${f.id===state.frame?'sel':''}" data-action="pick-frame" data-id="${f.id}">
      <div class="sw" style="background:${f.paper}"></div>
      <span class="fname">${f.name}</span>
    </div>`;
  }
  function renderSetup(){
    $('#layout-cards').innerHTML = LAYOUTS.map(l => layoutCardHTML(l)).join('');
    $('#frame-chips').innerHTML = FRAMES.map(f => frameChipHTML(f)).join('');
    $('#layout-note').textContent = `需要 ${required()} 张照片`;
  }
  function renderEditPanels(){
    $('#edit-layout-cards').innerHTML = LAYOUTS.map(l => layoutCardHTML(l)).join('');
    $('#edit-frame-chips').innerHTML = FRAMES.map(f => frameChipHTML(f)).join('');
    renderStickerPanel();
  }
  function renderStickerPanel(){
    const cats = [
      {id:'doodle', name:'✏️ 手绘'}, {id:'emoji', name:'😊 表情'}, {id:'text', name:'✒️ 文字'},
    ];
    $('#sticker-cats').innerHTML = cats.map(c =>
      `<button class="cat ${state.stickerCat===c.id?'sel':''}" data-action="sticker-cat" data-id="${c.id}">${c.name}</button>`).join('');

    let html = '';
    if(state.stickerCat === 'doodle'){
      html = DOODLES.map((d,i) =>
        `<button class="sticker-btn" data-action="add-doodle" data-type="${d.type}" title="${d.name}">
          <canvas width="46" height="46" data-doodle="${d.type}" data-color="${DOODLE_COLORS[i%DOODLE_COLORS.length]}"></canvas>
        </button>`).join('');
    } else if(state.stickerCat === 'emoji'){
      html = EMOJIS.map(e => `<button class="sticker-btn" data-action="add-emoji" data-glyph="${e}">${e}</button>`).join('');
    } else {
      html = TEXTS.map(t =>
        `<button class="sticker-btn txtbtn" data-action="add-text" data-text="${t.text}" data-color="${t.color}" style="color:${t.color}">${t.text}</button>`).join('');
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
    $('#cap-count').textContent = Math.min(state.photos.length+1, req);
    $('#cap-total').textContent = req;
    $('#cap-title').textContent = `已拍 ${state.photos.length} / ${req} 张`;
    $('#cap-dots').innerHTML = Array.from({length:req}, (_,i) =>
      `<i class="${i < state.photos.length ? 'on' : ''}"></i>`).join('');
    $('#cap-done').style.visibility = state.photos.length > 0 ? 'visible' : 'hidden';
  }

  async function startCamera(facing){
    const video = $('#video');
    if(!video) return false;
    $('#cam-error').style.display = 'none';
    video.style.display = 'block';
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      showCamError('当前环境无法调用相机（需要 HTTPS 链接或浏览器支持）。<br>可以先试试「上传照片」哦。');
      return false;
    }
    stopCamera();
    try{
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing || state.facing, width:{ideal:1920}, height:{ideal:1080} },
        audio: false,
      });
      state.stream = stream;
      state.facing = facing || state.facing;
      video.srcObject = stream;
      await video.play().catch(()=>{});
      $('#shutter').classList.remove('disabled');
      return true;
    }catch(err){
      stopCamera();
      showCamError(err && err.name === 'NotAllowedError'
        ? '相机权限被拒绝啦。请在浏览器地址栏允许相机权限，或者改用「上传照片」。'
        : '无法打开相机，可能被其他应用占用或设备不支持。<br>可以改用「上传照片」。');
      return false;
    }
  }
  function stopCamera(){
    if(state.stream){
      state.stream.getTracks().forEach(t => t.stop());
      state.stream = null;
    }
  }
  function showCamError(msg){
    $('#cam-error').style.display = 'block';
    $('#cam-error-msg').innerHTML = msg;
    $('#video').style.display = 'none';
    $('#shutter').classList.add('disabled');
  }

  async function countdownAndShoot(){
    if(state.shooting) return;
    state.shooting = true;
    const cdn = $('#countdown');
    for(const n of [3,2,1]){
      cdn.querySelector('.num').textContent = n;
      cdn.classList.remove('show');
      void cdn.offsetWidth;
      cdn.classList.add('show');
      await Util.sleep(760);
    }
    cdn.classList.remove('show');
    const flash = $('#flash');
    flash.classList.add('on');
    await Util.sleep(90);
    captureNow();
    await Util.sleep(60);
    flash.classList.remove('on');
    state.shooting = false;
  }

  function captureNow(){
    const v = $('#video');
    const vw = v.videoWidth, vh = v.videoHeight;
    if(!vw || !vh) return;
    let sw, sh, sx, sy;
    if(vw/vh > 2/3){ sh = vh; sw = vh*2/3; sx = (vw-sw)/2; sy = 0; }
    else { sw = vw; sh = vw*1.5; sx = 0; sy = (vh-sh)/2; }
    const cw = Math.min(1500, Math.max(300, Math.round(sw)));
    const ch = Math.round(cw*1.5);
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    if(state.mirror){ x.translate(cw,0); x.scale(-1,1); }
    x.drawImage(v, sx, sy, sw, sh, 0, 0, cw, ch);
    state.photos.push(c.toDataURL('image/jpeg', 0.92));
    updateCapMeta();
    if(state.photos.length >= required()){
      Util.toast('全部拍完，出片啦！');
      goEdit();
    } else {
      Util.toast(`第 ${state.photos.length} 张 ✓`);
    }
  }

  function goEdit(){
    stopCamera();
    state.selectedId = null;
    renderEditPanels();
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
    $('#up-need').textContent = req;
    const box = $('#thumbs');
    box.innerHTML = state.photos.map((p,i) => `
      <div class="thumb">
        <img src="${p}" alt="">
        <span class="tnum">${i+1}</span>
        <div class="tbtn">
          <button data-action="replace-photo" data-idx="${i}">替换</button>
          <button data-action="remove-photo" data-idx="${i}">删除</button>
        </div>
      </div>`).join('');
    $('#up-have').textContent = state.photos.length;
    $('#up-meta').style.display = state.photos.length ? 'block' : 'none';
    $('#up-done').disabled = state.photos.length < 1;
  }
  async function handleFiles(files){
    const imgs = [...files].filter(f => f.type && f.type.startsWith('image/'));
    if(!imgs.length) return;
    const req = required();
    let added = 0;
    for(const f of imgs){
      if(state.photos.length >= req){
        if(added===0) Util.toast(`该布局最多 ${req} 张，多余的已忽略`);
        break;
      }
      let src = null;
      try{ src = await createImageBitmap(f); }
      catch(e){ src = await Util.loadImageUrl(URL.createObjectURL(f)); }
      if(src){
        const dataURL = Util.cropTo23(src);
        if(dataURL){ state.photos.push(dataURL); added++; }
        if(src.close) src.close();
      }
    }
    if(added){
      renderUploadThumbs();
      Util.toast(state.photos.length >= req ? '照片齐啦，去拼版吧！' : `已添加，还差 ${req - state.photos.length} 张`);
    } else {
      Util.toast('没有识别到可用图片');
    }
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

  function downloadStrip(){
    const cv = $('#stripCanvas');
    Util.downloadCanvas(cv, `老相馆照片条_${Util.todayFileName()}.png`);
  }

  /* ---------- 动作分发 ---------- */
  function onAction(a, t){
    switch(a){
      case 'pick-layout':
        state.layout = t.dataset.id;
        renderSetup(); renderEditPanels();
        if(state.photos.length > required()) Util.toast('照片多于该布局，多余照片未使用');
        composeStrip();
        break;

      case 'pick-frame':
        state.frame = t.dataset.id;
        renderSetup(); renderEditPanels();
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

      case 'shutter':
        countdownAndShoot();
        break;

      case 'retake':
        if(state.photos.length){
          state.photos.pop();
          updateCapMeta();
          Util.toast('已重拍：删除上一张');
        }
        break;

      case 'cap-done':
        goEdit();
        break;

      case 'toggle-mirror':
        state.mirror = !state.mirror;
        $('#mirror-btn').style.background = state.mirror ? '#F2D9A0' : '';
        Util.toast(state.mirror ? '已开启镜像保存' : '已关闭镜像保存');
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
          Util.confirmModal('离开拍摄？', `已拍摄的 ${state.photos.length} 张照片将被清空，确定要离开吗？`, () => {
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
            Util.confirmModal('返回首页？', '已选的照片将被清空，确定吗？', () => {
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
        $('#replace-input').dataset.idx = t.dataset.idx;
        $('#replace-input').click();
        break;

      case 'remove-photo':
        state.photos.splice(+t.dataset.idx, 1);
        renderUploadThumbs();
        break;

      case 'tab-layout': case 'tab-frame': case 'tab-sticker':
        $$('.tab').forEach(x => x.classList.toggle('sel', x === t));
        $('#panel-layout').style.display = a==='tab-layout' ? 'block' : 'none';
        $('#panel-frame').style.display = a==='tab-frame' ? 'block' : 'none';
        $('#panel-sticker').style.display = a==='tab-sticker' ? 'block' : 'none';
        break;

      case 'sticker-cat':
        state.stickerCat = t.dataset.id;
        renderStickerPanel();
        break;

      case 'add-emoji': {
        const g = geometry();
        const s = 110;
        state.stickers.push({ id:state.stickerSeq++, kind:'emoji', glyph:t.dataset.glyph,
          x: g.W/2 + Util.rand(-60,60), y: g.H/2 + Util.rand(-160,160), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); composeStrip();
        break;
      }

      case 'add-text': {
        const g = geometry();
        const s = 96;
        state.stickers.push({ id:state.stickerSeq++, kind:'text', text:t.dataset.text, color:t.dataset.color,
          x: g.W/2 + Util.rand(-40,40), y: g.H/2 + Util.rand(-160,160), s });
        state.selectedId = state.stickerSeq-1;
        updateSelbar(); composeStrip();
        break;
      }

      case 'add-doodle': {
        const g = geometry();
        const s = 120;
        const color = DOODLE_COLORS[Math.floor(Math.random()*DOODLE_COLORS.length)];
        state.stickers.push({ id:state.stickerSeq++, kind:'doodle', type:t.dataset.type, color,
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
        Util.toast('贴纸已清空');
        break;

      case 'download':
        downloadStrip();
        break;

      case 'reset-all':
        Util.confirmModal('重新拍摄？', '当前照片与贴纸都会被清空，回到首页重新开始。', () => {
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
    }
  }

  /* ---------- 初始化 ---------- */
  function init(){
    renderSetup();
    renderEditPanels();
    initCanvasDrag();
    updateCapMeta();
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
        const dataURL = Util.cropTo23(src);
        if(dataURL){
          state.photos[idx] = dataURL;
          renderUploadThumbs();
          Util.toast('已替换');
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
    $('#tg-header').addEventListener('change', e => { state.headerOn = e.target.checked; composeStrip(); });
    $('#tg-grain').addEventListener('change', e => { state.grainOn = e.target.checked; composeStrip(); });

    document.fonts && document.fonts.ready.then(() => {
      if($('#view-booth').classList.contains('active')) composeStrip();
    });
  }

  return { init, enter, onLeave, onAction, onInput, showSub };
})();
