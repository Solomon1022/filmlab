/* ==================== Filmlab 通用工具 ==================== */
window.Util = (function(){

  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function todayStr(){
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
  }
  function todayFileName(){
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  }

  /* Toast */
  let toastTimer = null;
  function toast(msg){
    const t = $('#toast');
    if(!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* 确认弹窗 */
  function confirmModal(title, text, onYes, onNo){
    const root = $('#modal-root');
    const no = window.I18N ? I18N.pair('Cancel', '再想想') : '再想想';
    const yes = window.I18N ? I18N.pair('Confirm', '确定') : '确定';
    root.innerHTML = `
      <div class="modal-mask">
        <div class="modal">
          <h3 class="font-brand">${title}</h3>
          <p>${text}</p>
          <div class="row">
            <button class="btn btn-ghost" data-modal="no">${no}</button>
            <button class="btn btn-primary" data-modal="yes">${yes}</button>
          </div>
        </div>
      </div>`;
    const cancel = () => {
      closeModal();
      if(onNo) onNo();
    };
    root.querySelector('[data-modal=yes]').onclick = () => { closeModal(); onYes(); };
    root.querySelector('[data-modal=no]').onclick = cancel;
    root.querySelector('.modal-mask').onclick = e => { if(e.target === e.currentTarget) cancel(); };
  }
  function closeModal(){ $('#modal-root').innerHTML = ''; }

  /* 圆角矩形路径 */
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

  /* 手绘贴纸（坐标空间为 100×100，以 (0,0) 为中心） */
  function drawDoodle(ctx, type, color, paper, s){
    ctx.save();
    const k = s/100;
    ctx.scale(k, k);
    ctx.fillStyle = color;
    ctx.strokeStyle = paper;
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if(type === 'star'){
      ctx.beginPath();
      for(let i=0;i<10;i++){
        const r = i%2===0 ? 50 : 20;
        const a = -Math.PI/2 + i*Math.PI/5;
        const x = Math.cos(a)*r, y = Math.sin(a)*r;
        i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if(type === 'sparkle'){
      ctx.beginPath();
      ctx.moveTo(0,-52); ctx.lineTo(12,-12); ctx.lineTo(52,0); ctx.lineTo(12,12);
      ctx.lineTo(0,52); ctx.lineTo(-12,12); ctx.lineTo(-52,0); ctx.lineTo(-12,-12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if(type === 'heart'){
      ctx.beginPath();
      ctx.moveTo(0,32);
      ctx.bezierCurveTo(-52,6,-44,-34,0,-10);
      ctx.bezierCurveTo(44,-34,52,6,0,32);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if(type === 'flower'){
      for(let i=0;i<5;i++){
        const a = -Math.PI/2 + i*Math.PI*2/5;
        ctx.beginPath();
        ctx.arc(Math.cos(a)*24, Math.sin(a)*24, 17, 0, Math.PI*2);
        ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0,0,13,0,Math.PI*2); ctx.fillStyle = paper; ctx.fill();
    } else if(type === 'arrow'){
      ctx.beginPath();
      ctx.moveTo(34,-40);
      ctx.quadraticCurveTo(10,-30,-4,-8);
      ctx.quadraticCurveTo(-12,6,-16,20);
      ctx.strokeStyle = color; ctx.lineWidth = 11; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16,20); ctx.lineTo(-36,8); ctx.lineTo(-26,32);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(34,-40); ctx.lineTo(48,-52); ctx.moveTo(34,-40); ctx.lineTo(52,-40);
      ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.stroke();
    } else if(type === 'sun'){
      ctx.beginPath(); ctx.arc(0,0,22,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 8;
      for(let i=0;i<8;i++){
        const a = i*Math.PI/4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a)*29, Math.sin(a)*29);
        ctx.lineTo(Math.cos(a)*45, Math.sin(a)*45);
        ctx.stroke();
      }
    } else if(type === 'camera'){
      rr(ctx, -40, -28, 80, 58, 10); ctx.fill(); ctx.stroke();
      rr(ctx, -16, -38, 32, 12, 4); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,2,16,0,Math.PI*2); ctx.fillStyle = paper; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(-28,-20,5,0,Math.PI*2); ctx.fillStyle = paper; ctx.fill();
    } else if(type === 'film'){
      rr(ctx, -42, -17, 84, 34, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = paper;
      for(let i=-36;i<=36;i+=12){
        ctx.beginPath(); ctx.arc(i,-11,3,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(i,11,3,0,Math.PI*2); ctx.fill();
      }
      rr(ctx, -26, -8, 52, 16, 3); ctx.fill();
    } else if(type === 'bolt'){
      ctx.beginPath();
      ctx.moveTo(10,-46); ctx.lineTo(-22,6); ctx.lineTo(-4,6);
      ctx.lineTo(-12,46); ctx.lineTo(24,-10); ctx.lineTo(6,-10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if(type === 'moon'){
      ctx.beginPath();
      ctx.arc(4,0,38,0,Math.PI*2);
      ctx.arc(20,0,30,0,Math.PI*2);
      ctx.fill('evenodd'); ctx.stroke();
    } else if(type === 'smiley'){
      ctx.beginPath(); ctx.arc(0,0,40,0,Math.PI*2);
      ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(-14,-8,4.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(14,-8,4.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(0,6,18,0.15*Math.PI,0.85*Math.PI);
      ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.restore();
  }

  /* 按指定宽高比裁剪 */
  function cropToRatio(src, ratio = 2/3){
    const iw = src.width, ih = src.height;
    if(!iw || !ih) return null;
    let sw, sh, sx, sy;
    if(iw/ih > ratio){ sh = ih; sw = ih*ratio; sx = (iw-sw)/2; sy = 0; }
    else { sw = iw; sh = iw/ratio; sx = 0; sy = (ih-sh)/2; }
    const cw = Math.min(1500, Math.max(200, Math.round(sw)));
    const ch = Math.max(2, Math.round(cw/ratio));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, cw, ch);
    return c.toDataURL('image/jpeg', 0.92);
  }
  function cropTo23(src){ return cropToRatio(src, 2/3); }

  function loadImageUrl(url){
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
  }

  function esc(s){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  /* 画布下载 PNG */
  function downloadCanvas(cv, filename){
    const ex = window.FILMLAB_EXPORT || { mime:'image/png', ext:'png', quality:0.92 };
    cv.toBlob(blob => {
      if(!blob){ toast(window.I18N ? I18N.t('toastGenerateFail') : '生成失败，请重试'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = String(filename).replace(/\.[^.]+$/, '.' + ex.ext);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast((window.I18N ? I18N.t('toastSaved') : '已保存 ✓') + ' · ' + (blob.size/1024).toFixed(0) + ' KB');
    }, ex.mime, ex.quality);
  }

  return {
    $, $$, sleep, rand, clamp, todayStr, todayFileName,
    toast, confirmModal, closeModal, rr, drawDoodle,
    cropToRatio, cropTo23, loadImageUrl, esc, downloadCanvas,
  };
})();
