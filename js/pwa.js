/* FILMLAB PWA registration */
(function(){ if(!('serviceWorker' in navigator)) return; window.addEventListener('load', function(){ navigator.serviceWorker.register('./sw.js').catch(function(){}); }); })();

// install prompt
(function(){ let ev=null; window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); ev=e; let b=document.getElementById('pwa-install'); if(b) b.hidden=false; });
  document.addEventListener('click', function(e){ if(e.target && e.target.id==='pwa-install' && ev){ ev.prompt(); ev.userChoice.then(function(){ ev=null; e.target.hidden=true; }).catch(function(){}); } });
  window.addEventListener('appinstalled', function(){ let b=document.getElementById('pwa-install'); if(b) b.hidden=true; }); })();
