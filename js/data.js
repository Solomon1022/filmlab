/* ==================== Filmlab 常量数据 ==================== */
window.DATA = (function(){

  /* ---- 照片条：布局 ---- */
  const LAYOUTS = [
    {id:'4v', name:'四连竖版', tip:'4 张竖版', cols:1, rows:4, css:'col1'},
    {id:'3v', name:'三连竖版', tip:'3 张竖版', cols:1, rows:3, css:'col1'},
    {id:'2v', name:'双联竖版', tip:'2 张竖版', cols:1, rows:2, css:'col1'},
    {id:'g4', name:'2×2 方格', tip:'4 张网格', cols:2, rows:2, css:'wrap2'},
    {id:'g6', name:'2×3 方格', tip:'6 张网格', cols:2, rows:3, css:'wrap2 t3'},
    {id:'g8', name:'2×4 方格', tip:'8 张网格', cols:2, rows:4, css:'wrap2 t4'},
  ];

  /* ---- 照片条：相纸颜色 ---- */
  const FRAMES = [
    {id:'cream', name:'奶油米', paper:'#F7F0E0', ink:'#3A2A1C'},
    {id:'white', name:'纯白', paper:'#FFFFFF', ink:'#3A2A1C'},
    {id:'yellow', name:'复古黄', paper:'#F2D9A0', ink:'#5A3D1F'},
    {id:'kraft', name:'牛皮纸', paper:'#D9B98C', ink:'#4A3018'},
    {id:'red', name:'樱桃红', paper:'#C14B3C', ink:'#FFF3E0'},
    {id:'black', name:'暗夜黑', paper:'#2B211B', ink:'#F3E7D0'},
    {id:'green', name:'薄荷绿', paper:'#BFD3B2', ink:'#2E4023'},
  ];

  /* ---- 手绘贴纸 ---- */
  const DOODLES = [
    {type:'star', name:'星星'}, {type:'sparkle', name:'闪光'}, {type:'heart', name:'爱心'},
    {type:'flower', name:'小花'}, {type:'arrow', name:'箭头'}, {type:'sun', name:'太阳'},
    {type:'camera', name:'相机'}, {type:'film', name:'胶卷'}, {type:'bolt', name:'闪电'},
    {type:'moon', name:'月亮'}, {type:'smiley', name:'笑脸'},
  ];
  const DOODLE_COLORS = ['#C14B3C', '#3A2A1C', '#B97A2F', '#4A6B3A', '#5B7B9A'];

  const EMOJIS = ['📸','🎞️','⭐','✨','🌟','❤️','💛','🎀','🍒','🌼','☀️','🍓','🧃','🎧','🕶️','✌️','💫','🔥','🦋','🌷','🎈','🍊','📀','🎸','🧸','👒','💌','🥤','🌙','⚡'];

  const TEXTS = [
    {text:'MEMORIES', color:'#C14B3C'}, {text:'BEST DAY', color:'#B97A2F'},
    {text:'SUMMER', color:'#4A6B3A'}, {text:'CHEERS', color:'#C14B3C'},
    {text:'LOVE U', color:'#B97A2F'}, {text:'GOOD TIMES', color:'#5B7B9A'},
    {text:'1998', color:'#3A2A1C'}, {text:'SMILE', color:'#4A6B3A'},
    {text:'Y2K', color:'#5B7B9A'}, {text:'今日份快乐', color:'#C14B3C'},
    {text:'好时光', color:'#3A2A1C'}, {text:'致青春', color:'#B97A2F'},
    {text:'友谊万岁', color:'#4A6B3A'}, {text:'胶片快照', color:'#3A2A1C'},
  ];

  /* ---- 滤镜预设 ----
     css 参数：br亮度 ct对比 sa饱和 se褪色感(sepia) hu色相偏移(deg) gr黑白 bl柔焦(px)
     中性值：br/ct/sa=1，其余=0
     ov：叠加色层数组 {c:颜色, m:混合模式, a:强度}
     grain / vig：颗粒与暗角强度 0~1
  */
  const FILTER_PRESETS = [
    /* 富士系列 */
    {id:'superia', brand:'富士', name:'Superia 400', desc:'清新绿调', css:{br:1.02, ct:1.12, sa:1.20, se:0.10, hu:4}, ov:[], grain:0.10, vig:0.08},
    {id:'velvia', brand:'富士', name:'Velvia 50', desc:'浓艳风景', css:{br:0.98, ct:1.25, sa:1.45, hu:6}, ov:[{c:'#c0392b', m:'soft-light', a:0.08}], grain:0.06, vig:0.12},
    {id:'provia', brand:'富士', name:'Provia 100F', desc:'自然还原', css:{br:1.01, ct:1.06, sa:1.08, hu:0}, ov:[], grain:0.05, vig:0.05},
    {id:'astia', brand:'富士', name:'Astia', desc:'柔和肤质', css:{br:1.04, ct:0.94, sa:0.95, hu:3}, ov:[{c:'#ffd9c2', m:'soft-light', a:0.12}], grain:0.05, vig:0},
    {id:'classic-chrome', brand:'富士', name:'Classic Chrome', desc:'低饱和复古', css:{br:1.0, ct:1.10, sa:0.72, se:0.12, hu:2}, ov:[{c:'#8a6f52', m:'soft-light', a:0.10}], grain:0.12, vig:0.14},
    {id:'pro400h', brand:'富士', name:'Pro 400H', desc:'日系清新', css:{br:1.06, ct:0.96, sa:0.92, hu:4}, ov:[{c:'#bfe3ff', m:'soft-light', a:0.10}], grain:0.07, vig:0},
    {id:'natura', brand:'富士', name:'Natura 1600', desc:'粉柔氛围', css:{br:1.05, ct:0.95, sa:0.98, hu:6}, ov:[{c:'#ffc9d6', m:'soft-light', a:0.12}], grain:0.10, vig:0.05},
    {id:'instax', brand:'富士', name:'instax', desc:'拍立得色彩', css:{br:1.04, ct:1.08, sa:1.10, hu:2}, ov:[{c:'#ffe9c9', m:'soft-light', a:0.10}], grain:0.05, vig:0.12},
    /* 柯达系列 */
    {id:'gold200', brand:'柯达', name:'Gold 200', desc:'暖金人像', css:{br:1.03, ct:1.10, sa:1.18, se:0.12, hu:8}, ov:[{c:'#f2b45c', m:'soft-light', a:0.12}], grain:0.10, vig:0.08},
    {id:'portra160', brand:'柯达', name:'Portra 160', desc:'细腻低对比', css:{br:1.03, ct:0.92, sa:0.90, hu:4}, ov:[{c:'#ffd7b0', m:'soft-light', a:0.10}], grain:0.06, vig:0.05},
    {id:'portra400', brand:'柯达', name:'Portra 400', desc:'万能人像', css:{br:1.02, ct:1.04, sa:1.05, hu:4}, ov:[{c:'#ffd0a0', m:'soft-light', a:0.08}], grain:0.08, vig:0.06},
    {id:'ektar100', brand:'柯达', name:'Ektar 100', desc:'饱和锐利', css:{br:0.99, ct:1.16, sa:1.28, hu:2}, ov:[], grain:0.05, vig:0.10},
    {id:'trix400', brand:'柯达', name:'Tri-X 400', desc:'黑白颗粒', css:{br:1.02, ct:1.22, sa:1.0, gr:1}, ov:[], grain:0.35, vig:0.12},
    /* 其他经典 */
    {id:'agfa-vista', brand:'其他', name:'Agfa Vista', desc:'浓郁德味', css:{br:1.0, ct:1.18, sa:1.30, se:0.06, hu:10}, ov:[{c:'#c1440e', m:'soft-light', a:0.08}], grain:0.10, vig:0.14},
    {id:'ricoh-blue', brand:'其他', name:'理光 GR 蓝调', desc:'冷调都市', css:{br:0.97, ct:1.12, sa:0.85, hu:-6}, ov:[{c:'#2f6fd0', m:'soft-light', a:0.14}], grain:0.06, vig:0.16},
    {id:'leica-bw', brand:'其他', name:'徕卡黑白', desc:'高反差黑白', css:{br:0.98, ct:1.32, sa:1.0, gr:1}, ov:[], grain:0.16, vig:0.14},
    /* 风格滤镜 */
    {id:'teal-orange', brand:'风格', name:'青橙电影', desc:'电影感', css:{br:1.0, ct:1.20, sa:1.15}, ov:[{c:'#ff7a30', m:'soft-light', a:0.12},{c:'#00b8c8', m:'soft-light', a:0.08}], grain:0.08, vig:0.15},
    {id:'hk', brand:'风格', name:'港风复古', desc:'红黄暖调', css:{br:0.98, ct:1.16, sa:1.22, se:0.16, hu:10}, ov:[{c:'#c8481c', m:'soft-light', a:0.12},{c:'#ffd23e', m:'overlay', a:0.10}], grain:0.14, vig:0.18},
    {id:'vintage-fade', brand:'风格', name:'老照片褪色', desc:'岁月痕迹', css:{br:1.05, ct:0.88, sa:0.72, se:0.28, hu:6}, ov:[{c:'#e8d9b8', m:'soft-light', a:0.22}], grain:0.22, vig:0.20},
    {id:'japan-air', brand:'风格', name:'日系清新', desc:'通透空气感', css:{br:1.08, ct:0.90, sa:0.88, hu:3}, ov:[{c:'#dff0ff', m:'soft-light', a:0.12}], grain:0.04, vig:0},
    {id:'forest', brand:'风格', name:'森系绿调', desc:'自然绿意', css:{br:1.0, ct:1.04, sa:0.95, hu:6}, ov:[{c:'#3e7d4f', m:'soft-light', a:0.12}], grain:0.06, vig:0.10},
    {id:'dreamy', brand:'风格', name:'梦幻柔焦', desc:'朦胧柔光', css:{br:1.05, ct:0.88, sa:0.95, bl:1.6}, ov:[{c:'#fff0e0', m:'screen', a:0.14}], grain:0.04, vig:0.05},
    {id:'lomo', brand:'风格', name:'Lomo 随拍', desc:'高饱和暗角', css:{br:1.0, ct:1.20, sa:1.35, hu:8}, ov:[], grain:0.12, vig:0.30},
    {id:'golden', brand:'风格', name:'复古暖阳', desc:'金色暖调', css:{br:1.04, ct:1.06, sa:1.12, se:0.14, hu:12}, ov:[{c:'#ffb347', m:'overlay', a:0.10}], grain:0.08, vig:0.10},
  ];

  /* ---- 相纸边框预设 ---- */
  const FRAME_PRESETS = [
    {id:'none', name:'无边框', type:'none', paper:'#FFFFFF', ink:'#3A2A1C'},
    {id:'polaroid', name:'拍立得·白', type:'polaroid', paper:'#FBFBF7', ink:'#5a5751', deco:'caption'},
    {id:'polaroid-cream', name:'拍立得·米黄', type:'polaroid', paper:'#F4EAD8', ink:'#6b5c42', deco:'caption'},
    {id:'instax', name:'拍立得·宽幅', type:'instax', paper:'#FAFAF6', ink:'#8b8b85'},
    {id:'peel', name:'撕拉片', type:'peel', paper:'#F6F5F0', ink:'#3f3f3a', tab:'#2b2b27'},
    {id:'film135', name:'135 胶卷', type:'film135', paper:'#16130f', ink:'#f0b850'},
    {id:'film120', name:'120 胶片', type:'film120', paper:'#1b1812', ink:'#e8a94a'},
    {id:'dark', name:'暗房黑底', type:'dark', paper:'#17130f', ink:'#F5EDD8'},
    {id:'cream', name:'复古相纸', type:'cream', paper:'#EFE3C8', ink:'#7a6a4c', deco:'caption'},
    {id:'cinema', name:'电影放映', type:'cinema', paper:'#0d0c0a', ink:'#FFFFFF'},
    {id:'square', name:'窄白边', type:'square', paper:'#FDFDF8', ink:'#c9c9c2'},
    {id:'shadow', name:'立体相纸', type:'shadow', paper:'#FFFFFF', ink:'#b5b5ae'},
  ];

  /* ---- 基础调节定义 ---- */
  const ADJUST_DEFS = [
    {key:'brightness', name:'亮度', group:'light', min:-50, max:50},
    {key:'contrast', name:'对比度', group:'light', min:-50, max:50},
    {key:'highlights', name:'高光', group:'light', min:-50, max:50},
    {key:'shadows', name:'阴影', group:'light', min:-50, max:50},
    {key:'saturation', name:'饱和度', group:'color', min:-100, max:100},
    {key:'temperature', name:'色温', group:'color', min:-50, max:50},
    {key:'tint', name:'色调', group:'color', min:-50, max:50},
    {key:'fade', name:'褪色', group:'color', min:0, max:100},
    {key:'clarity', name:'结构', group:'detail', min:-50, max:50},
    {key:'sharpen', name:'锐化', group:'detail', min:0, max:100},
    {key:'blur', name:'柔焦', group:'detail', min:0, max:30},
    {key:'vignette', name:'暗角', group:'detail', min:0, max:100},
    {key:'grain', name:'颗粒', group:'detail', min:0, max:100},
    {key:'flash', name:'闪光感', group:'detail', min:0, max:100},
  ];

  return { LAYOUTS, FRAMES, DOODLES, DOODLE_COLORS, EMOJIS, TEXTS, FILTER_PRESETS, FRAME_PRESETS, ADJUST_DEFS };
})();
