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

/* iPad/iPhone keyboard: iOS scrolls the page to keep the text box in view and
   shrinks the viewport while the keyboard is up. Switch apps mid-typing and it
   often never puts either back, leaving Folio shifted up and squashed. So:
   close the keyboard when Folio goes to the background (what you typed stays),
   and whenever you're back — or done typing — snap any leftover shift back. */
(function () {
  var typing = function () {
    var a = document.activeElement;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
  };
  var settle = function () {
    if (typing()) return;
    if (window.scrollX || window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };
  window._folioSettle = settle;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      var a = document.activeElement;
      if (typing() && a && a.blur) a.blur();
    } else {
      settle(); setTimeout(settle, 120); setTimeout(settle, 400);
    }
  });
  window.addEventListener('pageshow', settle);
  document.addEventListener('focusout', function () { setTimeout(settle, 60); setTimeout(settle, 350); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { setTimeout(settle, 60); });
})();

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
         front, when its window is clicked back into (a desktop window that
         stays on screen never changes visibility), when the network returns,
         and every five minutes while it stays open. Only sw.js is fetched. */
      var last = 0;
      var check = function () {
        if (Date.now() - last < 5000) return;
        last = Date.now();
        if (reg && reg.update) reg.update().catch(function () {});
      };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
      window.addEventListener('focus', check);
      window.addEventListener('online', check);
      setInterval(check, 5 * 60 * 1000);
    }).catch(function (err) {
      console.warn('SW registration failed:', err);
    });
  });
}
