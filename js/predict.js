/* ==================== FILMLAB · 模板预测（本地特征打分） ==================== */
/* 纯前端分析：亮度 / 饱和度 / 冷暖 / 长宽比 / 照片张数 → 给 14 款模板打分排序 */
window.TPL_PREDICT = (function(){

  function analyze(img){
    const w = 32, h = 32;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently:true });
    ctx.drawImage(img, 0, 0, w, h);
    let lum = 0, sat = 0, warm = 0, sum = 0;
    try{
      const d = ctx.getImageData(0, 0, w, h).data;
      for(let i=0;i<d.length;i+=4){
        const r = d[i]/255, g = d[i+1]/255, b = d[i+2]/255;
        const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
        const l = 0.2126*r + 0.7152*g + 0.0722*b;
        lum += l;
        sat += mx === 0 ? 0 : (mx-mn)/mx;
        warm += r - b;
        sum++;
      }
    }catch(e){ return {lum:0.5, sat:0.3, warm:0, aspect:1}; }
    return { lum: lum/sum, sat: sat/sum, warm: warm/sum, aspect: img.naturalHeight / Math.max(1, img.naturalWidth) };
  }

  /* 打分规则（可调权重都在这里） */
  function score(tpl, nPhotos, f){
    let s = 0;
    /* 张数与槽位匹配度 */
    const diff = tpl.slots - nPhotos;
    s += diff > 0 ? -18 * diff : (diff < 0 ? -6 : 20);
    /* 明暗 */
    if(f.lum < 0.45){
      if(tpl.cat === 'ins') s += 16;
      if(tpl.id === 'contact' || tpl.bg === 'dark') s += 10;
      if(tpl.id === 'split-v' || tpl.id === 'split-h') s += 8;
    } else {
      if(tpl.id === 'paper-collage' || tpl.id === 'polaroid' || tpl.id === 'magazine' || tpl.id === 'circle') s += 10;
    }
    /* 饱和度 */
    if(f.sat < 0.25){
      if(tpl.id === 'contact' || (tpl.bw||[]).length) s += 8;
      if(tpl.cat === 'ins') s += 5;
    } else if(f.sat > 0.45){
      if(tpl.id === 'paper-collage' || tpl.id === 'polaroid' || tpl.id === 'magazine' || tpl.id === 'grid4') s += 6;
    }
    /* 冷暖 */
    if(f.warm < -0.03){ if(tpl.id === 'split-v' || tpl.id === 'split-h') s += 6; if(tpl.cat === 'ins') s += 4; }
    if(f.warm > 0.05){ if(tpl.id === 'golden-adjacent' ) s += 0; if(tpl.id === 'polaroid' || tpl.id === 'magazine') s += 4; }
    /* 长宽比 */
    if(f.aspect > 1.25){
      if(tpl.id === 'paper-collage' || tpl.id === 'polaroid' || tpl.id === 'magazine' || tpl.id === 'split-v') s += 6;
    } else if(f.aspect < 0.9){
      if(tpl.id === 'magazine' || tpl.id === 'split-h') s += 6;
    } else {
      if(tpl.id === 'grid4' || tpl.id === 'contact' || tpl.id === 'circle') s += 5;
    }
    /* 多图偏好拼贴类，单图偏好 INS 与单槽 */
    if(nPhotos >= 2){
      if(tpl.slots >= 2) s += 8; else s -= 25;
    } else {
      if(tpl.slots === 1) s += 12;
      if(tpl.slots >= 3) s -= 10;
    }
    return s;
  }

  function rank(st){
    const nPhotos = Object.keys(st.photos || {}).filter(k => st.photos[k]).length;
    let f = {lum:0.5, sat:0.3, warm:0, aspect:1.25};
    const first = st.photos && st.photos[0];
    if(first) f = analyze(first);
    return TPL_DATA.TEMPLATES
      .map(t => ({ id:t.id, s: score(t, nPhotos, f) }))
      .sort((a,b) => b.s - a.s)
      .map(x => x.id);
  }

  return { rank, analyze };
})();
