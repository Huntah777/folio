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

/* "Clear PWA cache & reload" lands on /?refresh=<time> so nothing can answer
   from an old cache; tidy the address bar afterwards. */
try {
  if (/[?&]refresh=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
} catch (e) {}

if ('serviceWorker' in navigator) {
  /* A new version takes over while the app is open (the service worker calls
     skipWaiting/claim). The first install also fires controllerchange, so only
     announce it when a worker was already in charge. The app shows a "Reload"
     banner on this event rather than reloading under the user's fingers. */
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; }
    window._folioUpdateReady = true;
    window.dispatchEvent(new Event('folio-update-ready'));
  });
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      /* An installed iPhone app usually resumes rather than reloading, so it
         never navigates — check for a new deploy whenever it comes back to the
         front, and every half hour while it stays open. */
      var check = function () { if (reg && reg.update) reg.update().catch(function () {}); };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(function (err) {
      console.warn('SW registration failed:', err);
    });
  });
}
