/* ==================== FILMLAB · 模板数据层（THEME 03） ==================== */
/* 14 款版型配方：坐标全部按画布宽高归一化（0~1），渲染时乘以实际画布尺寸 */
window.TPL_DATA = (function(){

  /* ---- 背景库 ---- */
  const BACKGROUNDS = [
    {id:'paper', name:{zh:'旧白纸', en:'Old Paper'}, kind:'proc'},
    {id:'beige', name:{zh:'米色纸', en:'Beige'},   kind:'proc'},
    {id:'kraft', name:{zh:'牛皮纸', en:'Kraft'},   kind:'proc'},
    {id:'palm',  name:{zh:'棕榈叶', en:'Palm'},    kind:'img', src:'assets/backgrounds/palm.png'},
    {id:'pine',  name:{zh:'圣诞树', en:'Pine'},    kind:'img', src:'assets/backgrounds/pine.png'},
    {id:'dark',  name:{zh:'暗房黑', en:'Dark'},    kind:'proc'},
  ];

  /* ---- 字体样式 ---- */
  const FONTS = [
    {id:'hand',  name:{zh:'手写', en:'Hand'},   css:'"Segoe Script","Bradley Hand","Comic Sans MS",cursive'},
    {id:'sans',  name:{zh:'无衬线', en:'Sans'}, css:'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif'},
    {id:'serif', name:{zh:'衬线', en:'Serif'},  css:'Georgia,"Times New Roman","Songti SC",serif'},
    {id:'mono',  name:{zh:'等宽', en:'Mono'},   css:'"SF Mono","Cascadia Mono",Consolas,"Courier New",monospace'},
  ];

  /* ---- 调色（照片级，叠加在滤镜之下）---- */
  const GRADES = {
    none:  {br:1,    ct:1,    sa:1,    hu:0,  se:0,  gr:0},
    retro: {br:1.02, ct:1.08, sa:0.92, hu:2,  se:0.08, gr:0.15},
    moody: {br:0.88, ct:1.18, sa:0.78, hu:-8, se:0,  gr:0.35},
    slate: {br:0.90, ct:1.15, sa:0.62, hu:-14,se:0,  gr:0.3},
    deep:  {br:0.80, ct:1.25, sa:0.45, hu:-4, se:0,  gr:0.45},
    bw:    {br:1.0,  ct:1.15, sa:0,    hu:0,  se:0,  gr:0.2},
  };

  const T = function(zh, en){ return {zh:zh, en:en}; };

  /* ---- 14 款版型配方 ---- */
  const TEMPLATES = [

    /* 1 · 纸感拼贴（复古） */
    {
      id:'paper-collage', name:T('纸感拼贴','Paper Collage'), cat:'retro', ratio:[3,4], slots:2, bg:'paper',
      photoGrade:'retro', halftone:[0], bw:[],
      slotsGeom:[
        {nx:0.12, ny:0.045, nw:0.76, nh:0.40, rot:0},
        {nx:0.20, ny:0.47,  nw:0.60, nh:0.44, rot:0},
      ],
      texts:[
        {key:'quote', label:T('短句','Quote'), def:T('去有光的地方','go where the light leads'), nx:0.08, ny:0.915, nw:0.84, size:0.034, font:'hand', color:'#3a2a1c', align:'center', behind:false},
      ],
      deco:['tape','stamps'],
    },

    /* 2 · 上下硬切（复古） */
    {
      id:'split-v', name:T('上下硬切','Split · V'), cat:'retro', ratio:[3,4], slots:2, bg:'palm',
      topBg:'paper', topBgFixed:true,
      photoGrade:'moody', halftone:[0], bw:[1],
      slotsGeom:[
        {nx:0.24, ny:0.045, nw:0.52, nh:0.36, rot:0},
        {nx:0.26, ny:0.60,  nw:0.48, nh:0.30, rot:0, frame:'white', frameW:0.012},
      ],
      texts:[
        {key:'quote', label:T('短句','Quote'), def:T('去有光的地方','go where the light leads'), nx:0.06, ny:0.72, nw:0.88, size:0.032, font:'hand', color:'#f2ecdf', align:'center', behind:true},
        {key:'sign',  label:T('署名','Signature'), def:T('— FILMLAB · 2021','— FILMLAB · 2021'), nx:0.06, ny:0.95, nw:0.88, size:0.021, font:'hand', color:'#e8dfcf', align:'center', behind:false},
      ],
      deco:[],
    },

    /* 3 · 左右双栏（复古） */
    {
      id:'split-h', name:T('左右双栏','Split · H'), cat:'retro', ratio:[3,4], slots:2, bg:'palm',
      leftBg:'paper', leftBgFixed:true,
      photoGrade:'moody', halftone:[0], bw:[1],
      slotsGeom:[
        {nx:0.05,  ny:0.055, nw:0.40, nh:0.88, rot:0},
        {nx:0.535, ny:0.215, nw:0.42, nh:0.52, rot:0, frame:'white', frameW:0.011},
      ],
      texts:[
        {key:'quote', label:T('短句','Quote'), def:T('去有光的地方','go where the light leads'), nx:0.52, ny:0.30, nw:0.45, size:0.023, font:'hand', color:'#f2ecdf', align:'center', behind:true},
        {key:'sign',  label:T('署名','Signature'), def:T('— FILMLAB · 2021','— FILMLAB · 2021'), nx:0.52, ny:0.895, nw:0.45, size:0.018, font:'hand', color:'#e8dfcf', align:'center', behind:false},
      ],
      deco:[],
    },

    /* 4 · 拍立得叠放（复古） */
    {
      id:'polaroid', name:T('拍立得叠放','Polaroid Stack'), cat:'retro', ratio:[3,4], slots:3, bg:'kraft',
      photoGrade:'retro', halftone:[0], bw:[],
      slotsGeom:[
        {nx:0.10, ny:0.07, nw:0.52, nh:0.62, rot:-4, frame:'polaroid'},
        {nx:0.44, ny:0.23, nw:0.48, nh:0.58, rot:3,  frame:'polaroid'},
        {nx:0.20, ny:0.50, nw:0.46, nh:0.55, rot:2,  frame:'polaroid'},
      ],
      texts:[
        {key:'date', label:T('日期','Date'), def:T('2021.06','2021.06'), nx:0.06, ny:0.88, nw:0.3, size:0.024, font:'hand', color:'#4a3018', align:'center', behind:false},
        {key:'mark', label:T('落款','Mark'), def:T('FILMLAB','FILMLAB'), nx:0.62, ny:0.90, nw:0.32, size:0.026, font:'hand', color:'#4a3018', align:'center', behind:false},
      ],
      deco:['tape'],
    },

    /* 5 · 窗格拼贴（复古） */
    {
      id:'grid4', name:T('窗格拼贴','Window Grid'), cat:'retro', ratio:[1,1], slots:3, bg:'paper',
      cellBgs:[null,'palm',null,'pine'], // 第 2、4 格带背景
      photoGrade:'retro', halftone:[0], bw:[],
      slotsGeom:[
        {nx:0.045, ny:0.045, nw:0.40, nh:0.40, rot:0},               // 左上 · 波点
        {nx:0.545, ny:0.075, nw:0.37, nh:0.34, rot:0},               // 右上 · 棕榈叶底
        {nx:0.065, ny:0.545, nw:0.36, nh:0.40, rot:0},               // 左下
      ],
      texts:[
        {key:'word', label:T('单词','Word'), def:T('december','december'), nx:0.56, ny:0.60, nw:0.36, size:0.045, font:'hand', color:'#f5f0e6', align:'center', behind:false},
      ],
      deco:['gridlines'],
    },

    /* 6 · 杂志跨页（复古） */
    {
      id:'magazine', name:T('杂志跨页','Magazine Spread'), cat:'retro', ratio:[4,3], slots:2, bg:'beige',
      photoGrade:'retro', halftone:[0], bw:[],
      slotsGeom:[
        {nx:0.035, ny:0.075, nw:0.42, nh:0.82, rot:0},
        {nx:0.815, ny:0.60,  nw:0.155, nh:0.20, rot:0, frame:'white', frameW:0.008},
      ],
      texts:[
        {key:'title', label:T('标题','Title'), def:T('MEMORIES','MEMORIES'), nx:0.545, ny:0.075, nw:0.42, size:0.085, font:'sans', color:'#241f1a', align:'left', behind:false},
        {key:'body',  label:T('正文','Body'), def:T('Some moments stay with us, even when the world keeps moving. They live on in the little things, in the sounds, in the places that once felt like home.','Some moments stay with us, even when the world keeps moving. They live on in the little things, in the sounds, in the places that once felt like home.'), nx:0.545, ny:0.235, nw:0.42, size:0.020, font:'serif', color:'#3a332c', align:'left', behind:false, wrap:true, lineH:1.45},
        {key:'foot',  label:T('页脚','Footer'), def:T('FILMLAB MAGAZINE · NO.07','FILMLAB MAGAZINE · NO.07'), nx:0.545, ny:0.925, nw:0.42, size:0.016, font:'sans', color:'#6b6154', align:'left', behind:false},
      ],
      deco:['pagedivide'],
    },

    /* 7 · 暗房联系表（复古） */
    {
      id:'contact', name:T('暗房联系表','Contact Sheet'), cat:'retro', ratio:[1,1], slots:4, bg:'dark',
      photoGrade:'bw', halftone:[0], bw:[0,1,2,3],
      slotsGeom:[
        {nx:0.06, ny:0.155, nw:0.40, nh:0.28, rot:0, frame:'thin', frameW:0.008},
        {nx:0.54, ny:0.155, nw:0.40, nh:0.28, rot:0, frame:'thin', frameW:0.008},
        {nx:0.06, ny:0.515, nw:0.40, nh:0.28, rot:0, frame:'thin', frameW:0.008},
        {nx:0.54, ny:0.515, nw:0.40, nh:0.28, rot:0, frame:'thin', frameW:0.008},
      ],
      texts:[
        {key:'no1', label:T('编号 1','No. 1'), def:T('NO.01','NO.01'), nx:0.06, ny:0.455, nw:0.40, size:0.017, font:'mono', color:'#f5f0e6', align:'left', behind:false},
        {key:'no2', label:T('编号 2','No. 2'), def:T('NO.02','NO.02'), nx:0.54, ny:0.455, nw:0.40, size:0.017, font:'mono', color:'#f5f0e6', align:'left', behind:false},
        {key:'no3', label:T('编号 3','No. 3'), def:T('NO.03','NO.03'), nx:0.06, ny:0.815, nw:0.40, size:0.017, font:'mono', color:'#f5f0e6', align:'left', behind:false},
        {key:'no4', label:T('编号 4','No. 4'), def:T('NO.04','NO.04'), nx:0.54, ny:0.815, nw:0.40, size:0.017, font:'mono', color:'#f5f0e6', align:'left', behind:false},
        {key:'mark', label:T('落款','Mark'), def:T('FILMLAB DARKROOM','FILMLAB DARKROOM'), nx:0.54, ny:0.90, nw:0.40, size:0.019, font:'mono', color:'#e04b3c', align:'right', behind:false},
      ],
      deco:['sprocket'],
    },

    /* 8 · 圆窗照（复古） */
    {
      id:'circle', name:T('圆窗照','Round Window'), cat:'retro', ratio:[3,4], slots:2, bg:'paper',
      photoGrade:'retro', halftone:[1], bw:[],
      slotsGeom:[
        {nx:0.19, ny:0.055, nw:0.58, nh:0.433, rot:0, shape:'circle'},
        {nx:0.755, ny:0.845, nw:0.19, nh:0.142, rot:0, shape:'circle', frame:'white', frameW:0.014},
      ],
      texts:[
        {key:'quote', label:T('短句','Quote'), def:T('去有光的地方','go where the light leads'), nx:0.10, ny:0.545, nw:0.80, size:0.030, font:'hand', color:'#3a2a1c', align:'center', behind:false, arc:{cx:0.49, cy:0.60, r:0.30}},
        {key:'sign',  label:T('署名','Signature'), def:T('— FILMLAB · 2021','— FILMLAB · 2021'), nx:0.10, ny:0.925, nw:0.80, size:0.020, font:'hand', color:'#6b6154', align:'center', behind:false},
      ],
      deco:['stamps'],
    },

    /* ---- INS 系统提示风（照片全幅 + 系统卡片） ---- */
    {
      id:'ins-sensitive-photo', name:T('敏感内容 · 照片','Sensitive · Photo'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'moody', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:false, icon:'eye',
        title:{key:'title', label:T('标题','Title'), def:T('Sensitive Content','Sensitive Content'), size:0.035, font:'sans', color:'#1c1c1e'},
        desc:{key:'desc', label:T('说明','Desc'), def:T('This photo contains content that some people may find upsetting.','This photo contains content that some people may find upsetting.'), size:0.021, font:'sans', color:'#5c5c60'},
        btn:{key:'btn', label:T('按钮','Button'), def:T('See Why','See Why'), size:0.023, font:'sans', color:'#1c1c1e'},
        pos:{nx:0.14, ny:0.34, nw:0.72}},
      texts:[], deco:[],
    },
    {
      id:'ins-weather', name:T('天气不可用','Weather Unavailable'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'slate', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:false, icon:'wifi',
        title:{key:'title', label:T('标题','Title'), def:T('Weather Unavailable','Weather Unavailable'), size:0.035, font:'sans', color:'#1c1c1e'},
        desc:{key:'desc', label:T('说明','Desc'), def:T('The Weather app isn\u2019t connected to the internet.','The Weather app isn\u2019t connected to the internet.'), size:0.021, font:'sans', color:'#5c5c60'},
        btn:{key:'btn', label:T('按钮','Button'), def:T('Go to Settings','Go to Settings'), size:0.023, font:'sans', color:'#1c1c1e'},
        pos:{nx:0.13, ny:0.14, nw:0.74}},
      texts:[], deco:[],
    },
    {
      id:'ins-loading', name:T('加载中','Loading'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'moody', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:true, icon:'spinner', mini:true,
        title:{key:'label', label:T('文字','Label'), def:T('読み込み中...','読み込み中...'), size:0.024, font:'sans', color:'#f5f5f7'},
        pos:{nx:0.06, ny:0.80, nw:0.40}},
      texts:[], deco:[],
    },
    {
      id:'ins-unable', name:T('无法添加','Unable to Add'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'moody', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:false, icon:'bang',
        title:{key:'title', label:T('标题','Title'), def:T('Unable to add','Unable to add'), size:0.035, font:'sans', color:'#1c1c1e'},
        desc:{key:'desc', label:T('说明','Desc'), def:T('Something went wrong. Please try again.','Something went wrong. Please try again.'), size:0.021, font:'sans', color:'#5c5c60'},
        btn:{key:'btn', label:T('按钮','Button'), def:T('Select Again','Select Again'), size:0.023, font:'sans', color:'#1c1c1e'},
        pos:{nx:0.13, ny:0.33, nw:0.74}},
      texts:[], deco:[],
    },
    {
      id:'ins-wallpaper', name:T('壁纸不可用','Wallpaper Error'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'deep', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:true, icon:'none',
        title:{key:'title', label:T('标题','Title'), def:T('This wallpaper is not available','This wallpaper is not available'), size:0.030, font:'sans', color:'#f5f5f7'},
        desc:{key:'desc', label:T('说明','Desc'), def:T('ERR_NAME_NOT_RESOLVED','ERR_NAME_NOT_RESOLVED'), size:0.019, font:'mono', color:'#8e8e93'},
        btn:{key:'btn', label:T('按钮','Button'), def:T('Reload','Reload'), size:0.022, font:'sans', color:'#f5f5f7'},
        pos:{nx:0.14, ny:0.52, nw:0.72}},
      texts:[], deco:[],
    },
    {
      id:'ins-sensitive-phone', name:T('敏感内容 · 手机','Sensitive · Phone'), cat:'ins', ratio:[4,5], slots:1, bg:'none',
      photoGrade:'moody', halftone:[], bw:[],
      slotsGeom:[{nx:0, ny:0, nw:1, nh:1, rot:0}],
      card:{dark:false, icon:'eye',
        title:{key:'title', label:T('标题','Title'), def:T('Sensitive Content','Sensitive Content'), size:0.035, font:'sans', color:'#1c1c1e'},
        desc:{key:'desc', label:T('说明','Desc'), def:T('This phone contains sensitive content which some people may find offensive or disturbing.','This phone contains sensitive content which some people may find offensive or disturbing.'), size:0.021, font:'sans', color:'#5c5c60'},
        pos:{nx:0.14, ny:0.38, nw:0.72}},
      texts:[], deco:[],
    },
  ];

  /* ---- 滤镜（复用 DATA.FILTER_PRESETS，供槽位照片调色） ---- */
  function filterList(){
    const list = [{id:'', name:{zh:'无滤镜', en:'None'}}];
    if(window.DATA && window.DATA.FILTER_PRESETS){
      window.DATA.FILTER_PRESETS.forEach(f => list.push({id:f.id, name:{zh:f.name, en:(window.I18N && I18N.filterName ? I18N.filterName(f.id, f.name) : f.name)}}));
    }
    return list;
  }

  return { TEMPLATES, BACKGROUNDS, FONTS, GRADES, filterList };
})();
