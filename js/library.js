/* ==================== FILMLAB · Device-local photo library ==================== */
window.Library = (function(){
  const $ = Util.$;
  const DB_NAME = 'filmlab-local-library';
  const STORE = 'photos';
  let dbPromise = null;
  let records = [];
  let objectUrls = [];
  let picker = null;
  let libraryScroll = 0, libraryScrollTimer = 0;
  try{ libraryScroll = Number(localStorage.getItem('filmlab-library-scroll-v1')) || 0; }catch(e){}

  function t(key, vars){ return I18N.t(key, vars); }

  function openDB(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if(!db.objectStoreNames.contains(STORE)){
          const store = db.createObjectStore(STORE, { keyPath:'id' });
          store.createIndex('createdAt', 'createdAt');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB unavailable'));
    });
    return dbPromise;
  }

  async function withStore(mode, action){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result;
      try{
        result = action(store);
      }catch(error){
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve(result && result.result !== undefined ? result.result : result);
      tx.onerror = () => reject(tx.error || new Error('Local library transaction failed'));
      tx.onabort = () => reject(tx.error || new Error('Local library transaction aborted'));
    });
  }

  async function listRecords(){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve((request.result || []).sort((a,b) => b.createdAt - a.createdAt));
      request.onerror = () => reject(request.error);
    });
  }

  async function getRecord(id){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  function makeId(){
    if(window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  async function dimensions(file){
    let bmp = null;
    try{
      bmp = await createImageBitmap(file);
      const size = { width:bmp.width, height:bmp.height };
      bmp.close();
      return size;
    }catch(error){
      return new Promise(resolve => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve({ width:img.naturalWidth, height:img.naturalHeight });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve({ width:0, height:0 });
        };
        img.src = url;
      });
    }
  }

  function formatTime(timestamp){
    try{
      return new Intl.DateTimeFormat(I18N.lang === 'zh' ? 'zh-CN' : 'en-US', {
        year:'numeric', month:'short', day:'numeric',
        hour:'2-digit', minute:'2-digit',
      }).format(new Date(timestamp));
    }catch(error){
      return new Date(timestamp).toLocaleString();
    }
  }

  function formatBytes(bytes){
    if(bytes < 1024) return `${bytes} B`;
    if(bytes < 1024*1024) return `${(bytes/1024).toFixed(0)} KB`;
    return `${(bytes/1024/1024).toFixed(1)} MB`;
  }

  function revokeUrls(){
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls = [];
  }

  function render(){
    const grid = $('#library-grid');
    const empty = $('#library-empty');
    if(!grid) return;
    revokeUrls();
    document.querySelectorAll('.library-count').forEach(b=>{
      b.textContent = records.length;
      b.hidden = records.length === 0;
    });
    empty.hidden = records.length > 0;
    grid.innerHTML = records.map(record => {
      const url = URL.createObjectURL(record.blob);
      objectUrls.push(url);
      const date = new Date(record.createdAt).toISOString();
      const dimensions = t('libraryDimension', { w:record.width || '?', h:record.height || '?' });
      const dimAttr = (record.width && record.height) ? ` width="${record.width}" height="${record.height}"` : '';
      return `<article class="library-card" data-library-id="${record.id}">
        <div class="library-thumb">
          <img src="${url}" alt="${Util.esc(record.name)}" loading="lazy"${dimAttr}>
        </div>
        <div class="library-card-body">
          <div class="library-name">${Util.esc(record.name)}</div>
          <div class="library-meta">
            <time datetime="${date}">${formatTime(record.createdAt)}</time>
            <span>${dimensions} · ${formatBytes(record.size)}</span>
          </div>
        </div>
        <div class="library-card-actions">
          ${picker ? `<button type="button" class="btn btn-sm btn-primary" data-action="lib-pick" data-id="${record.id}">${t('libraryPickTemplate')}</button>` : ''}
          <button type="button" class="btn btn-sm" data-action="lib-edit" data-id="${record.id}">${t('libraryEdit')}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="lib-booth" data-id="${record.id}">${t('libraryBooth')}</button>
          <button type="button" class="btn btn-sm library-delete" data-action="lib-delete" data-id="${record.id}" aria-label="${t('libraryDelete')} ${Util.esc(record.name)}">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>
          </button>
        </div>
      </article>`;
    }).join('');
  }

  async function refresh(){
    try{
      records = await listRecords();
    }catch(error){
      records = [];
    }
    render();
  }

  async function addFiles(files){
    const images = [...files].filter(file => file && file.type && file.type.startsWith('image/'));
    if(!images.length) return;
    let added = 0;
    try{
      const db = await openDB();
      for(const file of images){
        const size = await dimensions(file);
        const record = {
          id:makeId(),
          name:file.name || `photo-${Date.now()}.jpg`,
          type:file.type || 'image/jpeg',
          size:file.size || 0,
          width:size.width,
          height:size.height,
          createdAt:Date.now() + added,
          blob:file,
        };
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(record);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
        added++;
      }
      if(navigator.storage && navigator.storage.persist){
        navigator.storage.persist().catch(() => {});
      }
      await refresh();
      Util.toast(t('libraryAdded', { n:added }));
    }catch(error){
      Util.toast(t('libraryFailed'));
    }
  }

  function fileFromRecord(record){
    return new File([record.blob], record.name, { type:record.type || record.blob.type || 'image/jpeg' });
  }

  async function deleteRecord(id){
    try{
      await withStore('readwrite', store => store.delete(id));
      await refresh();
      Util.toast(t('libraryDeleted'));
    }catch(error){
      Util.toast(t('libraryFailed'));
    }
  }

  async function editRecord(id){
    const record = await getRecord(id);
    if(!record) return;
    const file = fileFromRecord(record);
    close(false);
    $('[data-action="nav-editor"]').click();
    await Editor.loadFile(file);
  }

  async function sendToBooth(id){
    const record = await getRecord(id);
    if(!record) return;
    const file = fileFromRecord(record);
    close(false);
    await Booth.addLibraryFile(file);
  }

  async function addBlob(blob, name, width, height){
    if(!blob) return null;
    try{
      const record = {
        id:makeId(), name:name || ('filmlab-' + makeId() + (blob.type === 'image/jpeg' ? '.jpg' : '.png')),
        type:blob.type || 'image/png', size:blob.size || 0,
        width:width || 0, height:height || 0, createdAt:Date.now(), blob:blob
      };
      await withStore('readwrite', store => store.put(record));
      await refresh();
      Util.toast(t('libraryAdded', { n:1 }));
      return record.id;
    }catch(error){ Util.toast(t('libraryFailed')); return null; }
  }

  function saveCanvas(cv, name, type, quality){
    return new Promise(resolve => cv.toBlob(blob => {
      if(!blob){ resolve(null); return; }
      addBlob(blob, name, cv.width, cv.height).then(resolve);
    }, type || 'image/png', quality));
  }

  function openDialog(){
    const dialog = $('#library-dialog');
    if(!dialog) return;
    const note = document.getElementById('library-pick-note'); if(note) note.hidden = !picker;
    refresh().then(function(){ requestAnimationFrame(function(){ const panel=dialog.querySelector('.library-panel'); if(panel) panel.scrollTop=libraryScroll; }); });
    if(!dialog.open) dialog.showModal();
  }

  function open(){
    picker = null;
    openDialog();
  }

  /* 模板页“从本地图库选择”：按选中槽位回调 File */
  function openPicker(callback){
    picker = typeof callback === 'function' ? callback : null;
    openDialog();
  }

  async function pickRecord(id){
    const record = await getRecord(id);
    if(!record || !picker) return;
    const cb = picker;
    const file = fileFromRecord(record);
    picker = null;
    close(false);
    try{ await cb(file); }catch(error){ console.error(error); }
  }

  function close(resumeCamera = true){
    const dialog = $('#library-dialog');
    if(dialog && dialog.open) dialog.close();
    picker = null;
    if(resumeCamera && window.Booth) Booth.resumeCamera();
  }

  function onAction(action, target){
    const id = target.dataset.id;
    if(action === 'lib-close'){
      close();
    } else if(action === 'lib-open'){
      open();
    } else if(action === 'lib-pick'){
      pickRecord(id);
    } else if(action === 'lib-edit'){
      editRecord(id);
    } else if(action === 'lib-booth'){
      sendToBooth(id);
    } else if(action === 'lib-delete'){
      close(false);
      Util.confirmModal(
        t('libraryDeleteTitle'),
        t('libraryDeleteText'),
        () => deleteRecord(id).then(open),
        open
      );
    }
  }

  function init(){
    const input = $('#library-file');
    if(input){
      input.addEventListener('change', e => {
        addFiles(e.target.files);
        e.target.value = '';
      });
    }
    const archiveAdd = $('#library-archive-add');
    if(archiveAdd) archiveAdd.addEventListener('click', () => {
      if(window.ArchivePicker && window.ArchivePicker.open) window.ArchivePicker.open({ mode:'add' });
    });
    const dialog = $('#library-dialog');
    if(dialog){
      const libraryPanel = dialog.querySelector('.library-panel');
      if(libraryPanel) libraryPanel.addEventListener('scroll', function(){ libraryScroll=libraryPanel.scrollTop; clearTimeout(libraryScrollTimer); libraryScrollTimer=setTimeout(function(){ try{ localStorage.setItem('filmlab-library-scroll-v1', String(libraryScroll)); }catch(e){} },120); }, {passive:true});
      dialog.addEventListener('click', e => {
        if(e.target === dialog) close();
      });
      dialog.addEventListener('cancel', e => {
        e.preventDefault();
        close();
      });
    }
    document.addEventListener('filmlab:language', render);
    refresh();
  }

  return { init, open, openPicker, close, onAction, refresh, addFiles, addBlob, saveCanvas };
})();
