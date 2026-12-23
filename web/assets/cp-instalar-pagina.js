// Botón grande para añadir Canal Puente a la pantalla, solo si el navegador lo permite.
(function () {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    if (localStorage.getItem('cp-instalar-no')) return;
    const b = document.createElement('button');
    b.textContent = '📱 Añadir Canal Puente a mi pantalla';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:9999;background:#ffda8b;color:#002e2e;border:3px solid #002e2e;border-radius:999px;padding:16px 26px;font-size:20px;font-weight:800;box-shadow:0 8px 30px rgba(0,0,0,.45);cursor:pointer;max-width:94vw';
    b.onclick = async () => { b.remove(); deferred.prompt(); await deferred.userChoice; deferred = null; };
    const x = document.createElement('button');
    x.textContent = '✕'; x.setAttribute('aria-label', 'Cerrar');
    x.style.cssText = 'position:fixed;right:14px;bottom:86px;z-index:9999;background:#002e2e;color:#fff9e9;border:2px solid #ffda8b;border-radius:50%;width:44px;height:44px;font-size:20px;cursor:pointer';
    x.onclick = () => { localStorage.setItem('cp-instalar-no', '1'); b.remove(); x.remove(); };
    document.body.append(b, x);
  });
})();
