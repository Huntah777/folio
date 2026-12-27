/* BUILD is written by scripts/stamp.mjs on every `npm run build` — each deploy
   is a new service worker with its own cache. Don't edit it by hand. */
const BUILD = 'c5db398ed1';
const CACHE = 'folio-' + BUILD;
/* Libraries and fonts: megabytes that hardly ever change. Their cache is named
   after their contents, so it lives on through deploys that don't touch them
   (diagrams and PDFs too, once used) instead of downloading again each time. */
const STATIC_ID = '45456ef5d4';
const STATIC = 'folio-static-' + STATIC_ID;
const isStatic = (path) => path === '/vendor.js?v=45456ef5d4' || path.startsWith('/vendor/') || path.startsWith('/fonts/');

/* Caches used as cross-context storage rather than HTTP caching — a SW has no
   localStorage, so the sync token (needed to re-register a subscription with
   no window ever open) and the notification-delivery log both live here as
   synthetic Response bodies under a fixed key. Named separately from CACHE so
   the version-bump cleanup below doesn't sweep them. */
const AUTH_CACHE     = 'folio-auth';
const NOTIF_LOG_CACHE = 'folio-notif-log';
const AUTH_KEY      = '/__auth_token';
const NOTIF_LOG_KEY = '/__notif_log';
const NOTIF_LOG_MAX = 50;

const VAPID_PUBLIC_KEY = 'BMg79Dc4KgbVAa253omi5oER5VpB3ErcDnjaR5lgmIinGMVlUpe4-LUgfuQrTb9a3urAaLnDZgQ_vtE4OvVLcPA';
/* Duplicated from index.html on purpose — same reasoning as the buildSchedule
   mirror between the client and push-worker: a SW is its own script scope
   with no access to the page's globals. Keep both copies in sync by hand. */
function vapidKeyBytes() {
  const pad = VAPID_PUBLIC_KEY.length % 4;
  const b64 = (pad ? VAPID_PUBLIC_KEY + '='.repeat(4 - pad) : VAPID_PUBLIC_KEY)
    .replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function readAuthToken() {
  try {
    const cache = await caches.open(AUTH_CACHE);
    const res = await cache.match(AUTH_KEY);
    return res ? await res.text() : null;
  } catch { return null; }
}

async function logNotification(entry) {
  try {
    const cache = await caches.open(NOTIF_LOG_CACHE);
    const res = await cache.match(NOTIF_LOG_KEY);
    let log = [];
    if (res) { try { log = await res.json(); } catch {} }
    log.unshift(entry);
    if (log.length > NOTIF_LOG_MAX) log.length = NOTIF_LOG_MAX;
    await cache.put(NOTIF_LOG_KEY, new Response(JSON.stringify(log), {
      headers: { 'Content-Type': 'application/json' },
    }));
  } catch {}
}

const SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/folio-icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  /* the app, compiled ahead of time */
  '/app.js?v=c5db398ed1',
  '/app.css?v=c5db398ed1',
  '/boot.js?v=c5db398ed1',
];
const STATIC_SHELL = [
  '/vendor.js?v=45456ef5d4',
  '/fonts/manrope-latin.woff2',
  '/fonts/fraunces-latin.woff2',
  '/fonts/jetbrains-mono-latin.woff2',
];

self.addEventListener('install', (event) => {
  /* cache: 'reload' — fill the new cache from the network, never from the
     browser's HTTP cache, or a deploy could be cached with yesterday's files. */
  event.waitUntil(Promise.all([
    caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))),
    caches.open(STATIC).then(async (cache) => {
      const have = new Set((await cache.keys()).map((r) => { const u = new URL(r.url); return u.pathname + u.search; }));
      await cache.addAll(STATIC_SHELL.filter((u) => !have.has(u)).map((u) => new Request(u, { cache: 'reload' })));
    }),
  ]));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE && k !== STATIC && k !== AUTH_CACHE && k !== NOTIF_LOG_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept cross-origin requests
  if (url.origin !== self.location.origin) return;

  // API calls — never intercept, let them reach the network
  if (url.pathname.startsWith('/api/')) return;

  // The page itself (a few KB, and only a 304 when nothing changed) — network first, so a deploy shows up on the next open;
  // the cached copy is only the offline fallback. Its script URLs carry the
  // build id, so a fresh page always pulls the matching fresh scripts.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);   /* bad signal: fall back rather than hang */
        const resp = await fetch(request, { cache: 'no-cache', signal: ctrl.signal });
        clearTimeout(timer);
        if (resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => {});
        }
        return resp;
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  // Everything else (scripts, icons, vendor) — cache-first. The app's own
  // scripts are build-stamped (?v=…), so cache-first can't serve a stale one.
  event.respondWith((async () => {
    const cache = await caches.open(isStatic(url.pathname) ? STATIC : CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const resp = await fetch(request);
    if (resp.ok && resp.type === 'basic') { const copy = resp.clone(); event.waitUntil(cache.put(request, copy).catch(() => {})); }
    return resp;
  })());
});

// Prevents double-buzz when a local timer and a server push fire within 5 min of each other
const recentlyShown = new Map();
const DEDUPE_MS = 5 * 60_000;
function alreadyShown(tag) {
  const now = Date.now();
  for (const [k, t] of recentlyShown) if (now - t > DEDUPE_MS) recentlyShown.delete(k);
  if (recentlyShown.has(tag)) return true;
  recentlyShown.set(tag, now);
  return false;
}

// Single place that controls what every notification looks like
function swNotify(title, body, tag, renotify, extraOpts) {
  return self.registration.showNotification(title, {
    body:     body || '',
    icon:     '/icons/icon-192.png',
    badge:    '/icons/icon-192.png',
    tag:      tag || 'folio',
    renotify: !!renotify,
    vibrate:  [200, 100, 200],
    ...extraOpts,
  });
}

// Calendar meeting alerts — page posts SCHEDULE_NOTIFICATIONS with a timetable
const pendingTimers = new Map();

// Pomodoro phase-end alert — independent single timer so it never clobbers
// (or gets clobbered by) the meeting/salah schedule above
let pomodoroTimer = null;

self.addEventListener('message', (event) => {
  // Immediate display — used by the test button and any other instant notification path
  if (event.data?.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag } = event.data;
    swNotify(title, body || '', tag || 'folio-test', true);
    return;
  }

  if (event.data?.type === 'SCHEDULE_POMODORO') {
    if (pomodoroTimer) { clearTimeout(pomodoroTimer); pomodoroTimer = null; }
    const n = event.data.notification;
    if (!n) return;
    const delay = n.fireAt - Date.now();
    if (delay <= 0 || delay > 4 * 60 * 60 * 1000) return; // sanity cap: 4h
    pomodoroTimer = setTimeout(() => {
      if (!alreadyShown('pomodoro')) {
        swNotify(n.title, n.body, 'pomodoro', true, { data: { url: '/' } });
        logNotification({ id: 'pomodoro', title: n.title, body: n.body, firedAt: Date.now(), source: 'pomodoro' });
      }
      pomodoroTimer = null;
    }, delay);
    return;
  }

  if (event.data?.type !== 'SCHEDULE_NOTIFICATIONS') return;
  pendingTimers.forEach(t => clearTimeout(t));
  pendingTimers.clear();
  const now = Date.now();
  (event.data.notifications || []).forEach(({ id, title, body, fireAt, type, url }) => {
    const delay = fireAt - now;
    if (delay <= 0 || delay > 7 * 24 * 60 * 60 * 1000) return;
    /* same-origin path only, as for pushes — a study reminder opens Study */
    const link = typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : null;
    const timer = setTimeout(() => {
      if (!alreadyShown(id)) {
        swNotify(title, body, id, false, link ? { data: { type, url: link } } : undefined);
        logNotification({ id, title, body, firedAt: Date.now(), source: 'local' });
      }
      pendingTimers.delete(id);
    }, delay);
    pendingTimers.set(id, timer);
  });
});

// Push notifications (from background push-worker via Web Push)
self.addEventListener('push', (event) => {
  const d = event.data?.json() ?? {};
  const { title = 'Folio', body = '', id, type, prayer } = d;
  /* Only same-origin paths — a push payload must not be able to send a tap
     somewhere else. */
  const url = typeof d.url === 'string' && d.url.startsWith('/') && !d.url.startsWith('//') ? d.url : '/';
  const tag = id || type || title;
  const isDupe = alreadyShown(tag);

  const notify = isDupe
    ? Promise.resolve()
    : swNotify(title, body, tag, false, {
        data:    { type, prayer, url },
        vibrate: type === 'salah_athan' ? [200, 100, 200, 100, 200] : [200, 100, 200],
      });
  const logged = isDupe ? Promise.resolve() : logNotification({ id: tag, title, body, firedAt: Date.now(), source: 'push' });

  if (type === 'salah_athan') {
    event.waitUntil(
      Promise.all([
        notify,
        logged,
        self.clients.matchAll({ type: 'window', includeUncontrolled: true })
          .then(clients => clients.forEach(c => c.postMessage({ type: 'PLAY_ADHAN', prayer, title }))),
      ])
    );
  } else {
    event.waitUntil(Promise.all([notify, logged]));
  }
});

/* Fires when the browser silently rotates or invalidates a subscription (key
   rotation, storage eviction) — there's no other event for this, and it can
   happen with no window ever open, so the SW has to re-subscribe itself
   using the token mirrored into AUTH_CACHE (see mirrorTokenToSW in index.html). */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const token = await readAuthToken();
    if (!token) return;
    try {
      const newSub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyBytes(),
      });
      await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subscription: newSub.toJSON() }),
      });
      const old = event.oldSubscription;
      if (old) {
        fetch('/api/push', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ endpoint: old.endpoint }),
        }).catch(() => {});
      }
    } catch {}
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(async (list) => {
      if (!list.length) return clients.openWindow(url);
      /* A deep link (e.g. /?view=notes) has to move the open window there;
         plain reminders just bring the app forward as before. */
      if (url !== '/' && list[0].navigate) {
        try { await list[0].navigate(url); } catch {}
      }
      return list[0].focus();
    })
  );
});
