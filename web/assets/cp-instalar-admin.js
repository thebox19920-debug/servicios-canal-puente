(() => {
  const box = document.getElementById('instalar-admin');
  const button = document.getElementById('instalar-admin-boton');
  const status = document.getElementById('instalar-admin-estado');
  if (!box || !button || !status) return;

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (standalone) {
    box.hidden = true;
    return;
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/butaina/sw.js', { scope: '/butaina/' }).catch(() => {});
  }

  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    button.hidden = false;
    status.textContent = 'Tu móvil ya permite ponerlo: pulsa el botón dorado.';
  });

  button.addEventListener('click', async () => {
    if (!deferredPrompt) {
      status.textContent = 'Si no sale la ventana, sigue los pasos de abajo en Chrome.';
      return;
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    button.hidden = true;
    status.textContent =
      choice && choice.outcome === 'accepted'
        ? 'Hecho: busca «Administradora» en tu pantalla de inicio.'
        : 'No pasa nada: puedes ponerlo con los pasos de abajo.';
  });

  window.addEventListener('appinstalled', () => {
    button.hidden = true;
    status.textContent = 'Hecho: busca «Administradora» en tu pantalla de inicio.';
  });
})();
