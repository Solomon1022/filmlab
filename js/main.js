/* ==================== Filmlab · 应用入口与导航 ==================== */
(function(){
  const $ = Util.$;
  const $$ = Util.$$;

  function showTop(id){
    ['view-home','view-booth','view-editor'].forEach(v => {
      $('#'+v).classList.toggle('active', v === id);
    });
    $$('.nav-btn').forEach(b => b.classList.toggle('sel', b.dataset.view === id));
    window.scrollTo(0, 0);
  }

  /* 点击分发 */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if(!t) return;
    const a = t.dataset.action;

    if(a.startsWith('nav-')){
      let id;
      if(a === 'nav-home') id = 'view-home';
      else if(a === 'nav-booth') id = 'view-booth';
      else id = 'view-editor';
      if(id !== 'view-booth') Booth.onLeave();
      if(id === 'view-booth') Booth.enter();
      if(id === 'view-editor') Editor.enter();
      showTop(id);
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
    if(t && t.id === 'ed-caption') Editor.onChange(e);
  });

  /* 初始化 */
  Booth.init();
  Editor.init();
  showTop('view-home');
})();
