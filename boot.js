/* Loaded first, from <head>. Kept as a file (not inline) so the CSP can forbid
   inline script. */

/* Catch the install prompt before anything else runs, or the event is missed. */
window._installPrompt = null;
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window._installPrompt = e;
  window.dispatchEvent(new Event('installpromptready'));
});
window.addEventListener('appinstalled', function () {
  window._installPrompt = null;
  window.dispatchEvent(new Event('appinstalled_done'));
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function (err) {
      console.warn('SW registration failed:', err);
    });
  });
}
