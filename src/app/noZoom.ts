// Blocca lo zoom dell'app (pizzico, Ctrl+rotella, gesti di Safari) perché sposta l'impaginazione.
export function disableZoom(): void {
  const stop = (e: Event) => e.preventDefault();
  // Safari iOS: gesti di pizzico.
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('gestureend', stop, { passive: false });
  // Desktop: Ctrl + rotella del mouse.
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) e.preventDefault();
    },
    { passive: false },
  );
  // Tastiera: Ctrl + / Ctrl - / Ctrl 0.
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key))
      e.preventDefault();
  });
}
