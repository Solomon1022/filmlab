/* ==================== Filmlab · 应用入口与导航 ==================== */
(function(){
  const $ = Util.$;
  const $$ = Util.$$;
  let activeSection = 'view-booth';

  function markNav(id){
    activeSection = id;
    $$('.nav-btn').forEach(btn => {
      const on = btn.dataset.nav === id;
      btn.classList.toggle('sel', on);
      btn.setAttribute('aria-current', on ? 'page' : 'false');
    });
  }

  function goToSection(id, smooth){
    const section = $('#' + id);
    if(!section) return;
    if(id === 'view-editor') Booth.onLeave();
    if(id === 'view-booth') Booth.enter();
    if(id === 'view-editor') Editor.enter();
    markNav(id);
    section.scrollIntoView({
      behavior:smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
      block:'start',
    });
  }

  function closeExportPanel(){
    if(window.FILMLAB_EXPORT && FILMLAB_EXPORT.closePanel) FILMLAB_EXPORT.closePanel();
  }

  /* 点击分发 */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if(!t) return;
    const a = t.dataset.action;

    if(a === 'nav-home'){
      closeExportPanel();
      window.scrollTo({ top:0, behavior:'smooth' });
      return;
    }
    if(a === 'nav-booth'){
      closeExportPanel();
      goToSection('view-booth', true);
      return;
    }
    if(a === 'nav-editor'){
      closeExportPanel();
      goToSection('view-editor', true);
      return;
    }
    if(a === 'nav-library'){
      closeExportPanel();
      Booth.onLeave();
      Library.open();
      return;
    }
    if(a === 'export-toggle'){
      if(window.FILMLAB_EXPORT && FILMLAB_EXPORT.togglePanel) FILMLAB_EXPORT.togglePanel();
      return;
    }
    if(a === 'lang-toggle'){
      I18N.set(I18N.lang === 'zh' ? 'en' : 'zh');
      return;
    }
    if(a.startsWith('lib-')){
      Library.onAction(a, t);
      return;
    }
    if(a.startsWith('ed-')){
      Editor.onAction(a, t);
      return;
    }
    Booth.onAction(a, t);
  });

  /* 输入分发 */
  document.addEventListener('input', e => {
    const t = e.target;
    if(!t || !t.id && !t.dataset) return;
    if((t.id && t.id.startsWith('ed-')) || t.dataset.edAdj || t.dataset.uid){
      Editor.onInput(e);
    } else {
      Booth.onInput(e);
    }
  });

  /* 变更分发 */
  document.addEventListener('change', e => {
    const t = e.target;
    if(t && t.id && t.id.startsWith('ed-')) Editor.onChange(e);
  });

  /* 非原生按钮的键盘操作 */
  document.addEventListener('keydown', e => {
    if(e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest('[role="button"][data-action]');
    if(!t) return;
    e.preventDefault();
    t.click();
  });

  /* 滚动时同步导航，并在离开照片条后释放相机 */
  let scrollTicking = false;
  function updateByScroll(){
    scrollTicking = false;
    const editor = $('#view-editor');
    const next = editor && editor.getBoundingClientRect().top <= 120 ? 'view-editor' : 'view-booth';
    if(next === activeSection) return;
    if(next === 'view-editor'){
      Booth.onLeave();
      Editor.enter();
    } else {
      Booth.resumeCamera();
    }
    markNav(next);
  }
  window.addEventListener('scroll', () => {
    if(scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(updateByScroll);
  }, { passive:true });

  /* 顶栏实际高度：供移动端吸顶预览、锚点滚动等计算使用 */
  const topnav = $('.topnav');
  function syncNavHeight(){
    if(topnav) document.documentElement.style.setProperty('--tn-h', topnav.offsetHeight + 'px');
  }
  if('ResizeObserver' in window && topnav) new ResizeObserver(syncNavHeight).observe(topnav);
  window.addEventListener('resize', syncNavHeight);
  document.addEventListener('filmlab:language', syncNavHeight);

  /* 初始化 */
  Booth.init();
  Editor.init();
  Library.init();
  Editor.enter();
  I18N.apply();
  // Deep-link/reload with ?theme=template: instagram.js set the tab before template-ui.js loaded,
  // so TemplateTheme.begin() was never called. Initialize it here after all scripts are available.
  var initialVe=document.getElementById('view-editor');
  if(window.TemplateTheme && initialVe && initialVe.dataset.edtheme==='template') TemplateTheme.begin();
  markNav('view-booth');
  syncNavHeight();
})();
