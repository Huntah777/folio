/* Folio app source. Compiled to /app.js by `npm run build` (esbuild: JSX →
   React.createElement, nothing else changed). Edit this file, rebuild, and
   commit both — the page loads /app.js, so the strict CSP can forbid inline
   and eval'd script. */
const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext } = React;

/* ── utils ── */
const uid = () => Math.random().toString(36).slice(2,9);
/* Returns fid + all descendant folder IDs (used for nested-folder filtering) */
const getFolderDescIds = (fid, folders) => {
  const result = [fid];
  const add = id => folders.filter(f => f.parentId === id).forEach(f => { result.push(f.id); add(f.id); });
  add(fid);
  return result;
};
/* Build a tree from flat folder array; each node gets a `children` array */
const buildFolderTree = folders => {
  const byParent = {};
  folders.forEach(f => {
    const pid = f.parentId || null;
    if (!byParent[pid]) byParent[pid] = [];
    byParent[pid].push(f);
  });
  const build = pid => (byParent[pid] || []).map(f => ({...f, children: build(f.id)}));
  return build(null);
};
/* Flat sorted list for <select> pickers: [{id, name, depth}] */
const flattenFolderTree = (nodes, depth = 0) =>
  nodes.flatMap(n => [{id:n.id, name:n.name, depth, color:n.color, icon:n.icon}, ...flattenFolderTree(n.children, depth+1)]);

const FOLDER_COLORS = [
  {id:'slate',  hex:'#6B7280'},{id:'red',    hex:'#EF4444'},{id:'orange', hex:'#F97316'},
  {id:'amber',  hex:'#F59E0B'},{id:'green',  hex:'#22C55E'},{id:'teal',   hex:'#14B8A6'},
  {id:'sky',    hex:'#0EA5E9'},{id:'violet', hex:'#8B5CF6'},{id:'pink',   hex:'#EC4899'},
  {id:'rose',   hex:'#F43F5E'},
];
const FOLDER_ICON_OPTS = [
  {id:'none'},
  {id:'star',     d:'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'},
  {id:'heart',    d:'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'},
  {id:'home',     d:'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10'},
  {id:'work',     d:'M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2'},
  {id:'book',     d:'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'},
  {id:'code',     d:'M16 18l6-6-6-6M8 6l-6 6 6 6'},
  {id:'tag',      d:'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01'},
  {id:'zap',      d:'M13 2L3 14h9l-1 8 10-12h-9l1-8z'},
  {id:'globe',    d:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'},
  {id:'user',     d:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'},
  {id:'shield',   d:'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'},
  {id:'music',    d:'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'},
  {id:'lock',     d:'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4'},
  {id:'leaf',     d:'M17 8C8 10 5.9 16.17 3.82 22c3.22-1 6.37-2 9.18-4 2.97-2.1 5-5.71 5-9.5C18 7.82 17.5 7 17 8z'},
  {id:'flag',     d:'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7'},
];
const FolderIconSvg = ({color, iconId, size=20}) => {
  const {hex} = FOLDER_COLORS.find(c=>c.id===color) || FOLDER_COLORS[0];
  const ic = FOLDER_ICON_OPTS.find(i=>i.id===iconId);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={{flexShrink:0,display:'block'}}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill={hex}/>
      <path d="M2 5a2 2 0 0 1 2-2h5l2 3h11v1H2V5z" fill="rgba(255,255,255,0.18)"/>
      {ic?.d&&<g transform="translate(5.5,7.5) scale(0.54)" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={ic.d}/></g>}
    </svg>
  );
};
/* decode a URI-encoded [url:title|url] token part, tolerating older unencoded values already in storage */
const decodeUrlPart = s => { try { return decodeURIComponent(s); } catch { return s; } };
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
/* Weeks start on Monday everywhere. Weekday numbers stay Date.getDay() values
   (0 = Sunday); WEEK_ORDER is just the order they're shown in. */
const WEEK_ORDER = [1,2,3,4,5,6,0];
const monIdx = d => (d + 6) % 7;     /* getDay() → position in a Monday-first week */
/* Date.toLocaleDateString builds a new formatter on every call (~40 µs), and a
   screen of notes or tasks asks for hundreds. Same output, formatters reused.
   The UTC offset is part of the key so a change of time zone is picked up. */
for (const name of ['toLocaleDateString', 'toLocaleTimeString']) {
  const native = Date.prototype[name], made = new Map();
  Date.prototype[name] = function (locale, opts) {
    if (!opts || Number.isNaN(this.getTime()) || !(opts.weekday || opts.day || opts.month || opts.year || opts.hour || opts.minute)) return native.call(this, locale, opts);
    const key = `${locale}|${this.getTimezoneOffset()}|${JSON.stringify(opts)}`;
    let f = made.get(key);
    if (!f) { if (made.size > 200) made.clear(); made.set(key, f = new Intl.DateTimeFormat(locale, opts)); }
    return f.format(this);
  };
}
const fmtKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayKey = () => fmtKey(new Date());
const fmtBytes = n => {
  const b = Number(n) || 0;
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
  return (b / (1024 * 1024)).toFixed(1) + ' MB';
};
const parseKey = s => { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
/* "Today" / "Tomorrow" / "Sat 30 Aug" instead of 2026-08-30. A due date is
   read as a distance from now, so the raw ISO string makes you do the
   subtraction yourself on every row. Overdue is called out by name because
   it's the one case where the exact date matters less than the fact. */
/* Markdown source makes a poor preview: "# Title - point" is the syntax
   showing through, not the note. Strips the marks and collapses whitespace so
   a card shows the sentence you actually wrote. */
const notePreview = (body, len = 140) => (body || '')
  .replace(/```[\s\S]*?```/g, ' [code] ')
  .replace(/\[ink:[^\]]+\]/g, ' ✍︎ handwriting ')
  .replace(/\[(?:img|pdf):[^\]]+\]/g, ' ')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^\s{0,3}#{1,6}\s+/gm, '')
  .replace(/^\s{0,3}>\s?/gm, '')
  .replace(/^\s*[-*+]\s+\[[ xX]\]\s*/gm, '')
  .replace(/^\s*[-*+]\s+/gm, '')
  .replace(/^\s*\d+\.\s+/gm, '')
  .replace(/[*_~`]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, len);

const friendlyDate = key => {
  if (!key) return '';
  const diff = Math.round((parseKey(key) - parseKey(todayKey())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const d = parseKey(key);
  const withYear = d.getFullYear() !== new Date().getFullYear();
  return d.toLocaleDateString('en-GB', { weekday: diff > -7 && diff < 7 ? 'short' : undefined,
    day:'numeric', month:'short', ...(withYear ? { year:'numeric' } : {}) });
};

/* ── week helpers (Monday-start) — used by the Journal week view/nav ── */
/* Monday of the week containing `d`. Date.getDay() is 0=Sun..6=Sat, so Sunday
   needs a 6-day look-back rather than the usual `1 - day`. */
function mondayOf(d) {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
}
/* The Monday–Sunday range (as 'YYYY-MM-DD' keys) containing dateKey. */
function weekRangeKeys(dateKey) {
  const mon = mondayOf(parseKey(dateKey));
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return { startKey: fmtKey(mon), endKey: fmtKey(sun), mon, sun };
}
/* "This week" for the week containing today, otherwise a compact date range —
   collapsing the month/year when both ends share one, so it doesn't sprawl
   into "3 Mar 2025 – 9 Mar 2025" for the common case. */
function weekLabel(startKey, endKey) {
  if (startKey === weekRangeKeys(todayKey()).startKey) return 'This week';
  const s = parseKey(startKey), e = parseKey(endKey);
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  const sameYear  = s.getFullYear() === e.getFullYear();
  const dayOnly   = d => d.toLocaleDateString('en-GB', { day:'numeric' });
  const dayMonth  = d => d.toLocaleDateString('en-GB', { day:'numeric', month:'short' });
  const full      = d => d.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  if (sameMonth) return `${dayOnly(s)}–${full(e)}`;
  if (sameYear)  return `${dayMonth(s)} – ${full(e)}`;
  return `${full(s)} – ${full(e)}`;
}

/* Parses a typed DD/MM/YYYY (day first, matching the en-GB formatting used
   throughout the app) into a Date, or null if it isn't one. Separator is
   flexible (/, -, or .) and day/month accept one or two digits, but the
   rollover check is what actually matters: `new Date(1999,1,30)` doesn't
   throw, it silently becomes March 2nd, which would otherwise send someone
   who mistypes a date to a different day than the one they typed. */
function parseTypedDateDMY(str) {
  const m = String(str).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]);
  let y = Number(m[3]);
  if (m[3].length === 2) y += y < 50 ? 2000 : 1900; // '99' -> 1999, '25' -> 2025
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

/* ── security ── */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; /* 2 MB per uploaded image */
const MAX_PDF_BYTES   = 25 * 1024 * 1024; /* 25 MB per PDF — matches /api/files */
/* Extracted text lands in the note body, which syncs inside the 5 MB state
   blob shared by the entire app. A long book would swallow that budget on its
   own, so the extraction is truncated and the note says so. */
const MAX_PDF_TEXT    = 200 * 1024;
const safeHttpUrl = url => {
  if (!url || typeof url !== 'string') return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch { return null; }
};
const safeImageSrc = src => {
  if (!src || typeof src !== 'string') return null;
  const s = src.trim();
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(s)) return s;
  return safeHttpUrl(s);
};
/* A CSS url() for an image: only http(s) or data:image, with anything that
   could close the quoted string escaped. null when the address isn't usable. */
const cssUrl = src => {
  const s = safeImageSrc(src);
  return s ? `url("${s.replace(/["\\\n\r]/g, encodeURIComponent)}")` : null;
};
/* Links typed by hand ("example.com") get https:// rather than being refused;
   anything that isn't http(s) after that — javascript:, data:… — is dropped. */
const safeTypedUrl = url => {
  if (!url || typeof url !== 'string' || !url.trim()) return null;
  const u = url.trim();
  return safeHttpUrl(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u.replace(/^\/+/, ''));
};

/* ── markdown renderer ── */
function escH(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function inlineMd(raw) {
  let s = escH(raw);
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
  s = s.replace(/\*([^\s*\n][^*\n]*?)\*/g, '<em>$1</em>');
  s = s.replace(/_([^\s_\n][^_\n]*?)_/g, '<em>$1</em>');
  s = s.replace(/~~(.+?)~~/g, '<del>$1</del>');
  return s;
}
function renderMd(text) {
  if (!text || !text.trim()) return '';
  const lines = text.split('\n');
  const out = []; let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (/^### /.test(ln)) { out.push('<h3 class="md-h3">'+inlineMd(ln.slice(4))+'</h3>'); i++; continue; }
    if (/^## /.test(ln))  { out.push('<h2 class="md-h2">'+inlineMd(ln.slice(3))+'</h2>'); i++; continue; }
    if (/^# /.test(ln))   { out.push('<h1 class="md-h1">'+inlineMd(ln.slice(2))+'</h1>'); i++; continue; }
    if (/^---+\s*$/.test(ln)) { out.push('<hr class="md-hr">'); i++; continue; }
    if (/^> /.test(ln)) { out.push('<blockquote class="md-quote">'+inlineMd(ln.slice(2))+'</blockquote>'); i++; continue; }
    if (/^\s*[-*] /.test(ln)) {
      out.push('<ul class="md-ul">');
      while (i < lines.length && /^\s*[-*] /.test(lines[i])) {
        const lm = lines[i].match(/^(\s*)[-*] (\[x\] |\[ \] )?(.*)/i);
        if (!lm) { i++; break; }
        const depth = Math.floor(lm[1].length / 2);
        const isDone = lm[2] && /x/i.test(lm[2]);
        const isTodo = !!lm[2];
        const body = inlineMd(lm[3]);
        if (isTodo) {
          out.push(`<li class="md-todo" style="padding-left:${depth*16}px"><span class="tick${isDone?' on':''}" style="flex-shrink:0;margin-top:3px">${isDone?'<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':''}</span><span style="${isDone?'text-decoration:line-through;color:var(--text-muted)':'color:var(--text-quaternary)'}">${body}</span></li>`);
        } else {
          out.push(`<li class="md-li" style="padding-left:${depth*16}px"><span class="md-bullet">●</span><span>${body}</span></li>`);
        }
        i++;
      }
      out.push('</ul>');
      continue;
    }
    if (!ln.trim()) { out.push('<div class="md-gap"></div>'); i++; continue; }
    out.push('<p class="md-p">'+inlineMd(ln)+'</p>');
    i++;
  }
  return out.join('');
}

/* ── push notification constants ── */
const VAPID_PUBLIC_KEY  = 'BMg79Dc4KgbVAa253omi5oER5VpB3ErcDnjaR5lgmIinGMVlUpe4-LUgfuQrTb9a3urAaLnDZgQ_vtE4OvVLcPA';

function vapidKeyBytes() {
  const pad = VAPID_PUBLIC_KEY.length % 4;
  const b64 = (pad ? VAPID_PUBLIC_KEY + '='.repeat(4 - pad) : VAPID_PUBLIC_KEY)
    .replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/* A service worker has no localStorage, but it needs the sync token to
   re-register a subscription from `pushsubscriptionchange` — which can fire
   with no window ever open. CacheStorage is the one thing both contexts can
   read/write, so the token is mirrored there any time it changes, plus once
   on every app launch to back-fill devices that connected before this
   existed. Mirror of AUTH_CACHE/AUTH_KEY in sw.js — keep both in sync. */
const AUTH_CACHE = 'folio-auth';
const AUTH_KEY   = '/__auth_token';
async function mirrorTokenToSW(token) {
  try {
    const cache = await caches.open(AUTH_CACHE);
    if (token) await cache.put(AUTH_KEY, new Response(token));
    else await cache.delete(AUTH_KEY);
  } catch {}
}

/* Written by sw.js every time it actually fires a notification (push or
   local timer) — read-only from this side. A CacheStorage entry rather than
   anything server-side because it needs to capture notifications delivered
   with no window open, and it's purely a per-device diagnostic, not data
   worth syncing. Mirror of NOTIF_LOG_CACHE/NOTIF_LOG_KEY in sw.js. */
const NOTIF_LOG_CACHE = 'folio-notif-log';
const NOTIF_LOG_KEY   = '/__notif_log';
async function readNotificationLog() {
  try {
    const cache = await caches.open(NOTIF_LOG_CACHE);
    const res = await cache.match(NOTIF_LOG_KEY);
    return res ? await res.json() : [];
  } catch { return []; }
}

/* ── notification scheduling (meetings + salah unified) ──
   This builds the LOCAL, in-page schedule only: the service worker's setTimeout
   timers, which fire while the app is actually open and give sub-minute
   accuracy. Background delivery is not driven from here — the cron Worker
   re-derives the same plan from the synced state row every minute (see
   push-worker/src/index.js) so notifications keep arriving on every device
   even when the app hasn't been opened for weeks. The two produce identical
   notification ids on purpose, so a locally-timed alert and a pushed one
   collapse onto the same tag instead of buzzing twice. */
async function buildSchedule(meetings, salah) {
  const now = Date.now();
  const checkDays = Array.from({ length: 14 }, (_, i) => new Date(now + i * 86400000));
  const OFFSETS = [[15, '15 min'], [5, '5 min']];

  // Build a flat event list — meetings and salah treated identically
  const events = [];

  for (const m of meetings) {
    const [h, min] = (m.time || '00:00').split(':').map(Number);
    for (const day of checkDays) {
      if (!occursOnDay(m, day)) continue;
      const dt = new Date(day); dt.setHours(h, min, 0, 0);
      events.push({ id: `meeting-${m.id}-${fmtKey(day)}`, title: m.title, sub: m.attendees || '', at: dt.getTime(), type: 'meeting' });
    }
  }

  /* salah.notify === false mutes prayer alerts while the times stay on screen. */
  if (salah?.enabled && salah.lat != null && salah.notify !== false) {
    /* The 14-day window spans at most two months, so this is one or two
       requests — and normally zero, since the month is already cached. It used
       to be 14 separate per-day calls every time the schedule was rebuilt. */
    const months = [...new Set(checkDays.map(d => fmtKey(d).slice(0, 7)))];
    const loaded = await Promise.all(
      months.map(mKey => loadSalahMonth(`${mKey}-01`, salah).catch(() => null))
    );
    const days = Object.assign({}, ...loaded.map(r => r?.days || {}));
    checkDays.forEach((day) => {
      const pt = salahDayFrom(days, fmtKey(day), salah); if (!pt) return;
      for (const p of PRAYER_NAMES) {
        if (salah.prayers?.[p] === false) continue;
        const t = pt[p]; if (!t || t === '--:--') continue;
        const [h, min] = t.split(':').map(Number);
        const dt = new Date(day); dt.setHours(h, min, 0, 0);
        events.push({ id: `salah-${p}-${fmtKey(day)}`, title: PRAYER_LABELS[p], sub: '', at: dt.getTime(), type: 'salah', prayer: p });
      }
    });
  }

  // Single loop: reminders + at-time for every event
  const notifications = [];
  for (const evt of events) {
    for (const [offset, label] of OFFSETS) {
      const fireAt = evt.at - offset * 60 * 1000;
      if (fireAt > now) notifications.push({
        id: `${evt.id}-${offset}`,
        title: evt.title,
        body: `In ${label}${evt.sub ? ' · ' + evt.sub : ''}`,
        fireAt, type: evt.type,
        ...(evt.prayer ? { prayer: evt.prayer } : {}),
      });
    }
    if (evt.at > now) notifications.push({
      id: `${evt.id}-0`,
      title: evt.title,
      body: evt.type === 'salah' ? 'Prayer time' : `Starting now${evt.sub ? ' · ' + evt.sub : ''}`,
      fireAt: evt.at,
      type: evt.type === 'salah' ? 'salah_athan' : 'meeting',
      ...(evt.prayer ? { prayer: evt.prayer } : {}),
    });
  }

  return notifications;
}

/* True if an existing subscription was created under the VAPID key this build
   still uses. A subscription tied to a stale key (e.g. the key was rotated
   server-side) otherwise just sits there looking healthy while every push to
   it silently fails — there's no browser-side error for that. */
function subMatchesVapidKey(sub) {
  const key = sub?.options?.applicationServerKey;
  if (!key) return false;
  const a = new Uint8Array(key);
  const b = vapidKeyBytes();
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/* Registers this device's push subscription with the server. Registration is
   ALL the client does now — the server derives what to send. Re-running this
   is cheap and also refreshes `updated_at`, which is the liveness signal the
   worker's stale-subscription cleanup relies on, so a device that's genuinely
   in use is never garbage-collected. */
async function registerPush() {
  try {
    const token = localStorage.getItem('folio_token');
    if (!token || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !subMatchesVapidKey(sub)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyBytes(),
      });
    }
    const res = await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function activatePush() {
  return registerPush();
}

/* >>> study-notify — keep this block IDENTICAL in src/app.jsx and
   push-worker/src/index.js (tests/study-notify.test.mjs checks they match).
   What study reminders to send today: lessons and flashcards due a revision,
   and courses whose end date (or aim) is close. Pure: `today` is the user's
   YYYY-MM-DD and keyOf(ms) turns a timestamp into theirs, so the app and the
   push Worker agree to the letter — same ids, so a locally timed alert and a
   pushed one collapse onto one notification. The caller decides the time. */
const STUDY_NOTIFY_DEFAULT = { on: true, time: '09:00', revise: true, deadlines: true };
const STUDY_REVISE_GAPS = [1, 3, 7, 14, 30];         /* = LESSON_REVISE_DAYS in the app */
const STUDY_DEADLINE_DAYS = [14, 7, 3, 1, 0, -1];   /* days to go when a course gets a reminder */
function studyNotifyConfig(state) {
  const cfg = { ...STUDY_NOTIFY_DEFAULT, ...((state && state.studyNotify) || {}) };
  if (!/^\d{2}:\d{2}$/.test(cfg.time || '')) cfg.time = STUDY_NOTIFY_DEFAULT.time;
  return cfg;
}
function studyNotifications(state, today, keyOf) {
  const cfg = studyNotifyConfig(state);
  if (!cfg.on) return [];
  const DAY = 86400000;
  const kMs = k => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  const addK = (k, n) => new Date(kMs(k) + n * DAY).toISOString().slice(0, 10);
  const diff = (a, b) => Math.round((kMs(b) - kMs(a)) / DAY);
  const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const isKey = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '');
  const courses = (state && state.courses) || [];
  const cards = (state && state.flashcards) || [];
  const out = [];

  if (cfg.revise) {
    /* lessons with flashcards are revised through their cards instead */
    const withCards = new Set(cards.filter(c => c.lessonId).map(c => c.lessonId));
    const lessons = [];
    for (const c of courses) for (const m of c.modules || []) for (const l of m.lessons || []) {
      if (!l.done || withCards.has(l.id) || (!l.doneAt && !l.lastRevised)) continue;
      const n = Number(l.revisions) || 0;
      if (n >= STUDY_REVISE_GAPS.length) continue;
      const base = keyOf(l.lastRevised || l.doneAt);
      let due = addK(base, STUDY_REVISE_GAPS[n]);
      if (isKey(c.endDate)) {
        const last = addK(c.endDate, -1);
        if (due > last && base < last) due = addK(base, Math.max(1, Math.ceil(diff(base, last) / 2)));
      }
      if (due <= today) lessons.push(l.title || 'Untitled lesson');
    }
    const dueCards = cards.filter(c =>
      (c.srs ? keyOf(Number(c.srs.due) || 0) : addK(keyOf(Number(c.created) || 0), 1)) <= today).length;
    if (lessons.length || dueCards) {
      const parts = [];
      if (lessons.length) parts.push(`${pl(lessons.length, 'lesson')} to revise: ${lessons.slice(0, 2).join(', ')}${lessons.length > 2 ? ` +${lessons.length - 2} more` : ''}`);
      if (dueCards) parts.push(`${pl(dueCards, 'flashcard')} due`);
      out.push({ id: `study-revise-${today}`, title: 'Time to revise', body: parts.join(' · '), url: '/?view=student' });
    }
  }

  if (cfg.deadlines) for (const c of courses) {
    if (c.status === 'completed' || c.status === 'paused') continue;
    const flex = c.timing === 'flex' && isKey(c.aimDate);
    const end = isKey(c.endDate) ? c.endDate : flex ? c.aimDate : '';
    if (!end) continue;
    const all = (c.modules || []).flatMap(m => m.lessons || []);
    const left = all.filter(l => !l.done).length;
    if (!left) continue;
    const days = diff(today, end);
    if (!STUDY_DEADLINE_DAYS.includes(days)) continue;
    const name = c.title || 'Your course';
    const title = days < 0 ? `${name} ${flex ? 'passed its aim' : 'was due'} yesterday`
      : flex ? `${name}: ${days === 0 ? 'your aim is today' : days === 1 ? 'your aim is tomorrow' : `${days} days to your aim`}`
      : `${name} ends ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}`;
    let body = days < 0
      ? `${pl(left, 'lesson')} left — keep going, or move ${flex ? 'your aim' : 'the end date'} in the course.`
      : `${pl(left, 'lesson')} left — ${days === 0 ? (left === 1 ? 'finish it today' : 'all of them today') : `about ${pl(Math.ceil(left / (days + 1)), 'lesson')} a day`}`;
    /* behind the even pace from the start date? (same rule as the course page) */
    const start = String(c.startDate || '').slice(0, 10);
    if (days >= 0 && isKey(start) && start <= today) {
      const span = diff(start, end) + 1, dayN = Math.min(span, diff(start, today) + 1);
      const byYesterday = Math.ceil(all.length * (dayN - 1) / span - 1e-9);
      const done = all.length - left;
      if (span >= 1 && done < byYesterday) body += ` · ${pl(byYesterday - done, 'lesson')} behind schedule`;
    }
    out.push({ id: `study-course-${c.id}-${today}`, title, body, url: `/?view=student&course=${encodeURIComponent(c.id)}` });
  }
  return out;
}
/* <<< study-notify */

/* Today's study reminders for this device's local timers (the push Worker
   sends the same ones, same ids, when the app isn't open). */
function studyScheduleLocal(state) {
  const [hh, mm] = studyNotifyConfig(state).time.split(':').map(Number);
  const at = new Date(); at.setHours(hh, mm, 0, 0);
  return studyNotifications(state, fmtKey(new Date()), ms => fmtKey(new Date(ms)))
    .map(n => ({ ...n, fireAt: at.getTime(), type: 'study' }));
}

async function scheduleNotifications(state) {
  /* Local timers for while the page is open… */
  if (('Notification' in window) && Notification.permission === 'granted' && navigator.serviceWorker?.controller) {
    const now = Date.now();
    const schedule = [...await buildSchedule(state?.meetings || [], state?.salah),
      ...studyScheduleLocal(state).filter(n => n.fireAt > now)];
    navigator.serviceWorker.controller.postMessage({ type: 'SCHEDULE_NOTIFICATIONS', notifications: schedule });
  }
  /* …and make sure the server still knows about this device. */
  registerPush();
}

/* Routes an immediate notification through the SW so it works on iOS PWA where
   new Notification() is blocked and the controller may be null on first load. */
async function showNotificationViaSW(title, body, tag) {
  const ctrl = navigator.serviceWorker?.controller;
  const t = tag || 'folio';
  if (ctrl) {
    ctrl.postMessage({ type: 'SHOW_NOTIFICATION', title, body: body || '', tag: t });
    return true;
  }
  const reg = await navigator.serviceWorker?.ready.catch(() => null);
  if (!reg?.showNotification) return false;
  await reg.showNotification(title, {
    body: body || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
    tag: t, renotify: true, vibrate: [200, 100, 200],
  });
  return true;
}

/* ── storage + sync ── */
const STORE     = 'folio_v1';
const TOKEN_KEY = 'folio_token';
const SYNC_META_KEY = 'folio_sync_meta';
const ENDPOINT  = '/api/state';
/* Upper bound on how long a {lazy:true} update (see App's update) may sit
   unsynced. localStorage has it immediately either way. */
const LAZY_SAVE_MS = 20000;

/* The server merges every PUT into the stored blob (functions/api/state.js), so
   a save can no longer clobber another device's concurrent edit. This client
   still merges too — on load, to reconcile the offline cache against remote. */
/* Cloudflare marks a tag weak (W/"…") when it compresses the response. */
const etagOf = r => (r.headers.get('ETag') || '').replace(/^W\//, '') || null;
const Sync = {
  _etag: null,       /* last seen server version, for conditional GETs */
  _base: null,       /* the state the server is known to hold — saves send only what differs */
  /* Survives a restart: which server version this device's copy matches, and
     whether it holds edits the server hasn't confirmed. Unknown counts as
     unconfirmed, so the first start pushes everything once. */
  _dirty: true,
  restore() {
    try { const m = JSON.parse(localStorage.getItem(SYNC_META_KEY) || 'null'); if (m) { this._etag = m.etag || null; this._dirty = m.dirty !== false; } } catch {}
  },
  _remember(etag) { try { localStorage.setItem(SYNC_META_KEY, JSON.stringify({ etag, dirty:this._dirty })); } catch {} },
  markDirty() { if (!this._dirty) { this._dirty = true; this._remember(this._etag); } },
  /* Only claim a version once the copy that matches it is safely stored: with
     storage full, the next start must download rather than trust an old copy. */
  commit({ clean = false } = {}) {
    if (clean) this._dirty = false;
    this._remember(Cache.flush() ? this._etag : null);
  },
  getToken() { try { const t = localStorage.getItem(TOKEN_KEY); return t ? t.trim() : null; } catch { return null; } },
  /* Changing the token can point at a different store, so drop the cached
     version with it — otherwise a stale If-None-Match could draw a 304 for
     state this client has never actually seen. */
  setToken(t) {
    this._etag = null; this._base = null; this._dirty = true;
    try { localStorage.removeItem(SYNC_META_KEY); } catch {}
    try { const v = t ? String(t).trim() : ''; v ? localStorage.setItem(TOKEN_KEY,v) : localStorage.removeItem(TOKEN_KEY); mirrorTokenToSW(v || null); } catch {}
  },
  configured() { return !!this.getToken(); },
  /* Returns null when the server reports the state is unchanged (304), so a
     foreground wake on an idle account costs one tiny request instead of
     re-downloading (and re-applying) megabytes of notes on mobile data. */
  async load({ conditional = false } = {}) {
    const token = this.getToken();
    if (!token) throw new Error('NO_TOKEN');
    const headers = { Authorization:`Bearer ${token}` };
    if (conditional && this._etag) headers['If-None-Match'] = this._etag;
    const r = await fetch(ENDPOINT, { headers, cache: 'no-store' });
    if (r.status === 401) throw new Error('UNAUTHORIZED');
    if (r.status === 304) return null;
    if (!r.ok) throw new Error(`HTTP_${r.status}`);
    const data = await r.json();
    this._etag = etagOf(r);
    return data;
  },
  /* Sends what changed since the server last confirmed (everything when that
     isn't known, or with `full`); the server merges it in. wantMerged asks the server to echo the merged blob back. Worth it on an
     explicit sync (it folds in whatever another device wrote without a second
     round-trip); wasteful on the routine debounced save, which would otherwise
     re-download every note-with-image on every keystroke pause. */
  async save(state, opts={}) {
    const token = this.getToken();
    if (!token) throw new Error('NO_TOKEN');
    const partial = !opts.full && !!this._base;
    const changes = partial ? syncDelta(this._base, state) : state;
    if (partial && !opts.wantMerged && !Object.keys(changes).length) { this._base = state; return {}; }
    const body = JSON.stringify(changes);
    const have = (this._etag || '').match(/^"v(\d+)"$/)?.[1];
    const url = ENDPOINT + (opts.wantMerged ? '?return=merged' + (have ? '&have=' + have : '') : '');
    const r = await fetch(url, {
      method: 'PUT',
      headers: { Authorization:`Bearer ${token}`, 'Content-Type':'application/json' },
      body,
      /* browsers refuse a keepalive body over 64 KB outright */
      ...(opts.keepalive && new Blob([body]).size < 60000 ? { keepalive: true } : {}),
    });
    if (r.status === 401) throw new Error('UNAUTHORIZED');
    if (!r.ok) throw new Error(`HTTP_${r.status}`);
    const out = await r.json().catch(()=>({}));
    this._base = state;
    /* The new version is one this device has fully seen only if nobody else
       wrote in between (or the merged result came back with it); otherwise keep
       the old one, so the next check fetches what the other device did. */
    const etag = etagOf(r);
    if (etag && (out?.data || (out?.prev_updated_at != null && this._etag === `"v${out.prev_updated_at}"`))) this._etag = etag;
    return out;
  },
  /* After merging a downloaded state: what the server holds is `remote`, so
     only items it lacks or has differently still need sending. */
  rebase(merged, remote) {
    const same = (a, b) => a === b || (a !== undefined && JSON.stringify(a) === JSON.stringify(b));
    const base = {};
    for (const [k, v] of Object.entries(merged)) {
      if (syncsById(k, v) && Array.isArray(remote?.[k])) {
        const theirs = new Map(remote[k].map(x => [syncItemId(x), x]));
        base[k] = v.filter(x => same(x, theirs.get(syncItemId(x))));
      } else if (same(v, remote?.[k])) base[k] = v;
    }
    this._base = base;
    return Object.keys(syncDelta(base, merged)).some(k => k !== 'ui' && remote?.[k] !== undefined);
  },
};
/* The server merges these item by item, so a save can carry just the items
   that changed; anything else is sent whole when it changes. State is never
   edited in place, so "changed" is simply "not the same object". */
const syncItemId = x => x?.id ?? x?.tag;
const syncsById = (k, v) => Array.isArray(v) && (TOMBSTONE_COLLECTIONS.includes(k) || k.endsWith('Deleted') || k === 'folders');
function syncDelta(base, next) {
  const out = {};
  for (const [k, v] of Object.entries(next)) {
    if (v === base[k]) continue;
    if (syncsById(k, v) && Array.isArray(base[k])) {
      const had = new Map(base[k].map(x => [syncItemId(x), x]));
      const changed = v.filter(x => had.get(syncItemId(x)) !== x);
      if (changed.length) out[k] = changed;
    } else out[k] = v;
  }
  return out;
}

/* This device's copy. Turning everything into text and storing it takes long
   enough to feel while typing once there's a lot of it, so edits go through
   later(): stored at once while that's quick, otherwise just after the edit
   and spaced out during a burst (by how long a write takes) — and always
   before the page is hidden or closed. */
const Cache = {
  _next: null, _timer: null, _last: -Infinity, _cost: 0, _took: 0, _ok: true,
  read() { this.flush(); try { const v=localStorage.getItem(STORE); return v?JSON.parse(v):null; } catch { return null; } },
  write(s) {
    clearTimeout(this._timer); this._timer = null; this._next = null;
    const t0 = performance.now();
    try { localStorage.setItem(STORE,JSON.stringify(s)); this._ok = true; } catch { this._ok = false; }
    this._last = performance.now();
    const took = this._last - t0;
    this._cost = Math.min(took, this._took); this._took = took;   /* one slow write is a hiccup, two is a lot of data */
    return this._ok;
  },
  later(s) {
    this._next = s;
    if (this._timer) return;
    if (this._cost < 8) { this.write(s); return; }   /* a small copy: nothing to gain by waiting */
    const gap = Math.min(1500, this._cost * 20);
    this._timer = setTimeout(() => this.flush(), Math.max(0, this._last + gap - performance.now()));
  },
  /* false when the last write failed (storage full) */
  flush() { return this._next ? this.write(this._next) : this._ok; },
  drop() { clearTimeout(this._timer); this._timer = null; this._next = null; },
};
window.addEventListener('pagehide', () => Cache.flush());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Cache.flush(); });
Sync.restore();

/* ── binary attachments (R2 via /api/files) ──
   Notes carry only { id, key, name, size, type } — the bytes live in R2 and
   never enter the synced state blob. Downloads are fetched with the sync
   token and handed to the viewer as a blob: URL, because an <iframe>/<embed>
   src cannot carry an Authorization header. */
const Files = {
  _urls: new Map(),   /* key → blob: URL, so re-opening a note doesn't refetch */

  async upload(file) {
    const token = Sync.getToken();
    if (!token) throw new Error('NO_TOKEN');
    const r = await fetch('/api/files', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': file.type || 'application/pdf',
        'X-File-Name': encodeURIComponent(file.name || 'document.pdf'),
      },
      body: file,
    });
    if (r.status === 401) throw new Error('UNAUTHORIZED');
    if (r.status === 501) throw new Error('NO_BUCKET');
    if (!r.ok) {
      const msg = await r.json().then(d => d.error).catch(() => null);
      throw new Error(msg || `HTTP_${r.status}`);
    }
    return r.json();
  },

  /* Returns a blob: URL for the stored object, cached per key. */
  async url(key) {
    if (this._urls.has(key)) return this._urls.get(key);
    const token = Sync.getToken();
    if (!token) throw new Error('NO_TOKEN');
    const id = String(key).replace(/^f\//, '');
    const r = await fetch(`/api/files/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) throw new Error('UNAUTHORIZED');
    if (!r.ok) throw new Error(`HTTP_${r.status}`);
    const url = URL.createObjectURL(await r.blob());
    this._urls.set(key, url);
    return url;
  },

  async remove(key) {
    const token = Sync.getToken();
    if (!token || !key) return;
    const id = String(key).replace(/^f\//, '');
    const cached = this._urls.get(key);
    if (cached) { URL.revokeObjectURL(cached); this._urls.delete(key); }
    try {
      await fetch(`/api/files/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    } catch {}
  },
};

/* ── note images (screenshots, photos) ──
   Pasted or picked images are downscaled and re-encoded (WebP, sharp enough
   for code screenshots) and, when sync is set up, stored in R2 like PDFs, so
   the synced state blob (5 MB for everything) only carries a small record.
   Without sync — or if storage isn't set up — they fall back to an inline
   data: URL, as before. */
const NOTE_IMG_MAX_DIM = 2000;
async function compressImage(file) {
  if (file.type === 'image/gif') return file;           /* keep animation */
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, NOTE_IMG_MAX_DIM / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const toBlob = (type, q) => new Promise(r => c.toBlob(r, type, q));
  let blob = await toBlob('image/webp', 0.92);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.9);  /* older Safari can't encode WebP */
  if (!blob || (scale === 1 && blob.size >= file.size && /^image\/(png|jpeg|webp)$/.test(file.type))) return file;
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], (file.name || 'image').replace(/\.[^.]+$/, '') + '.' + ext, { type:blob.type });
}
const readDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
async function storeNoteImage(file) {
  const small = await compressImage(file);
  const rec = { id:uid(), alt:file.name && !/^image\.\w+$/.test(file.name) ? file.name : 'Screenshot', caption:'' };
  if (Sync.getToken()) {
    try { const meta = await Files.upload(small); return { ...rec, key:meta.key, size:meta.size }; }
    catch { /* fall back to inline below */ }
  }
  if (small.size > MAX_IMAGE_BYTES) throw new Error(`Image too large — max ${fmtBytes(MAX_IMAGE_BYTES)} without sync`);
  return { ...rec, src:await readDataUrl(small) };
}
/* An image record is either { src: data:/https: } (inline) or { key } (R2). */
function NoteImg({ img, style }) {
  const [src, setSrc] = useState(() => img.key ? (Files._urls.get(img.key) || null) : safeImageSrc(img.src));
  const [err, setErr] = useState(false);
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!img.key) { setSrc(safeImageSrc(img.src)); return; }
    let dead = false; setErr(false);
    Files.url(img.key).then(u => { if (!dead) setSrc(u); }).catch(() => { if (!dead) setErr(true); });
    return () => { dead = true; };
  }, [img.key, img.src]);
  if (err) return <div style={{ padding:'18px 14px', fontSize:12, color:'var(--text-muted)' }}>Image unavailable — check your connection</div>;
  if (!src) return <div style={{ padding:'18px 14px', fontSize:12, color:'var(--text-muted)' }}>Loading image…</div>;
  return <img src={src} alt={img.alt || ''} onClick={() => setBig(v => !v)} title={big ? 'Click to shrink' : 'Click to enlarge'}
    style={{ ...style, cursor:'zoom-in', ...(big ? { maxHeight:'none', cursor:'zoom-out' } : null) }}/>;
}

/* ── pdf.js ──
   Loaded from /vendor so the PWA keeps working offline. Deliberately left out
   of the service worker's precache SHELL: it's ~1.4 MB and would slow every
   cold start for a feature most sessions never touch. The runtime cache-first
   handler picks it up the first time a PDF is actually opened. */
/* ── mermaid ──
   Vendored (3.3 MB) so diagrams still render offline in the PWA, and lazy-
   loaded for the same reason pdf.js is: most sessions never open a note with a
   diagram in it, so it stays out of the service worker's precache SHELL and is
   fetched the first time one is actually rendered. */
let _mermaid = null;
function mermaidLib() {
  if (_mermaid) return _mermaid;
  _mermaid = new Promise((resolve, reject) => {
    if (window.mermaid) return resolve(window.mermaid);
    const s = document.createElement('script');
    s.src = '/vendor/mermaid.min.js';
    s.onload = () => window.mermaid ? resolve(window.mermaid) : reject(new Error('mermaid failed to load'));
    s.onerror = () => reject(new Error('mermaid failed to load'));
    document.head.appendChild(s);
  });
  return _mermaid;
}

/* Render one diagram to SVG. securityLevel 'strict' matters even though the
   content is your own: it sanitises HTML in labels and disables click
   directives, so a diagram pasted from somewhere else can't inject markup. */
async function renderMermaid(code, id) {
  const m = await mermaidLib();
  m.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: document.documentElement.dataset.theme === 'ghibli' ? 'default' : 'dark',
    fontFamily: 'Manrope, sans-serif',
  });
  const { svg } = await m.render(id, code);
  return svg;
}

let _pdfjs = null;
function pdfjs() {
  if (_pdfjs) return _pdfjs;
  _pdfjs = new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.js';
      return resolve(window.pdfjsLib);
    }
    const s = document.createElement('script');
    s.src = '/vendor/pdf.min.js';
    s.onload = () => {
      if (!window.pdfjsLib) return reject(new Error('pdf.js failed to load'));
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.js';
      resolve(window.pdfjsLib);
    };
    s.onerror = () => reject(new Error('pdf.js failed to load'));
    document.head.appendChild(s);
  });
  return _pdfjs;
}

/* Deleting a note must also drop its attachments from R2, or the bucket
   accumulates orphans no UI can ever reach again. Best-effort by design: a
   failed cleanup should never block the delete the user asked for. */
const purgeNoteFiles = (notes, ids) => {
  const set = ids instanceof Set ? ids : new Set([ids]);
  for (const n of notes || []) {
    if (!set.has(n.id)) continue;
    for (const f of n.files || []) Files.remove(f.key);
    for (const img of n.images || []) if (img.key) Files.remove(img.key);
    for (const k of n.inks || []) if (k.key) Files.remove(k.key);
    /* Recording audio lives in R2 too (a list of segment objects). */
    for (const m of n.media || []) for (const p of m.parts || []) Files.remove(p.key);
  }
};

/* Upload failures are worth naming precisely — "upload failed" would hide the
   one cause the user can actually fix (no bucket bound yet). */
const pdfErrorLabel = (err) => {
  const m = err?.message;
  if (m === 'NO_BUCKET')     return 'PDF storage not set up yet — create the R2 bucket (see README)';
  if (m === 'UNAUTHORIZED')  return 'Not authorised — check your sync token';
  if (m === 'NO_TOKEN')      return 'Set up sync first — PDFs are stored in your Cloudflare account';
  return m || 'Upload failed';
};

/* Pull the text out of a PDF for search. Page breaks are kept as headings so
   a long extraction stays navigable once it's in the note body. */
async function extractPdfText(data, onProgress) {
  const lib = await pdfjs();
  /* getDocument consumes (detaches) the buffer it's given, so hand it a copy —
     the same bytes are also uploaded and rendered. */
  /* isEvalSupported:false — pdf.js 3.x can be made to run script from a crafted
     PDF's font data when it's allowed to eval (CVE-2024-4367). */
  const doc = await lib.getDocument({ data: data.slice(0), isEvalSupported: false }).promise;
  const out = [];
  let total = 0, truncated = false;
  for (let p = 1; p <= doc.numPages; p++) {
    onProgress?.(p, doc.numPages);
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const chunk = `\n\n## Page ${p}\n\n${text}`;
    if (total + chunk.length > MAX_PDF_TEXT) { truncated = true; break; }
    out.push(chunk);
    total += chunk.length;
  }
  try { await doc.destroy(); } catch {}
  return {
    text: out.join('').trim(),
    pages: doc.numPages,
    truncated,
  };
}

/* ── note text ── */
/* The note-body parser used by NoteEditor for rendering. Same marker grammar as rebuildBody. */
function parseBody(body) {
  const parts = []; const rest = body || '';
  const re = /```(\w+)?\n([\s\S]*?)```|\[url:(.*?)\|(.*?)\]|\[img:([^\]]+)\]|\[pdf:([^\]]+)\]|\[ink:([^\]]+)\]/g; let m; let last = 0;
  while ((m = re.exec(rest)) !== null) {
    if (m.index > last) parts.push({ type:'text', content:rest.slice(last, m.index) });
    if (m[0].startsWith('```'))
      parts.push({ type:'code', lang:m[1] || 'plaintext', content:m[2].replace(/\n$/, '') });
    else if (m[5] !== undefined)
      parts.push({ type:'image', id:m[5] });
    else if (m[6] !== undefined)
      parts.push({ type:'pdf', id:m[6] });
    else if (m[7] !== undefined)
      parts.push({ type:'ink', id:m[7] });
    else
      parts.push({ type:'link', title:decodeUrlPart(m[3] || ''), url:decodeUrlPart(m[4] || '') });
    last = m.index + m[0].length;
  }
  if (last < rest.length) parts.push({ type:'text', content:rest.slice(last) });
  if (!parts.length) return [{ type:'text', content:'' }];
  if (parts[0].type !== 'text') parts.unshift({ type:'text', content:'' });
  if (parts[parts.length - 1].type !== 'text') parts.push({ type:'text', content:'' });
  return parts;
}

const _attachmentText = new Map();   /* R2 key → extracted text, per session */
async function attachmentText(f) {
  if (_attachmentText.has(f.key)) return _attachmentText.get(f.key);
  const url = await Files.url(f.key);
  const blob = await (await fetch(url)).blob();
  const text = f.type === 'application/pdf'
    ? (await extractPdfText(await blob.arrayBuffer())).text
    : await blob.text();
  _attachmentText.set(f.key, text);
  return text;
}

/* Strip a WebVTT / SRT caption file (e.g. YouTube "Show transcript" or a
   downloaded .vtt) down to its spoken text. */
function captionsToText(raw) {
  return String(raw || '')
    .replace(/^WEBVTT.*$/m, '')
    .split(/\r?\n/)
    .filter(l => !/^\s*\d+\s*$/.test(l) && !/-->/.test(l) && !/^(NOTE|STYLE|Kind:|Language:)/.test(l.trim()))
    .map(l => l.replace(/<[^>]+>/g, '').replace(/^\s*\d{1,2}:\d{2}(:\d{2})?\s*/, '').trim())
    .filter(Boolean)
    .filter((l, i, a) => l !== a[i - 1])
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
/* ── media: transcripts with timestamps, YouTube links, saving a source ──
   A transcript is stored as plain text, one phrase per line, each optionally
   prefixed "[m:ss]" or "[h:mm:ss]". That one format is what clicking a line
   to seek uses and what a human sees in the note — no JSON sidecar to keep
   in step. */
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (YT_ID_RE.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/); if (m) id = m[1]; }
  }
  return id && YT_ID_RE.test(id) ? id : null;
}

const fmtClock = sec => {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
const clockToSec = c => String(c).split(':').reduce((a, p) => a * 60 + (+p), 0);
const STAMP_LINE = /^\[(\d{1,2}(?::\d{2}){1,2})\][ \t]*(.*)$/;

const formatTranscript = lines =>
  lines.map(l => l.t == null ? l.text : `[${fmtClock(l.t)}] ${l.text}`).join('\n');
const parseTranscript = text => String(text || '').split(/\r?\n/).map(l => {
  const m = l.match(STAMP_LINE);
  return m ? { t: clockToSec(m[1]), text: m[2] } : { t: null, text: l };
}).filter(l => l.text.trim());

/* Pasted text → [{t, text}]. Understands: WebVTT/SRT caption files; the
   transcript panel copied from YouTube (a timestamp on its own line, or
   "0:12 text" on one line); and plain text, which keeps its own lines. */
function parsePastedTranscript(raw) {
  const src = String(raw || '').replace(/\r/g, '');
  if (/-->/.test(src)) {
    const lines = [];
    for (const block of src.split(/\n{2,}/)) {
      const ls = block.split('\n');
      const i = ls.findIndex(l => /-->/.test(l));
      if (i < 0) continue;
      const m = ls[i].match(/(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,]\d+)?\s*-->/);
      if (!m) continue;
      const text = ls.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (text) lines.push({ t: (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]), text });
    }
    /* YouTube auto-captions repeat the previous cue. */
    return lines.filter((l, i, a) => !i || l.text !== a[i - 1].text);
  }
  const STAMP = /^(\d{1,2}(?::\d{2}){1,2})$/, INLINE = /^(\d{1,2}(?::\d{2}){1,2})\s+(\S.*)$/;
  const timed = [];
  let t = null, buf = [];
  const flush = () => { if (buf.length) { timed.push({ t, text: buf.join(' ').replace(/\s+/g, ' ').trim() }); buf = []; } };
  for (const rawLine of src.split('\n')) {
    const l = rawLine.trim();
    if (!l) continue;
    let m;
    if ((m = l.match(STAMP))) { flush(); t = clockToSec(m[1]); }
    else if ((m = l.match(INLINE))) { flush(); t = clockToSec(m[1]); buf.push(m[2]); }
    else buf.push(l);
  }
  flush();
  if (timed.some(l => l.t != null)) return timed.filter(l => l.text);
  return src.split('\n').map(l => ({ t: null, text: l.trim() })).filter(l => l.text);
}

/* Which transcript file belongs to a media item. New items carry the key of the
   transcript saved with them; notes made before that (or a lone transcript)
   fall back to the note's first text file — unless some item is keyed, in which
   case an unkeyed one has no transcript rather than borrowing another's. */
function mediaTranscriptFile(note, item) {
  const files = (note?.files || []).filter(f => f.type === 'text/plain');
  if (item?.transcriptKey) return files.find(f => f.key === item.transcriptKey) || null;
  return (note?.media || []).some(m => m.transcriptKey) ? null : (files[0] || null);
}

const fileSafe = s => (String(s || '').replace(/[^\w\- ]+/g, '').trim() || 'transcript').slice(0, 80);

/* The transcript lives in R2 as text/plain — an hour of speech is ~50 KB,
   too much to keep in the synced blob. */
async function uploadTranscriptFile(title, lines) {
  const transcript = formatTranscript(lines);
  const meta = await Files.upload(new File([transcript], `${fileSafe(title)}.txt`, { type:'text/plain' }));
  _attachmentText.set(meta.key, transcript);
  return { id: uid(), key: meta.key, name: meta.name, size: meta.size, type:'text/plain', uploadedAt: Date.now() };
}

/* A source (recording, video, captions) becomes a note. `media` items
   ({kind:'audio'|'youtube', …}) are what the floating player plays. Falls
   back to the note body when R2 isn't set up. */
async function createTranscriptNote({ update, title, lines = [], folderId = null, emoji = '🎙️', media = [] }) {
  const now = Date.now();
  const note = { id: uid(), emoji, title: title || 'Lecture', body:'', tags:[], links:[], images:[], files:[], media, folderId, created: now, updated: now };
  if (lines.length) {
    try {
      note.files = [await uploadTranscriptFile(title, lines)];
      note.media = note.media.map(m => ({ ...m, transcriptKey: note.files[0].key }));
    } catch {
      note.body = `## Transcript\n\n${formatTranscript(lines)}`;
    }
  }
  update('notes', prev => [note, ...prev]);
  return note;
}

/* ── per-item last-write-wins merge with soft-delete tombstones ──
   Used for notes/tasks/meetings/journal during sync merges. For every id seen in any
   of the four inputs, whichever has the LATEST timestamp wins: a newer edit beats an
   older tombstone (so editing something after an unaware device deleted it effectively
   undeletes it — expected last-write-wins behavior, not a bug), and a newer tombstone
   beats an older edit (so a delete that's genuinely the most recent action sticks).
   Tombstones older than TOMBSTONE_TTL_MS are pruned so they don't grow unbounded. */
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
function mergeById(localItems, remoteItems, localTombstones, remoteTombstones) {
  const winners = new Map();
  const consider = (id, ts, kind, value) => {
    const cur = winners.get(id);
    if (!cur || ts >= cur.ts) winners.set(id, { ts, kind, value }); // local wins exact ties (processed 2nd)
  };
  (remoteItems||[]).forEach(it => consider(it.id, it.updated||0, 'item', it));
  (localItems||[]).forEach(it => consider(it.id, it.updated||0, 'item', it));
  (remoteTombstones||[]).forEach(t => consider(t.id, t.deletedAt||0, 'tomb', t));
  (localTombstones||[]).forEach(t => consider(t.id, t.deletedAt||0, 'tomb', t));
  const items = [], tombstones = [];
  const now = Date.now();
  for (const w of winners.values()) {
    if (w.kind === 'item') items.push(w.value);
    else if (now - (w.value.deletedAt||0) <= TOMBSTONE_TTL_MS) tombstones.push(w.value);
  }
  return { items, tombstones };
}

/* ── tags: rename / remove, and keeping a removed name gone across devices ──
   The tag list is union-merged (client and server), so a renamed or deleted
   tag would come straight back from any device that still had it. A removal
   leaves a tombstone {tag, deletedAt}; a merged list drops a tombstoned tag
   unless a note, task or journal entry still uses it — the items merge per
   item and decide, the list follows. Mirrors functions/api/state.js. */
function mergeTagTombstones(a, b, now = Date.now()) {
  const by = new Map();
  for (const t of [...(a || []), ...(b || [])]) {
    if (!t || typeof t.tag !== 'string') continue;
    const cur = by.get(t.tag);
    if (!cur || (Number(t.deletedAt) || 0) > (Number(cur.deletedAt) || 0)) by.set(t.tag, t);
  }
  return [...by.values()].filter(t => now - (Number(t.deletedAt) || 0) <= TOMBSTONE_TTL_MS);
}
function liveTagList(tags, tombs, s) {
  if (!tombs.length) return tags;
  const used = new Set();
  for (const key of ['notes', 'tasks', 'journal', 'worklog']) for (const it of s[key] || []) for (const t of it.tags || []) used.add(t);
  const dead = new Set(tombs.map(t => t.tag));
  return tags.filter(t => !dead.has(t) || used.has(t));
}
/* Tag text as the tag editor makes it: "#", no spaces. */
const normTag = raw => {
  const t = String(raw || '').trim().replace(/^#+/, '').trim().replace(/\s+/g, '-');
  return t ? '#' + t : null;
};
/* Rename `from` to `to` everywhere (or remove it when `to` is null). Changed
   items get updated + 1 rather than now: enough to win the per-item merge over
   copies that haven't seen the change, without reshuffling "recently edited". */
function retagEverywhere(state, update, from, to) {
  const swap = tags => [...new Set((tags || []).flatMap(t => t === from ? (to ? [to] : []) : [t]))];
  ['notes', 'tasks', 'journal', 'worklog'].forEach(key => update(key, prev => (prev || []).map(it =>
    (it.tags || []).includes(from) ? { ...it, tags:swap(it.tags), updated:(Number(it.updated) || 0) + 1 } : it)));
  update('tags', prev => swap(prev));
  update('tagsDeleted', prev => [
    ...(prev || []).filter(d => d.tag !== from && d.tag !== to),
    { tag:from, deletedAt:Date.now() },
  ]);
  if (state.ui.filterTag === from) update('ui', ui => ({ ...ui, filterTag:to || '' }));
}

/* Collections that carry soft-delete tombstones — see mergeById above. */
const TOMBSTONE_COLLECTIONS = ['notes','tasks','meetings','journal','courses','flashcards','worklog','people'];

/* Restoring a full-state backup (Admin → Data → Import) is a deliberate
   "make the app look like this snapshot" action, unlike a routine sync merge
   where absence never means delete (a device just hasn't heard about the
   item yet). Anything the imported snapshot dropped needs an explicit
   tombstone here, or it would simply survive the next sync merge instead of
   propagating as a delete — the exact resurrection bug c76ba11 already fixed
   for normal deletes. */
function tombMissing(prevState, nextState) {
  const now = Date.now();
  const out = { ...nextState };
  TOMBSTONE_COLLECTIONS.forEach(key => {
    const tKey = key + 'Deleted';
    const nextIds = new Set((nextState[key]||[]).map(x=>x.id));
    const missing = (prevState[key]||[]).filter(x=>!nextIds.has(x.id));
    if (!missing.length) return;
    out[tKey] = [...(nextState[tKey]||[]), ...missing.map(x=>({id:x.id, deletedAt:now}))];
  });
  return out;
}

/* ── themes (device-local — never synced through Sync/Cache/SEED) ── */
const THEME_KEY = 'folio_theme';
const THEMES = {
  cafe:   { label:'Study Café',  swatch:['#1d1510','#f5ead7','#a8642f'] },
  dark:   { label:'Dark',        swatch:['#0a0a0b','#17171b','#818cf8'] },
  ghibli: { label:'Ghibli Café', swatch:['#f2e4c9','#fbf3e2','#7a9e6f'] },
};
const DEFAULT_THEME = 'cafe';
const ThemePref = {
  get() { try { const t = localStorage.getItem(THEME_KEY); return THEMES[t] ? t : DEFAULT_THEME; } catch { return DEFAULT_THEME; } },
  set(id) { try { localStorage.setItem(THEME_KEY, THEMES[id] ? id : DEFAULT_THEME); } catch {} },
};
/* Study Café became the default look. Devices that already had a theme saved
   (most often the old default, Dark) are switched over once so the new look
   actually shows up; after that the user's choice in Admin → Appearance sticks. */
const CAFE_INTRO_KEY = 'folio_theme_cafe_intro';
try {
  if (!localStorage.getItem(CAFE_INTRO_KEY)) {
    localStorage.setItem(THEME_KEY, DEFAULT_THEME);
    localStorage.setItem(CAFE_INTRO_KEY, '1');
  }
} catch {}
function applyTheme(id) {
  document.documentElement.dataset.theme = id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEMES[id]?.swatch[0] || '#0a0a0b');
  /* Mermaid bakes its palette into the generated SVG, so diagrams can't follow
     a CSS variable change — they have to be re-rendered. */
  try { window.dispatchEvent(new CustomEvent('folio-theme-change')); } catch {}
}

/* ── glass clarity (device-local — never synced) ──
   Web apps can't read iOS's own Liquid Glass slider, so Folio has its own:
   0 = Ultra Clear … 100 = Tinted. Stored as a whole number; applied as the
   --glass CSS variable that every glass surface derives from. */
const GLASS_KEY = 'folio_glass';
const GLASS_DEFAULT = 72;
const GlassPref = {
  get() {
    try {
      const v = localStorage.getItem(GLASS_KEY);
      if (v === null) return GLASS_DEFAULT;
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : GLASS_DEFAULT;
    } catch { return GLASS_DEFAULT; }
  },
  set(n) { try { localStorage.setItem(GLASS_KEY, String(Math.max(0, Math.min(100, Math.round(n))))); } catch {} },
};
function applyGlass(n) {
  document.documentElement.style.setProperty('--glass', String(Math.max(0, Math.min(100, n)) / 100));
}

/* ── open note tabs + full view (device-local — never synced) ──
   Deliberately NOT part of state.ui, which syncs: which notes you have open is
   a per-device workspace, and syncing it would rearrange your laptop's tabs
   every time you opened a note on your phone. Same reasoning as theme and
   background above. */
const TABS_KEY     = 'folio_note_tabs';
const FULLVIEW_KEY = 'folio_note_fullview';
/* A cap, because tabs are opened implicitly (any note you view becomes one) and
   an unbounded strip would eventually be unusable. Oldest is evicted first. */
const MAX_NOTE_TABS = 12;
/* This device's id — tells "a note I opened" from "a note opened on my other
   device" when ui comes back from sync. Never synced itself. */
const DEVICE_ID = (() => {
  try {
    let id = localStorage.getItem('folio_device_id');
    if (!id) { id = 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('folio_device_id', id); }
    return id;
  } catch { return 'd-nostore'; }
})();
const NoteTabsPref = {
  get() {
    try {
      const v = JSON.parse(localStorage.getItem(TABS_KEY));
      return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(-MAX_NOTE_TABS) : [];
    } catch { return []; }
  },
  set(ids) { try { localStorage.setItem(TABS_KEY, JSON.stringify(ids.slice(-MAX_NOTE_TABS))); } catch {} },
};
const FullViewPref = {
  get() { try { return localStorage.getItem(FULLVIEW_KEY) === '1'; } catch { return false; } },
  set(on) { try { on ? localStorage.setItem(FULLVIEW_KEY, '1') : localStorage.removeItem(FULLVIEW_KEY); } catch {} },
};
/* Full view only actually applies on the notes view with a live note open —
   stripping the chrome off any other screen would leave nothing on it and no
   way back. Shared by the render and the body-class effect so the two can't
   disagree about when it's active.
   Desktop-only: on mobile the note editor is already full-bleed (see the
   isMobile branch in NotesView), so this flag would only strip the bottom
   nav bar and the note-list back button's headroom — turning "hide the
   sidebar" into "strand the user with no way to close the note." A stale
   'true' left over in localStorage from a stray tap is ignored on mobile
   rather than honoured. */
const isNotesFullView = (fullView, state, isMobile) =>
  !isMobile && !!fullView && state?.ui?.view === 'notes' && !!state?.ui?.noteId
  && (state?.notes || []).some(n => n.id === state.ui.noteId);

/* Which notes are open is per device: syncing must never open a note (or a
   tab) here just because it was opened on another device. The open note and
   tabs stay as they were on this device; what the other device has open is
   kept as an offer (ui.notesElsewhere) that the Notes list shows with an
   "Open" button. Each device stamps ui.noteDevice when it opens or closes
   notes, so an offer is only ever about another device. */
function notesUiAfterSync(localUi, remoteUi) {
  const l = localUi || {}, r = remoteUi || {};
  const out = { noteId: l.noteId ?? null, noteDevice: l.noteDevice, noteAt: l.noteAt, openTabs: l.openTabs };
  const fromOther = r.noteDevice ? r.noteDevice !== DEVICE_ID : (r.noteId && r.noteId !== l.noteId);
  if (fromOther) {
    const ids = [...new Set([...(Array.isArray(r.openTabs) ? r.openTabs : []), ...(r.noteId ? [r.noteId] : [])])];
    const prev = l.notesElsewhere;
    const same = prev && prev.at === (r.noteAt || 0) && prev.ids?.join() === ids.join();
    out.notesElsewhere = ids.length ? (same ? prev : { ids, active: r.noteId || null, at: r.noteAt || 0 }) : null;
  } else out.notesElsewhere = l.notesElsewhere || null;
  return out;
}

/* ── background image/gif (device-local — never synced through Sync/Cache/SEED) ── */
const BG_KEY = 'folio_background';
const BackgroundPref = {
  get() { try { return JSON.parse(localStorage.getItem(BG_KEY)); } catch { return null; } }, // {url, source:'url'|'unsplash', attribution:{name,profileUrl}|null} | null
  set(pref) { try { pref ? localStorage.setItem(BG_KEY, JSON.stringify(pref)) : localStorage.removeItem(BG_KEY); } catch {} },
};
function applyBackground(pref) {
  const root = document.documentElement.style;
  const css = cssUrl(pref?.url);
  root.setProperty('--app-bg-image', css || 'none');
  root.setProperty('--app-bg-scrim', css ? 'color-mix(in srgb, var(--bg-app) 55%, transparent)' : 'transparent');
}

/* ── section cover banners, Notion-style — synced via state.banners like notes/tasks ── */
/* legacy device-local key from before banners synced; read once to migrate, never written again */
const BANNERS_KEY = 'folio_banners';
const LegacyBannerPrefs = {
  get() { try { return JSON.parse(localStorage.getItem(BANNERS_KEY)) || {}; } catch { return {}; } },
};
/* Name used in greetings — synced via state.profile so it follows you between devices. */
const DEFAULT_PROFILE_NAME = 'Abdul-Malik';
const profileName = state => (state?.profile?.name ?? DEFAULT_PROFILE_NAME).trim();
const SECTION_LABELS = { today:'Today', notes:'Notes', journal:'Journal', work:'Work log', tasks:'Tasks', calendar:'Calendar', tags:'Tags', folders:'Folders', student:'Study', admin:'Settings' };
const BANNER_GRADIENTS = [
  'linear-gradient(135deg,#667eea,#764ba2)',
  'linear-gradient(135deg,#f093fb,#f5576c)',
  'linear-gradient(135deg,#4facfe,#00f2fe)',
  'linear-gradient(135deg,#43e97b,#38f9d7)',
  'linear-gradient(135deg,#fa709a,#fee140)',
  'linear-gradient(135deg,#30cfd0,#330867)',
  'linear-gradient(135deg,#a8edea,#fed6e3)',
  'linear-gradient(135deg,#ff9a9e,#fecfef)',
  'linear-gradient(135deg,#0f2027,#203a43,#2c5364)',
  'linear-gradient(135deg,#232526,#414345)',
];

/* ── seed ── */
const SEED = () => ({
  notes: [],
  tasks: [],
  meetings: [],
  folders: [],
  journal: [],
  /* Notes may carry `files: [{id, key, name, size, type}]` — PDF attachments.
     Only this metadata syncs; the bytes live in R2 (see the Files helper), because
     the whole state blob is capped at 5 MB. */
  /* tombstones — {id, deletedAt} records so a stale save from another device can't
     resurrect something deleted elsewhere; see mergeById() */
  notesDeleted: [],
  tasksDeleted: [],
  meetingsDeleted: [],
  journalDeleted: [],
  tags: ['#getting-started','#work','#personal','#ideas','#meeting'],
  salah: { enabled:false, lat:null, lng:null, method:'mwl', asr:'standard',
           prayers:{fajr:true,sunrise:false,dhuhr:true,asr:true,maghrib:true,isha:true},
           /* per-prayer minute adjustments — see salahOffsets() */
           offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0} },
  banners: {},
  courses: [],
  coursesDeleted: [],
  /* flashcards: {id, courseId, lessonId, type:'basic'|'cloze', front, back, text,
     created, updated, srs} — srs is the FSRS card state (dates as ms), null until
     first reviewed. Its own collection so a review on one device merges per card
     instead of overwriting a whole course edited on another. */
  flashcards: [],
  flashcardsDeleted: [],
  /* work log — one entry per day, see WorkLogView */
  worklog: [],
  worklogDeleted: [],
  /* `timezone` is the IANA zone the cron Worker builds notification times in —
     a Worker has no implicit local timezone, so without this every reminder
     would land at the UTC-equivalent time. Set automatically from the browser
     on load; see the timezone effect in App(). */
  ui: { view:'today', noteId: null, calDate: todayKey(), filterTag:'', folderId: null, timezone: null },
});

/* ── Salah (prayer time) — AlAdhan API ── */
const SALAH_METHODS = {
  mwl:     { name:'Muslim World League',                id:3 },
  isna:    { name:'ISNA (North America)',               id:2 },
  egypt:   { name:'Egyptian General Authority',         id:5 },
  makkah:  { name:"Umm Al-Qura (Makkah)",              id:4 },
  karachi: { name:'University of Karachi',               id:1 },
  tehran:  { name:'Geophysics Inst. Tehran',             id:7 },
};
const PRAYER_NAMES  = ['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const PRAYER_LABELS = { fajr:'Fajr', sunrise:'Sunrise (Shuruq)', dhuhr:'Dhuhr', asr:'Asr', maghrib:'Maghrib', isha:'Isha' };
/* Aladhan returns capitalised keys; Folio uses lowercase internally. */
const ALADHAN_KEY = { fajr:'Fajr', sunrise:'Sunrise', dhuhr:'Dhuhr', asr:'Asr', maghrib:'Maghrib', isha:'Isha' };

const SALAH_MONTH_PFX = 'folio_salah_cal_';
/* Keys from the superseded one-request-per-day scheme: folio_salah_<date>_… */
const SALAH_LEGACY_DAY_RE = /^folio_salah_\d{4}-\d{2}-\d{2}_/;
/* Budgeted so a dead network resolves to a definite error in ~17s rather than
   hanging: two tries, each hard-capped, one short backoff. */
const SALAH_TIMEOUT_MS    = 8000;
const SALAH_ATTEMPTS      = 2;
/* A month's timetable is fixed, but re-validate daily so a changed method or a
   corrected upstream table doesn't sit stale for weeks. */
const SALAH_REVALIDATE_MS = 24 * 60 * 60 * 1000;
const SALAH_OFFSET_LIMIT  = 60;

const salahMethodId = m => (SALAH_METHODS[m] || SALAH_METHODS.mwl).id;
const salahSchoolId = a => (a === 'hanafi' ? 1 : 0);

/* Per-prayer adjustment in minutes — e.g. praying Dhuhr with a jama'ah that
   starts 5 minutes after the calculated time. Applied to the API response
   rather than through Aladhan's `tune` parameter, so changing an offset never
   invalidates a cached timetable. */
function salahOffsets(salah) {
  const out = {};
  for (const p of PRAYER_NAMES) {
    const v = Number(salah?.offsets?.[p]);
    out[p] = Number.isFinite(v) ? Math.max(-SALAH_OFFSET_LIMIT, Math.min(SALAH_OFFSET_LIMIT, Math.round(v))) : 0;
  }
  return out;
}

/* Aladhan returns "HH:MM (TZ)" → "HH:MM" with the offset applied. Clamped into
   the day: an offset is meant to be a nudge, and letting one spill past
   midnight would silently move a prayer to the wrong date. */
function salahHM(raw, offsetMin) {
  if (!raw) return null;
  const [h, m] = String(raw).split(' ')[0].split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const mins = Math.max(0, Math.min(24 * 60 - 1, h * 60 + m + (Number(offsetMin) || 0)));
  return `${String(Math.floor(mins / 60)).padStart(2,'0')}:${String(mins % 60).padStart(2,'0')}`;
}

/* Aladhan's monthly calendar → { 'YYYY-MM-DD': rawTimings }. One request covers
   a whole month, so ordinary day-to-day use needs no network at all and a blip
   on any given morning can't leave the app without prayer times. */
function parseSalahCalendar(payload) {
  const days = {};
  for (const entry of payload?.data || []) {
    /* gregorian.date is DD-MM-YYYY */
    const [d, mo, y] = String(entry?.date?.gregorian?.date || '').split('-');
    if (!y || !mo || !d || !entry?.timings) continue;
    days[`${y}-${mo}-${d}`] = entry.timings;
  }
  return days;
}

const monthCacheKey = (lat, lon, y, mo, m, s) =>
  `${SALAH_MONTH_PFX}${y}-${String(mo).padStart(2,'0')}_${Number(lat).toFixed(3)}_${Number(lon).toFixed(3)}_m${m}_s${s}`;

/* Drop timetables for other months/locations so localStorage doesn't grow
   without bound, and sweep away the old per-day keys. */
function pruneSalahCache(keepKeys) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (SALAH_LEGACY_DAY_RE.test(k)) { localStorage.removeItem(k); continue; }
      if (k.startsWith(SALAH_MONTH_PFX) && !keepKeys.includes(k)) localStorage.removeItem(k);
    }
  } catch {}
}

/* One month of prayer times, with a hard timeout and a retry. fetch() alone has
   no timeout: a request that never settles is what leaves the UI saying
   "fetching…" forever with nothing to act on. */
async function fetchSalahMonth({ lat, lon, y, mo, method, school }) {
  let lastErr = new Error('unreachable');
  for (let attempt = 0; attempt < SALAH_ATTEMPTS; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, 800 * 2 ** (attempt - 1)));
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), SALAH_TIMEOUT_MS);
    try {
      const r = await fetch(
        `https://api.aladhan.com/v1/calendar/${y}/${mo}?latitude=${lat}&longitude=${lon}&method=${method}&school=${school}`,
        { signal: ctl.signal },
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const days = parseSalahCalendar(await r.json());
      if (!Object.keys(days).length) throw new Error('empty timetable');
      return days;
    } catch (e) {
      lastErr = e?.name === 'AbortError' ? new Error('timed out') : e;
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}

/* Resolve the month covering `dateKey`, preferring cache. Returns
   { days, at, source } or throws when there's nothing usable at all. */
async function loadSalahMonth(dateKey, { lat, lng, method, asr }, { force = false } = {}) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) throw new Error('No location set');
  const [y, mo] = dateKey.split('-').map(Number);
  const m = salahMethodId(method), s = salahSchoolId(asr);
  const key = monthCacheKey(lat, lng, y, mo, m, s);

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  const fresh = cached?.days && Date.now() - (cached.at || 0) < SALAH_REVALIDATE_MS;
  if (fresh && !force) return { days: cached.days, at: cached.at, source: 'cache' };

  try {
    const days = await fetchSalahMonth({ lat, lon: lng, y, mo, method: m, school: s });
    const at = Date.now();
    try { localStorage.setItem(key, JSON.stringify({ at, days })); } catch {}
    /* Keep the current month too, so paging across a month boundary and back
       doesn't evict the timetable today's own reminders are built from. */
    const [ty, tmo] = todayKey().split('-').map(Number);
    pruneSalahCache([key, monthCacheKey(lat, lng, ty, tmo, m, s)]);
    return { days, at, source: 'live' };
  } catch (e) {
    /* A stale timetable is far better than none — prayer times for a fixed
       location barely move day to day, and the month is already downloaded. */
    if (cached?.days) return { days: cached.days, at: cached.at || 0, source: 'stale', error: e.message };
    throw e;
  }
}

/* Pull one day out of an already-loaded month, applying the user's offsets. */
function salahDayFrom(days, dateKey, salah) {
  const raw = days?.[dateKey];
  if (!raw) return null;
  const offsets = salahOffsets(salah);
  const out = {};
  for (const p of PRAYER_NAMES) out[p] = salahHM(raw[ALADHAN_KEY[p]], offsets[p]) || '--:--';
  return out;
}

/* Prayer times for one day, plus a status the UI can always say something
   definite about: what happened, when, and whether it came from the network or
   the cache. A bare "loading" with no resolution was the old failure mode. */
function useSalahTimes(dateKey, salah) {
  const [times, setTimes]   = React.useState(null);
  const [status, setStatus] = React.useState({ state:'idle', at:0, source:null, message:null });
  const reqSeq = React.useRef(0);

  const load = React.useCallback(async (force = false) => {
    if (!salah?.enabled || salah.lat == null || salah.lng == null) {
      setTimes(null); setStatus({ state:'idle', at:0, source:null, message:null });
      return;
    }
    const seq = ++reqSeq.current;
    const live = () => seq === reqSeq.current; /* a newer request supersedes this one */
    setStatus(st => ({ ...st, state:'loading', message:null }));
    try {
      const { days, at, source, error } = await loadSalahMonth(dateKey, salah, { force });
      if (!live()) return;
      setTimes(salahDayFrom(days, dateKey, salah));
      setStatus(source === 'stale'
        ? { state:'stale', at, source:'cache', message:error }
        : { state:'ok', at, source, message:null });
    } catch (e) {
      if (!live()) return;
      setTimes(null);
      setStatus({ state:'error', at:Date.now(), source:null, message:e.message });
    }
  }, [dateKey, salah?.enabled, salah?.lat, salah?.lng, salah?.method, salah?.asr,
      /* offsets are applied locally — re-derive without refetching */
      JSON.stringify(salah?.offsets || {})]);

  React.useEffect(() => { load(false); }, [load]);

  return { times, status, retry: () => load(true) };
}

/* ── icons ── */
const Ic = {
  today:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="8.01" y2="14" strokeWidth="3"/><line x1="12" y1="14" x2="12.01" y2="14" strokeWidth="3"/></svg>,
  notes:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>,
  journal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4.5A2.5 2.5 0 0 1 4.5 2H12v20H4.5A2.5 2.5 0 0 1 2 19.5v-15Z"/><path d="M22 4.5A2.5 2.5 0 0 0 19.5 2H12v20h7.5a2.5 2.5 0 0 0 2.5-2.5v-15Z"/></svg>,
  work: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="7" width="19" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M2.5 12.5h19"/></svg>,
  edit:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>,
  tasks:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
  cal:     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  tags:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><line x1="7" y1="7" x2="7.01" y2="7" strokeWidth="3"/></svg>,
  plus:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  x:       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  trash:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>,
  check:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>,
  chevD:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>,
  link:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>,
  code:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  img:     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
  copy:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  move:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>,
  fit:     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>,
  expand:  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>,
  shrink:  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>,
  admin:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></svg>,
  folders: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
  student: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>,
};

/* `mermaid` is a real fenced language here — a ```mermaid block renders as a
   diagram instead of highlighted source (see MermaidBlock). Keeping it in the
   same list means the language dropdown can convert a block either way. */
const LANGS = ['plaintext','javascript','typescript','python','rust','go','csharp','bash','powershell','sql','json','yaml','css','jsx','mermaid'];
const LANG_ALIASES = { yml:'yaml', js:'javascript', ts:'typescript', py:'python', sh:'bash', shell:'bash', ps1:'powershell', cs:'csharp' };
const safeLang = lang => { const l = LANG_ALIASES[lang] || lang; return LANGS.includes(l) ? l : 'plaintext'; };
const LANG_COLORS = {
  plaintext:'#6e7681', javascript:'#f1e05a', typescript:'#3178c6', python:'#3572A5',
  rust:'#dea584', go:'#00ADD8', csharp:'#178600', bash:'#89e051', powershell:'#5391FE',
  sql:'#e38c00', json:'#cbcb41', yaml:'#cb171e', css:'#563d7c', jsx:'#61dafb', mermaid:'#ff6f61',
};
/* Hue only — the lightness a tag needs depends on what it sits on, so it's
   applied per theme below rather than baked into a hex here. A pastel that
   reads well on near-black is close to invisible on the cream theme. */
const TAG_HUES = { '#getting-started':239,'#work':189,'#personal':160,'#ideas':38,'#meeting':350,'#gratitude':45,'#reflection':199,'#goals':275 };
const tagHue = t => {
  if (TAG_HUES[t] !== undefined) return TAG_HUES[t];
  let h = 0;
  for (let i = 0; i < t.length; i++) { h = t.charCodeAt(i) + ((h << 5) - h); h |= 0; }
  return Math.abs(h) % 360;
};
const isLightTheme = () => {
  try { return document.documentElement.dataset.theme === 'ghibli'; } catch { return false; }
};
const tagColor = t => isLightTheme()
  ? `hsl(${tagHue(t)},58%,34%)`   /* dark ink on a light ground */
  : `hsl(${tagHue(t)},65%,62%)`;  /* light ink on a dark ground */
const PRIO = { high:'var(--danger)', medium:'var(--warning)', low:'#22d3ee', none:'var(--text-muted)' };
/* Library-card spine per priority — the theme's own tones, so it suits every theme. */
const PRIO_SPINE = { high:'var(--danger)', medium:'var(--warning)', low:'var(--success)', none:'var(--border-strong)' };
/* Due stamp for a task card: "Done", "Due today", "2d overdue", or the date ("Tomorrow", "Sat 5 Dec"). */
const taskStamp = t => {
  if (t.done) return { text:'Done', color:'var(--success)' };
  if (!t.due) return null;
  const today = todayKey();
  if (t.due === today) return { text:'Due today', color:'var(--warning)' };
  if (t.due < today) {
    const days = Math.round((parseKey(today) - parseKey(t.due)) / 86400000);
    return { text:`${days}d overdue`, color:'var(--danger)' };
  }
  return { text:friendlyDate(t.due), color:'var(--text-secondary)' };
};

/* ── tag display helpers ───────────────────────────────────────────────────
   Tags accumulate. A vault with thirty of them used to render all thirty as
   equal-weight controls on every screen that filters — a wall you have to
   read end-to-end to find the one you want, and which pushed the actual
   content below the fold. These two components are the fix, and both work on
   the same principle: show the few that earn their place, and put the long
   tail one tap away instead of on screen.                                  */

/* How many tags a filter bar shows before the rest move into the overflow
   popover. Roughly one comfortable row on a laptop. */
const TAG_BAR_MAX = 8;

/* Count how many items in `items` carry each tag, most-used first. Usage is
   the ranking everywhere: the tag you file things under weekly should be the
   one under your cursor, not the one that happens to sort first. */
function tagCounts(items) {
  const counts = new Map();
  for (const it of items) for (const t of (it.tags || [])) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* The inline tags on a note/task row, capped. Past two, tags stop labelling
   the row and start competing with its title, so the remainder collapses to
   a "+2" that still tells you they exist. */
function TagChips({ tags = [], max = 2, onPick, size = 11 }) {
  if (!tags.length) return null;
  const shown = tags.slice(0, max);
  const extra = tags.length - shown.length;
  return (
    <span style={{display:'inline-flex',alignItems:'center',gap:5,minWidth:0}}>
      {shown.map(t => (
        <span key={t} className="tag" style={{background:`${tagColor(t)}1f`,color:tagColor(t),fontSize:size}}
          onClick={onPick ? e => { e.stopPropagation(); onPick(t); } : undefined}>{t}</span>
      ))}
      {extra > 0 && (
        <span className="tag" title={tags.slice(max).join('  ')}
          style={{background:'var(--fill)',color:'var(--text-secondary)',fontSize:size}}>+{extra}</span>
      )}
    </span>
  );
}

/* One scrollable row of capsule filters: All, then the most-used tags, then
   a "+N" that opens a searchable list of everything. The selected tag is
   always pulled into the visible row even when it isn't a popular one —
   otherwise activating a filter from the overflow would hide the only
   control that turns it off again. */
function TagFilterBar({ tags, counts, value, onChange, max = TAG_BAR_MAX }) {
  const [open, setOpen]     = useState(false);
  const [query, setQuery]   = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = e => { if (boxRef.current && !boxRef.current.contains(e.target)) { setOpen(false); setQuery(''); } };
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); setQuery(''); } };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!tags.length) return null;
  const countOf = t => counts?.get?.(t) ?? 0;

  let head = tags.slice(0, max);
  if (value && !head.includes(value)) head = [...head.slice(0, max - 1), value];
  const rest = tags.filter(t => !head.includes(t));
  const matches = rest.filter(t => t.toLowerCase().includes(query.replace(/^#/, '').toLowerCase()));

  return (
    <div style={{display:'flex',alignItems:'center',gap:6,minWidth:0}}>
      <div className="no-scrollbar tag-scroll" style={{display:'flex',alignItems:'center',gap:6,overflowX:'auto',flex:1,minWidth:0,padding:'2px 0'}}>
        <button className="pill" onClick={() => onChange('')}
          style={value === '' ? {background:'var(--fill-active)',color:'var(--text-primary)'} : undefined}>All</button>
        {head.map(t => {
          const on = value === t;
          return (
            <button key={t} className={`pill${on ? ' on' : ''}`} onClick={() => onChange(on ? '' : t)}
              style={on ? {background:tagColor(t),color:'#fff'} : {color:tagColor(t)}}>
              {t}<span className="pill-count">{countOf(t)}</span>
            </button>
          );
        })}
      </div>

      {rest.length > 0 && (
        <div ref={boxRef} style={{position:'relative',flexShrink:0}}>
          <button className="pill" onClick={() => setOpen(o => !o)} aria-expanded={open}>+{rest.length}</button>
          {open && (
            <div style={{position:'absolute',top:'calc(100% + 6px)',right:0,zIndex:60,width:230,padding:6,
                         background:'var(--vibrancy)',backdropFilter:'var(--glass-blur)',WebkitBackdropFilter:'var(--glass-blur)',
                         border:'1px solid var(--hairline)',borderRadius:'var(--r-md)',boxShadow:'var(--shadow-3)',animation:'popIn 160ms var(--ease) both'}}>
              <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a tag…"
                className="input" style={{marginBottom:6,fontSize:12.5,padding:'7px 10px'}}/>
              <div className="scrollbar" style={{maxHeight:230,overflowY:'auto',display:'flex',flexDirection:'column',gap:1}}>
                {matches.map(t => (
                  <button key={t} onClick={() => { onChange(t); setOpen(false); setQuery(''); }}
                    style={{display:'flex',alignItems:'center',gap:8,padding:'7px 9px',borderRadius:'var(--r-xs)',border:'none',
                            background:'transparent',cursor:'pointer',fontFamily:'Manrope,sans-serif',fontSize:12.5,color:'var(--text-tertiary)',textAlign:'left',width:'100%'}}
                    onMouseEnter={e => e.currentTarget.style.background='var(--fill-hover)'}
                    onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                    <span style={{width:8,height:8,borderRadius:99,background:tagColor(t),flexShrink:0}}/>
                    <span style={{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t}</span>
                    <span style={{fontSize:10.5,color:'var(--text-muted)',fontFamily:'"JetBrains Mono",monospace'}}>{countOf(t)}</span>
                  </button>
                ))}
                {!matches.length && <div style={{fontSize:12,color:'var(--text-muted)',padding:'8px 9px'}}>No match.</div>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── journal ── */
const MOODS = [
  { id:'great', emoji:'😄', label:'Great', color:'#10b981' },
  { id:'good',  emoji:'🙂', label:'Good',  color:'#22d3ee' },
  { id:'okay',  emoji:'😐', label:'Okay',  color:'#f59e0b' },
  { id:'low',   emoji:'😔', label:'Low',   color:'#818cf8' },
  { id:'rough', emoji:'😣', label:'Rough', color:'#f43f5e' },
];
const moodById = id => MOODS.find(m=>m.id===id) || null;
/* How a day went, mood by mood: entry.moods = [{ at, mood }] on the day entry. */
function MoodTrail({ moods, compact }) {
  const list = (moods || []).filter(x => moodById(x.mood));
  if (!list.length) return null;
  return (
    <div className={`mood-trail${compact ? ' compact' : ''}`} aria-label="Mood through the day">
      {list.map((x, i) => {
        const m = moodById(x.mood);
        return (
          <React.Fragment key={x.at}>
            {i > 0 && <span className="mood-trail-arrow" aria-hidden="true">→</span>}
            <span className="mood-trail-step" title={`${m.label} at ${new Date(x.at).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}`} style={{ '--mc':m.color }}>
              <span className="mood-trail-emoji">{m.emoji}</span>
              <span className="mood-trail-time">{new Date(x.at).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}</span>
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

const PROMPTS_MORNING = [
  /* intention & focus */
  'What would make today great?',
  'What is the one thing that, if done, would make today a success?',
  'What do you want to focus on, and what will you let go of?',
  'How do you want to show up today — for yourself and for others?',
  'What is one thing you can do today that your future self will thank you for?',
  'What does a great version of today look like?',
  'What habit or behaviour do you want to practice today?',
  /* stoic: dichotomy of control */
  'What is within your control today, and what isn\'t? How will you respond to both?',
  'What are you anxious about today? Is any of it actually within your power to change?',
  'If you could only control your own actions and attitudes today, what would you choose?',
  'What would Marcus Aurelius do in your position today?',
  'What obstacle are you likely to face today? How will you turn it to your advantage?',
  /* stoic: virtue & character */
  'Which virtue — wisdom, courage, justice, or self-discipline — do you most need today?',
  'What does acting with integrity look like for you today?',
  'Who do you want to be today? Describe that person\'s actions.',
  'How can you be more patient, kinder, or more honest today?',
  'What would the best version of you do first thing this morning?',
  /* stoic: memento mori */
  'If today were your last, would you spend it the way you\'re planning? Why or why not?',
  'What have you been putting off that you would regret not doing?',
  'What truly matters today when everything else is stripped away?',
  /* gratitude & perspective */
  'What are you grateful for this morning?',
  'What is something most people take for granted that you appreciate right now?',
  'What is going well in your life that deserves more acknowledgement?',
  'Name three people who have shaped you positively. What did you learn from them?',
  /* growth & learning */
  'What is a belief you hold that you\'ve never seriously questioned?',
  'What are you afraid of? Is that fear rational or a habit of mind?',
  'What skill or area of your life are you neglecting right now?',
  'What would you attempt today if you knew failure was not permanent?',
  'What does progress look like for you — not success, just honest progress?',
  /* relationships */
  'Who deserves more of your attention today?',
  'Is there anyone you need to forgive, including yourself?',
  'How can you add value to someone\'s day today without any expectation?',
];
const PROMPTS_EVENING = [
  /* daily review */
  'What did you do well today? Be specific.',
  'What is one thing you would do differently if you could replay today?',
  'What moment from today do you want to remember?',
  'Did today go as planned? What surprised you?',
  'What task did you avoid, and what does that tell you?',
  'At what point today did you feel most like yourself?',
  /* stoic evening exam */
  'Where did you fall short of your own standards today? What caused it?',
  'Did your actions today match your values? Where did they diverge?',
  'What passion or desire led you astray today — or kept you steady?',
  'Were you master of your mind today, or did events dictate your mood?',
  'What would Epictetus say about how you handled today\'s challenges?',
  'In what moments today were you at the mercy of things outside your control?',
  'Where did you waste energy on things that didn\'t matter?',
  /* learning & growth */
  'What is one thing you learned today — about work, people, or yourself?',
  'What assumption did you make today that turned out to be wrong?',
  'What is still unresolved in your mind? What is the next step to resolve it?',
  'What conversation from today is still on your mind, and why?',
  /* gratitude */
  'What are three things you\'re grateful for today?',
  'What small pleasure did you notice today that you usually ignore?',
  'Who helped you today, even in a small way?',
  /* relationships & character */
  'How did you make someone else\'s day better — or harder?',
  'Were you fully present in your interactions, or distracted?',
  'Is there something you said today that you wish you could take back?',
  'Did you listen more than you spoke? If not, why?',
  /* stoic: perspective & mortality */
  'If today were a chapter in your life story, what would it be called?',
  'What would you tell a close friend who had your exact day?',
  'What are you holding onto right now that would be lighter if you let it go?',
  'What does today reveal about what you actually value — not what you say you value?',
  /* mental health & rest */
  'How is your energy right now? What drained you, and what restored you?',
  'What do you need tomorrow that you didn\'t give yourself today?',
  'What are you taking to bed with you — in your mind — and can it wait until morning?',
  'On a scale of 0–10, how intentional were you today? What would move the needle?',
  /* CBT: catching and testing thoughts */
  'When did your mood dip today? What was going through your mind right before it did?',
  'What thought upset you most today? What is the evidence for it — and against it?',
  'Did you mind-read, catastrophise or fortune-tell today? What would a more balanced thought be?',
  'Which "should" or "must" did you put on yourself today? How would it sound as a preference instead?',
  'What did you avoid today because of anxiety? What did you predict would happen if you hadn\'t?',
];
const PROMPTS_DEEP = [
  /* meaning & purpose */
  'What are you building toward, and does your daily life reflect that?',
  'What would you regret most if you stayed exactly as you are five years from now?',
  'What does a meaningful life look like to you — not a successful one, a meaningful one?',
  'What is the story you tell yourself about who you are? Is it still true?',
  'What would you pursue if external validation were taken off the table entirely?',
  /* stoic philosophy */
  '"You have power over your mind, not outside events." Where in your life have you forgotten this?',
  '"The impediment to action advances action. What stands in the way becomes the way." What obstacle is actually your path right now?',
  '"Waste no more time arguing what a good person should be. Be one." Where are you still arguing instead of acting?',
  '"He who fears death will never do anything worthy of a living man." What are you not doing because of fear?',
  '"First say to yourself what you would be; and then do what you have to do." What do you want to become?',
  /* identity */
  'What parts of yourself have you been ignoring or suppressing lately?',
  'If your actions over the past month were your only autobiography, what would it say about you?',
  'What version of yourself are you grieving? What are you becoming?',
  'What do you believe now that you didn\'t believe five years ago? What changed?',
  /* CBT: core beliefs and rules for living */
  'Finish this sentence honestly: "If I fail, it means I am…" Where did that belief come from, and is it fair?',
  'What rule for living ("I must always…", "I can never…") is costing you the most? What would a kinder rule be?',
  'What evidence from the last year does NOT fit the harshest thing you believe about yourself?',
];

/* ── CBT journaling templates — a fill-in structure plus a short worked
   example for each, inserted into the composer from the "CBT" picker. ── */
/* One running entry per day (entry.day): check in at different points of the
   day — each adds a timestamped section (Morning / Midday / Afternoon /
   Evening / Night) with Thinking / Doing / Feeling — and End of day adds the
   day's wrap-up to the same entry. */
const DAY_PARTS = [[21, 'Night'], [17, 'Evening'], [14, 'Afternoon'], [12, 'Midday'], [5, 'Morning'], [0, 'Night']];
const dayPart = (d = new Date()) => DAY_PARTS.find(([h]) => d.getHours() >= h)[1];
const hhmmNow = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const checkInTemplate = (d = new Date()) => `**${dayPart(d)} · ${hhmmNow(d)}**\nThinking: \nDoing: \nFeeling: `;
const CHECKIN_RE = /^\*\*(Morning|Midday|Afternoon|Evening|Night) · \d\d:\d\d\*\*/gm;

/* End-of-day journal: today at a glance, filled in from Folio (tasks finished,
   focus, meetings, work log), then the reflection. Works alongside today's
   prompt; tags the entry #endofday. */
function endOfDayTemplate(state, now = new Date()) {
  const day = fmtKey(now);
  const done = (state.tasks || []).filter(t => t.done && fmtKey(new Date(t.completedAt || t.updated || 0)) === day);
  const focus = (state.studyLog || {})[day]?.secs || 0;
  const meets = (state.meetings || []).filter(m => occursOnDay(m, now)).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const wl = (state.worklog || []).find(e => e.date === day);
  const glance = [
    done.length ? `- Done: ${done.length} task${done.length !== 1 ? 's' : ''} — ${done.slice(0, 4).map(t => t.title).join(' · ')}${done.length > 4 ? ` (+${done.length - 4} more)` : ''}` : '',
    focus ? `- Focus: ${fmtStudy(focus)}` : '',
    meets.length ? `- Meetings: ${meets.map(m => m.title).join(', ')}` : '',
    wl && (wl.done || []).length ? `- Work log: ${wl.done.length} thing${wl.done.length !== 1 ? 's' : ''} logged` : '',
  ].filter(Boolean);
  return [
    `**Today at a glance** — ${now.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' })}`,
    glance.length ? glance.join('\n') : '- (a quiet day in Folio)',
    '', '**How did today feel?**', '',
    '', '**What went well**', '- ',
    '', '**What was hard**', '- ',
    '', '**What I learned**', '- ',
    '', '**Grateful for**', '1. ', '2. ', '3. ',
    '', '**Tomorrow\'s top 3**', '1. ', '2. ', '3. ',
    '', '**Letting go of**', '',
  ].join('\n');
}

function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date - start) / 86400000);
}
function dailyPrompt(date = new Date()) {
  const h = date.getHours();
  const d = dayOfYear(date);
  /* Deep prompts surface every ~4 days to avoid fatigue */
  if (d % 4 === 0) return PROMPTS_DEEP[d % PROMPTS_DEEP.length];
  const pool = h < 14 ? PROMPTS_MORNING : PROMPTS_EVENING;
  return pool[d % pool.length];
}
function computeStreak(entries) {
  const days = new Set(entries.map(e => e.date));
  let streak = 0;
  let cursor = new Date();
  if (!days.has(todayKey())) cursor = new Date(Date.now() - 86400000);
  while (days.has(fmtKey(cursor))) { streak++; cursor = new Date(cursor.getTime() - 86400000); }
  return streak;
}
function entriesOnThisDay(entries, date = new Date()) {
  const mmdd = `${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const thisYear = date.getFullYear();
  return entries
    .filter(e => e.date && e.date.slice(5) === mmdd && Number(e.date.slice(0,4)) !== thisYear)
    .map(e => ({ ...e, yearsAgo: thisYear - Number(e.date.slice(0,4)) }))
    .sort((a,b) => a.yearsAgo - b.yearsAgo);
}

/* ── MarkdownView ── */
function MarkdownView({ content, onCheckboxToggle, compact=false }) {
  const html = useMemo(() => renderMd(content), [content]);
  const ref = useRef(null);
  const handleClick = e => {
    if (!onCheckboxToggle) return;
    const tick = e.target.closest('.tick');
    if (!tick) return;
    const allTicks = [...(ref.current?.querySelectorAll('.md-todo .tick') || [])];
    const idx = allTicks.indexOf(tick);
    if (idx !== -1) onCheckboxToggle(idx);
  };
  return (
    <div ref={ref} className={compact?'md-view md-compact':'md-view'} dangerouslySetInnerHTML={{__html: html || ''}} onClick={handleClick}/>
  );
}

/* ── CodeBlock ── */
function CodeBlock({ value='', lang='javascript', onChange, onLangChange, bare=false }) {
  const taRef  = useRef(null);
  const preRef = useRef(null);
  const gutRef = useRef(null);
  const lines  = value.split('\n');
  const lineCount = Math.max(lines.length, 1);
  const h = lineCount * 21 + 28;   /* a one-liner stays one line tall */
  const gutW = Math.max(36, String(lineCount).length * 9 + 20);

  const langSafe = safeLang(lang);
  const langColor = LANG_COLORS[langSafe] || LANG_COLORS.plaintext;
  const highlighted = useMemo(() => {
    if (!window.Prism || !Prism.languages[langSafe]) return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return Prism.highlight(value, Prism.languages[langSafe], langSafe);
  }, [value, langSafe]);

  const sync = () => {
    if (preRef.current && taRef.current) preRef.current.scrollTop = taRef.current.scrollTop;
    if (gutRef.current  && taRef.current) gutRef.current.scrollTop  = taRef.current.scrollTop;
  };

  return (
    <div style={{marginTop:4}}>
      {/* `bare` drops the language/copy header — used when this is nested as
          the source editor inside MermaidBlock, which supplies its own. */}
      {!bare && (
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
        <span style={{width:8,height:8,borderRadius:99,background:langColor,flexShrink:0}}/>
        <select value={safeLang(lang)} onChange={e=>onLangChange(e.target.value)}
          style={{background:'var(--bg-surface)',border:`1px solid ${langColor}55`,borderRadius:6,color:langColor,fontSize:11,padding:'3px 8px',fontFamily:'Manrope,sans-serif',cursor:'pointer'}}>
          {LANGS.map(l=><option key={l} value={l}>{l}</option>)}
        </select>
        <button onClick={()=>navigator.clipboard.writeText(value)} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',display:'flex',alignItems:'center',gap:3,fontSize:11}}>
          <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          copy
        </button>
      </div>
      )}
      <div className="code-wrap" style={{height:h,display:'flex',borderTop:`2px solid ${langColor}`}}>
        <div ref={gutRef} style={{width:gutW,flexShrink:0,overflowY:'hidden',padding:'12px 8px 12px 10px',textAlign:'right',fontFamily:'"JetBrains Mono",monospace',fontSize:'12.5px',lineHeight:'1.6',color:'var(--text-muted)',userSelect:'none',background:'var(--bg-sidebar)',borderRight:'1px solid var(--border)'}}>
          {Array.from({length:lineCount},(_,i)=><div key={i}>{i+1}</div>)}
        </div>
        <div style={{flex:1,position:'relative',overflow:'hidden'}}>
          <pre ref={preRef} className={`language-${langSafe}`} style={{margin:0,height:'100%',overflow:'hidden',padding:'12px 16px'}}>
            <code className={`language-${langSafe}`} dangerouslySetInnerHTML={{__html:highlighted+'\n'}}/>
          </pre>
          <textarea ref={taRef} value={value} onChange={e=>onChange(e.target.value)} onScroll={sync} spellCheck={false}/>
        </div>
      </div>
    </div>
  );
}

/* ── MermaidBlock — a ```mermaid fence rendered as a diagram ──
   The source stays plain text in the note body, so diagrams remain
   searchable, syncable and diffable like everything else — only the
   presentation changes. */
const MERMAID_STARTER = `flowchart TD
    A[Start] --> B{Condition?}
    B -->|Yes| C[Do the thing]
    B -->|No| D[Skip it]
    C --> E[Done]
    D --> E`;

function MermaidBlock({ value, onChange, onLangChange }) {
  const [svg, setSvg]         = useState('');
  const [error, setError]     = useState(null);
  const [editing, setEditing] = useState(() => !value.trim());
  const [themeTick, setThemeTick] = useState(0);
  /* Rendering is debounced so a long diagram isn't re-parsed on every
     keystroke while you type it. */
  const [debounced, setDebounced] = useState(value);
  const seqRef = useRef(0);
  const idRef  = useRef('mmd-' + uid());

  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), 350);
    return () => clearTimeout(t);
  }, [value]);

  useEffect(() => {
    const onThemeChange = () => setThemeTick(t => t + 1);
    window.addEventListener('folio-theme-change', onThemeChange);
    return () => window.removeEventListener('folio-theme-change', onThemeChange);
  }, []);

  useEffect(() => {
    const code = debounced.trim();
    if (!code) { setSvg(''); setError(null); return; }
    let dead = false;
    const my = ++seqRef.current;
    (async () => {
      try {
        /* Unique id per render: mermaid uses it for the SVG's internal element
           ids, and reusing one makes two diagrams on a page collide. */
        const out = await renderMermaid(code, `${idRef.current}-${my}`);
        if (dead || my !== seqRef.current) return;
        setSvg(out); setError(null);
      } catch (e) {
        if (dead || my !== seqRef.current) return;
        /* Keep the last good SVG on screen rather than blanking the diagram
           mid-edit — an in-progress line is almost always transiently invalid. */
        setError(String(e?.message || e).split('\n').slice(0, 3).join(' ').trim() || 'Invalid diagram syntax');
      }
    })();
    return () => { dead = true; };
  }, [debounced, themeTick]);

  const downloadSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'diagram.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const btn = { background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', display:'flex', alignItems:'center', gap:3, fontSize:11, fontFamily:'Manrope,sans-serif', padding:0 };

  return (
    <div style={{marginTop:4}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:6,flexWrap:'wrap'}}>
        <span style={{width:8,height:8,borderRadius:99,background:LANG_COLORS.mermaid,flexShrink:0}}/>
        <select value="mermaid" onChange={e=>onLangChange(e.target.value)}
          style={{background:'var(--bg-surface)',border:`1px solid ${LANG_COLORS.mermaid}55`,borderRadius:6,color:LANG_COLORS.mermaid,fontSize:11,padding:'3px 8px',fontFamily:'Manrope,sans-serif',cursor:'pointer'}}>
          {LANGS.map(l=><option key={l} value={l}>{l}</option>)}
        </select>
        <button onClick={()=>setEditing(v=>!v)} style={{...btn,color:editing?'var(--accent)':'var(--text-secondary)'}}>
          <span style={{width:12,height:12,display:'flex'}}>{Ic.code}</span>{editing ? 'hide source' : 'edit'}
        </button>
        {svg && <button onClick={downloadSvg} style={btn}>
          <span style={{width:12,height:12,display:'flex'}}>{Ic.img}</span>SVG
        </button>}
        <button onClick={()=>navigator.clipboard.writeText(value)} style={btn}>
          <span style={{width:12,height:12,display:'flex'}}>{Ic.copy}</span>copy
        </button>
        {error && <span style={{fontSize:10.5,color:'var(--danger)',minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={error}>{error}</span>}
      </div>

      {/* Rendered diagram. Scrolls horizontally rather than squashing — a wide
          flowchart stays readable instead of being crushed to fit. */}
      {svg
        ? <div className="mermaid-view scrollbar"
            style={{background:'var(--bg-surface)',border:`1px solid ${error?'var(--danger)':'var(--border)'}`,borderRadius:10,padding:'14px 12px',overflowX:'auto',textAlign:'center'}}
            dangerouslySetInnerHTML={{__html: svg}}/>
        : <div style={{background:'var(--bg-surface)',border:`1px solid ${error?'var(--danger)':'var(--border)'}`,borderRadius:10,padding:'18px 14px',fontSize:12,color:error?'var(--danger)':'var(--text-muted)'}}>
            {error || (debounced.trim() ? 'Rendering diagram…' : 'Empty diagram — add some mermaid syntax below.')}
          </div>}

      {editing && (
        <div style={{marginTop:8}}>
          <CodeBlock value={value} lang="plaintext" onChange={onChange} onLangChange={()=>{}} bare/>
        </div>
      )}
    </div>
  );
}

/* ── ContextMenu ── */
function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const onDown = e => { if (!ref.current?.contains(e.target)) onClose(); };
    const onKey  = e => { if (e.key === 'Escape') onClose(); };
    setTimeout(() => {
      document.addEventListener('mousedown', onDown);
      document.addEventListener('contextmenu', onDown);
      document.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('contextmenu', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  // Keep menu inside viewport
  const vpW = window.innerWidth, vpH = window.innerHeight;
  const menuW = 180, menuH = items.length * 36 + 12;
  const left = x + menuW > vpW ? vpW - menuW - 8 : x;
  const top  = y + menuH > vpH ? vpH - menuH - 8 : y;
  return ReactDOM.createPortal(
    <div ref={ref} className="ctx-menu" style={{left,top}}>
      {items.map((item,i) => item === 'sep'
        ? <div key={i} className="ctx-sep"/>
        : <div key={item.label} className={`ctx-item${item.danger?' danger':''}`}
            onClick={()=>{ item.fn(); onClose(); }}>
            {item.icon&&<span style={{width:14,display:'flex',alignItems:'center',flexShrink:0}}>{item.icon}</span>}
            {item.label}
          </div>
      )}
    </div>,
    document.body
  );
}

/* ── EmojiPicker ── */
const EMOJI_CATS = [
  { label:'★ Quick',   emojis:'📝💡🔬📚🎯🔧🗓⭐🚀🧠🔐📌🗺🎨🛠📊📋✅🔖💼🏆🌟💬🔔📎🖊️📐🧩🪄🗒️' },
  { label:'😀 Faces',  emojis:'😀😁😂🥹😊😇🥰😍🤩😘😋😎🤔🤭😴🥱😪🤤🥴😵🤯🥳😅😆🤣🙂🙃😉😌😛😝😜🤗🫡😶😐😑😏😒🙄😬🤥😌😔😪😮😦😧😨😰😥😢😭😱😖😣😞😓😩😫🥺😢' },
  { label:'👋 People', emojis:'👋🤚🖐✋👌🤌🤏✌️🤞🫰🤟🤘🤙👈👉👆👇☝️👍👎✊👊🤛🤜🫳🤝🫶🙌👏🙏💪🦾🖊✍️💅🤳' },
  { label:'🐶 Animals',emojis:'🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🙈🙉🙊🐔🐧🐦🦆🦅🦉🐺🐗🦋🐌🐛🦎🐍🐢🦕🦖🐙🦑🦐🐟🐬🐳🐘🦏🦛🦒🦓🐃🐄🐎🐖🐏🐑🦙🐐🦌🐕🐈🐓🦃🕊🐇🦔🐾🐉🌾🌵🌴🌳🌲🍀🌿🍃🌱🌺🌸🌼🌻🌹🌷🍄🌰' },
  { label:'🍎 Food',   emojis:'🍎🍊🍋🍌🍍🥭🍓🍇🍉🍑🍒🫐🥝🍅🫒🥥🥑🍆🥔🥕🌽🥜🧅🧄☕🍵🧋🍺🍻🥂🍷🥃🍹🧃🥤🧊🍕🍔🌮🌯🥙🧆🍜🍱🍣🍛🥘🫕🍲🥗🍿🧁🎂🍰🍩🍪🍫🍬🍭🍮🍯' },
  { label:'⚽ Sport',  emojis:'⚽🏀🏈⚾🎾🏐🏉🎱🏓🏸🏒🥊🥋🎿⛸🛹🛷🥌🎯🎳🎮🕹🎲🎰🧩🎭🎬🎥🎞🎤🎧🎼🎵🎶🎸🥁🎹🎺🎻🪘🪗🎨🖌🖍✏️' },
  { label:'🌍 Places', emojis:'✈️🚀🛸🚁🚂🚢🚤🛳🚗🚕🚙🛻🚌🚎🚑🚒🛴🛵🏍🚲🏠🏡🏢🏛🏗🏰🏯🗼🗽⛩🕌🕍⛪🗺🌋⛰🏔🏕🏖🏝🌅🌄🌠🎇🎆🌇🌆🌃🌌🌉🌁⛅🌦🌧⛈🌩🌨❄️☃️⛄🌊💨' },
  { label:'💡 Objects',emojis:'💡🔦🕯📱💻⌨️🖥🖨🖱📷📸📹🎥📞☎️📟📠📺📻🔋🔌💿📀💾📦📫📬📭📮🗃🗄🗑🔒🔓🔑🗝🔨⛏🔧🔩⚙️🛠🪛🪚🔗📏📐✂️🗂📁📂🗒🗓📊📈📉📰📜📋🔖🏷📌📍🖊✒️' },
  { label:'💜 Symbols',emojis:'❤️🧡💛💚💙💜🖤🤍🤎💕💞💓💗💖💘💝💟✅❌⭕❓❗💯🔴🟠🟡🟢🔵🟣⚫⚪🔶🔷🔸🔹🔺🔻⬆️⬇️⬅️➡️↗️↘️↙️↖️↕️↔️🔄🔃▶️⏩⏪⏫⏬🔔🔕♻️🔅🔆📶🔱⚜️🔰🆕🆓🆙🆒' },
];

function EmojiPicker({ onSelect, onClose }) {
  const ref = useRef(null);
  const [tab, setTab] = useState(0);
  const total = EMOJI_CATS.length;

  const prev = () => setTab(t => (t - 1 + total) % total);
  const next = () => setTab(t => (t + 1) % total);

  useEffect(() => {
    const onOutside = e => { if (!ref.current?.contains(e.target)) onClose(); };
    setTimeout(() => document.addEventListener('mousedown', onOutside), 0);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); prev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      if (e.key === 'Escape')     { onClose(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const emojis = [...EMOJI_CATS[tab].emojis];
  const navBtn = { background:'none', border:'none', color:'var(--text-secondary)', fontSize:18, cursor:'pointer', padding:'0 8px', lineHeight:1, borderRadius:5, flexShrink:0, transition:'color 100ms' };

  return (
    <div ref={ref} style={{position:'absolute',top:'calc(100% + 6px)',left:0,zIndex:200,background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:12,padding:'10px',width:290,maxWidth:'calc(100vw - 20px)',boxShadow:'0 12px 40px rgba(0,0,0,.8)'}}>

      {/* Category nav row */}
      <div style={{display:'flex',alignItems:'center',gap:2,marginBottom:7}}>
        <button onClick={prev} style={navBtn}
          onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'}
          onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>‹</button>
        <div style={{flex:1,textAlign:'center',fontSize:11.5,fontWeight:700,color:'var(--text-primary)',fontFamily:'Manrope,sans-serif',letterSpacing:'.01em',userSelect:'none'}}>
          {EMOJI_CATS[tab].label}
        </div>
        <button onClick={next} style={navBtn}
          onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'}
          onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>›</button>
      </div>

      {/* Dot indicators */}
      <div style={{display:'flex',justifyContent:'center',gap:4,marginBottom:8}}>
        {EMOJI_CATS.map((_,i)=>(
          <button key={i} onClick={()=>setTab(i)} style={{width:i===tab?14:5,height:5,borderRadius:99,background:i===tab?'var(--accent)':'var(--border-strong)',border:'none',padding:0,cursor:'pointer',transition:'all 180ms',flexShrink:0}}/>
        ))}
      </div>

      {/* Emoji grid */}
      <div style={{display:'flex',flexWrap:'wrap',maxHeight:190,overflowY:'auto',gap:1}}>
        {emojis.map((em,i)=>(
          <button key={i} onClick={()=>{onSelect(em);onClose();}}
            title={em}
            style={{background:'none',border:'none',fontSize:21,cursor:'pointer',padding:'4px 5px',borderRadius:6,lineHeight:1,transition:'background 80ms'}}
            onMouseEnter={e=>e.currentTarget.style.background='var(--border-strong)'}
            onMouseLeave={e=>e.currentTarget.style.background='none'}>
            {em}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── date + tag popover primitives ── */
const MCAL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MCAL_DAYS   = ['M','T','W','T','F','S','S'];

/* ── Popover ───────────────────────────────────────────────────────────────
   Anchored floating panel, rendered through a portal into <body>.

   The portal is the point: an absolutely-positioned panel inside a narrow
   scrolling column (the notes list, a task row) gets clipped by that column's
   own bounds, which is how the notes date picker ended up half off-screen.
   Out here it only has to fit the viewport, and it flips above or slides
   sideways to do that.                                                     */
function Popover({ anchorRef, onClose, children, width = 250, align = 'start', gap = 6 }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const h  = ref.current?.offsetHeight || 300;
      const vw = window.innerWidth, vh = window.innerHeight, m = 8;

      let left = align === 'end' ? a.right - width : a.left;
      left = Math.max(m, Math.min(left, vw - width - m));

      /* Below by default; above when that would run off the bottom and there
         is more room up top. */
      const below = a.bottom + gap;
      const top   = (below + h > vh - m && a.top - gap - h > m) ? a.top - gap - h : below;

      setPos({ left, top: Math.max(m, Math.min(top, vh - h - m)), maxHeight: vh - 2 * m });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchorRef, width, align, gap]);

  useEffect(() => {
    const onDown = e => {
      if (ref.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onClose();
    };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    setTimeout(() => document.addEventListener('mousedown', onDown), 0);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose, anchorRef]);

  return ReactDOM.createPortal(
    <div ref={ref} style={{position:'fixed',zIndex:400,width,left:pos?.left ?? -9999,top:pos?.top ?? -9999,
                           maxHeight:pos?.maxHeight,overflow:'auto',visibility:pos?'visible':'hidden',
                           background:'var(--modal-bg)',color:'var(--text-primary)',
                           border:'1px solid var(--glass-border)',borderRadius:'var(--r-md)',boxShadow:'var(--shadow-3)',
                           padding:8,animation:'popIn 160ms var(--ease) both'}}
      className="scrollbar">
      {children}
    </div>,
    document.body,
  );
}

/* ── Tag suggestions under a tag box ──
   Drawn in a portal at fixed position, next to the box. Inside the card it
   belonged to, any later card (the Journal's filter card, a note's toolbar)
   painted over it — glass cards each start their own stacking layer, so no
   z-index on the list could win. Flips above the box when there's no room. */
function TagSuggest({ anchorRef, tags, onPick }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const h = ref.current?.offsetHeight || 200, vh = window.innerHeight, vw = window.innerWidth, m = 8;
      const below = a.bottom + 4;
      const top = below + h > vh - m && a.top - 4 - h > m ? a.top - 4 - h : below;
      setPos({ left:Math.max(m, Math.min(a.left, vw - 180 - m)), top });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchorRef, tags.length]);
  if (!tags.length) return null;
  return ReactDOM.createPortal(
    <div ref={ref} className="tag-suggest" role="listbox" aria-label="Tag suggestions"
      style={{ left:pos?.left ?? -9999, top:pos?.top ?? -9999, visibility:pos ? 'visible' : 'hidden' }}>
      {tags.map(t => (
        <div key={t} role="option" aria-selected="false" className="tag-suggest-item"
          onMouseDown={e => { e.preventDefault(); onPick(t); }}>
          <span style={{ width:7, height:7, borderRadius:99, background:tagColor(t), flexShrink:0, display:'inline-block' }}/>
          <span>{t}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/* ── Due-date shortcuts ──
   Weeks run Monday–Sunday; a "work week" ends on Friday. Shortcuts already in
   the past are dropped (on a Saturday, "end of this work week" has gone, so
   the first one offered is next Friday), as are repeats of an earlier date. */
function duePresets(now = new Date()) {
  const today = fmtKey(now);
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
  const wk = n => fmtKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + n));
  const day = n => fmtKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  const monthEnd = m => fmtKey(new Date(now.getFullYear(), now.getMonth() + m + 1, 0));
  const all = [
    { label:'Today',                 key:today },
    { label:'Tomorrow',              key:day(1) },
    { label:'End of work week',      key:wk(4) },
    { label:'End of this week',      key:wk(6) },
    { label:'End of next work week', key:wk(11) },
    { label:'End of next week',      key:wk(13) },
    { label:'In 2 work weeks',       key:wk(18) },
    { label:'End of month',          key:monthEnd(0) },
    { label:'End of next month',     key:monthEnd(1) },
  ];
  const seen = new Set();
  return all.filter(p => {
    if (p.key < today || (p.key === today && p.label !== 'Today') || seen.has(p.key)) return false;
    seen.add(p.key); return true;
  });
}
const shortDay = k => parseKey(k).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' });

/* ── DateField ─────────────────────────────────────────────────────────────
   Replaces <input type="date">. The native control renders as whatever the OS
   decides — a grey dd/mm/yyyy stub on desktop Chrome with a picker that owes
   nothing to the rest of the app — so it was the one control on the page that
   always looked borrowed. This one shows the date the way the task rows do
   ("Today", "Tomorrow", "Mon 24 Aug") and opens the app's own calendar.    */
function DateField({ value, onChange, placeholder = 'Add date', allowClear = true, tone, presets, ariaLabel, min, max }) {
  const btnRef = useRef(null);
  const [open, setOpen] = useState(false);
  const overdue = value && value < todayKey();
  return (
    <>
      <button ref={btnRef} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}${value ? ': ' + friendlyDate(value) : ''}` : undefined}
        data-value={value || ''}
        className="pill" style={{gap:7,color:value ? (tone || (overdue ? 'var(--danger)' : 'var(--text-primary)')) : 'var(--text-secondary)'}}>
        <svg style={{width:12,height:12,flexShrink:0,opacity:.85}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        {value ? friendlyDate(value) : placeholder}
      </button>
      {open && (
        <Popover anchorRef={btnRef} onClose={() => setOpen(false)} width={presets === 'due' ? 300 : 252}>
          <CalendarPanel value={value} allowClear={allowClear} presets={presets} min={min} max={max}
            onPick={k => { onChange(k); setOpen(false); }}
            onClear={() => { onChange(''); setOpen(false); }}/>
        </Popover>
      )}
    </>
  );
}

/* The calendar grid itself, shared by DateField and the notes date filter, so
   picking a date looks the same everywhere it happens. */
function CalendarPanel({ value, onPick, onClear, allowClear = true, clearLabel = 'Clear', presets, min, max }) {
  const init = value ? parseKey(value) : new Date();
  const [view, setView] = useState(new Date(init.getFullYear(), init.getMonth(), 1));
  const yr = view.getFullYear(), mo = view.getMonth();
  const firstDow = monIdx(new Date(yr, mo, 1).getDay());
  const days  = new Date(yr, mo + 1, 0).getDate();
  const cells = Array(firstDow).fill(null).concat(Array.from({length:days},(_,i)=>i+1));
  const shift = d => { const x = new Date(); x.setDate(x.getDate()+d); return fmtKey(x); };

  const navBtn = {background:'none',border:'none',color:'var(--text-secondary)',fontSize:16,cursor:'pointer',
                  lineHeight:1,padding:'2px 8px',borderRadius:'var(--r-pill)',fontFamily:'Manrope,sans-serif'};

  return (
    <div>
      {/* Shortcuts first: most dates you set are one of these three, and
          reaching them through the grid is three interactions instead of one. */}
      {presets === 'due' ? (
        <div className="due-presets" role="group" aria-label="Quick due dates">
          {duePresets().map(p => (
            <button key={p.label} type="button" onClick={() => onPick(p.key)} aria-pressed={value === p.key}
              className={`due-preset${value === p.key ? ' on' : ''}`} title={shortDay(p.key)}>
              <span>{p.label}</span><span className="due-preset-date">{shortDay(p.key)}</span>
            </button>
          ))}
        </div>
      ) : (
      <div style={{display:'flex',gap:5,marginBottom:8}}>
        {[['Today',0],['Tomorrow',1],['Next week',7]].map(([label,d])=>(
          <button key={label} type="button" onClick={()=>onPick(shift(d))} className="pill"
            style={{flex:1,justifyContent:'center',padding:'5px 6px',fontSize:11,
                    ...(value===shift(d)?{background:'var(--accent)',color:'#fff'}:{})}}>{label}</button>
        ))}
      </div>
      )}

      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:6}}>
        <button type="button" onClick={()=>setView(new Date(yr,mo-1,1))} style={navBtn} aria-label="Previous month">‹</button>
        <span style={{fontSize:12.5,fontWeight:700,color:'var(--text-primary)'}}>{MCAL_MONTHS[mo]} {yr}</span>
        <button type="button" onClick={()=>setView(new Date(yr,mo+1,1))} style={navBtn} aria-label="Next month">›</button>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2,marginBottom:3}}>
        {MCAL_DAYS.map((d,i)=><div key={i} style={{textAlign:'center',fontSize:10,color:'var(--text-secondary)',fontWeight:700,padding:'2px 0'}}>{d}</div>)}
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2}}>
        {cells.map((d,i)=>{
          if (!d) return <div key={i}/>;
          const key = fmtKey(new Date(yr,mo,d));
          const sel = key === value, isToday = key === todayKey();
          return (
            <button key={i} type="button" data-k={key} disabled={(min && key < min) || (max && key > max) || undefined}
              onClick={()=>onPick(sel && allowClear ? '' : key)}
              style={{opacity:((min && key < min) || (max && key > max)) ? .3 : 1,background:sel?'var(--accent)':'none',border:'1px solid '+(isToday&&!sel?'var(--accent-ring)':'transparent'),
                      borderRadius:'var(--r-pill)',color:sel?'#fff':isToday?'var(--accent)':'var(--text-tertiary)',
                      fontSize:11.5,padding:'5px 0',cursor:'pointer',transition:'background 100ms var(--ease)',
                      textAlign:'center',lineHeight:1.4,fontFamily:'Manrope,sans-serif',fontWeight:sel||isToday?700:500}}
              onMouseEnter={e=>{ if(!sel) e.currentTarget.style.background='var(--fill-hover)'; }}
              onMouseLeave={e=>{ if(!sel) e.currentTarget.style.background='none'; }}>
              {d}
            </button>
          );
        })}
      </div>
      {allowClear && value && (
        <button type="button" onClick={onClear} className="btn-ghost"
          style={{marginTop:8,width:'100%',fontSize:11.5,padding:'6px'}}>{clearLabel}</button>
      )}
    </div>
  );
}

/* ── TagEditor ─────────────────────────────────────────────────────────────
   Adding a tag used to mean typing into a 1-character-wide box and trusting a
   <datalist> to offer the tags you already had — which meant re-typing an
   existing tag was as likely as reusing it, and typos quietly became new
   tags. This shows what already exists, ticks off what's applied, and only
   offers to create when nothing matches.                                   */
function TagEditor({ tags = [], allTags = [], onChange, label = 'Tag', compact }) {
  const btnRef = useRef(null);
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim().replace(/^#+/, '');
  const applied = new Set(tags);
  /* What's already on the item sorts to the top, so opening the picker answers
     "what does this have?" before you've read a single row. Tags applied but
     never registered elsewhere still appear, or removing one would be
     impossible from here. */
  const options = [...new Set([...tags, ...allTags])]
    .filter(t => t.replace(/^#/,'').toLowerCase().includes(q.toLowerCase()))
    .sort((a,b) => (applied.has(b) ? 1 : 0) - (applied.has(a) ? 1 : 0) || a.localeCompare(b));
  const canCreate = q.length > 0 && !allTags.some(t => t.toLowerCase() === ('#'+q).toLowerCase());

  const toggle = t => onChange(applied.has(t) ? tags.filter(x => x !== t) : [...tags, t]);
  const create = () => {
    const clean = '#' + q.replace(/\s+/g, '-');
    if (!applied.has(clean)) onChange([...tags, clean]);
    setQuery('');
  };

  return (
    <>
      <button ref={btnRef} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="pill" title="Add or remove tags"
        style={compact ? {padding:'3px 9px',fontSize:11,gap:4} : {gap:5}}>
        <svg style={{width:11,height:11,flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        {label}
      </button>
      {open && (
        <Popover anchorRef={btnRef} onClose={() => { setOpen(false); setQuery(''); }} width={230}>
          <input autoFocus value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (canCreate) create(); else if (options[0]) toggle(options[0]); } }}
            placeholder="Find or create…" className="input" style={{marginBottom:6,fontSize:12.5,padding:'7px 10px'}}/>
          <div className="scrollbar" style={{maxHeight:220,overflowY:'auto',display:'flex',flexDirection:'column',gap:1}}>
            {options.map(t => {
              const on = applied.has(t);
              return (
                <button key={t} type="button" onClick={() => toggle(t)}
                  style={{display:'flex',alignItems:'center',gap:8,padding:'7px 9px',borderRadius:'var(--r-xs)',border:'none',
                          background:'transparent',cursor:'pointer',fontFamily:'Manrope,sans-serif',fontSize:12.5,
                          color:on?'var(--text-primary)':'var(--text-tertiary)',textAlign:'left',width:'100%'}}
                  onMouseEnter={e => e.currentTarget.style.background='var(--fill-hover)'}
                  onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                  <span style={{width:8,height:8,borderRadius:99,background:tagColor(t),flexShrink:0}}/>
                  <span style={{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t}</span>
                  {on && <svg style={{width:12,height:12,color:'var(--accent)',flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                </button>
              );
            })}
            {canCreate && (
              <button type="button" onClick={create}
                style={{display:'flex',alignItems:'center',gap:8,padding:'7px 9px',borderRadius:'var(--r-xs)',border:'none',
                        background:'transparent',cursor:'pointer',fontFamily:'Manrope,sans-serif',fontSize:12.5,
                        color:'var(--accent)',textAlign:'left',width:'100%'}}
                onMouseEnter={e => e.currentTarget.style.background='var(--fill-hover)'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                <svg style={{width:11,height:11,flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                <span style={{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>Create #{q.replace(/\s+/g,'-')}</span>
              </button>
            )}
            {!options.length && !canCreate && <div style={{fontSize:12,color:'var(--text-muted)',padding:'8px 9px'}}>No tags yet.</div>}
          </div>
        </Popover>
      )}
    </>
  );
}

/* ── JournalDatePicker — the same idea as CalendarPanel, but with year
   stepping («/»), since browsing a journal reasonably means jumping whole
   years back, not just months. Selecting a day hands its key up and closes. ── */
function JournalDatePicker({ value, onChange, onClose }) {
  const ref = useRef(null);
  const init = value ? parseKey(value) : new Date();
  const [view, setView] = useState(new Date(init.getFullYear(), init.getMonth(), 1));
  const [typed, setTyped]       = useState('');
  const [typedErr, setTypedErr] = useState(false);
  useEffect(() => {
    const h = e => { if (!ref.current?.contains(e.target)) onClose(); };
    setTimeout(() => document.addEventListener('mousedown', h), 0);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  /* Typing a date jumps straight there — clicking « » to walk from "now" back
     to, say, 1999 is dozens of clicks. Same DD/MM/YYYY order the app already
     displays dates in (en-GB), so it matches what you see everywhere else. */
  const submitTyped = () => {
    const dt = parseTypedDateDMY(typed);
    if (!dt) { setTypedErr(true); return; }
    onChange(fmtKey(dt));
    onClose();
  };
  const yr = view.getFullYear(), mo = view.getMonth();
  const firstDow = monIdx(new Date(yr, mo, 1).getDay());
  const days     = new Date(yr, mo + 1, 0).getDate();
  const cells    = Array(firstDow).fill(null).concat(Array.from({length:days},(_,i)=>i+1));
  const navBtn = { background:'none', border:'none', color:'var(--text-secondary)', fontSize:15, cursor:'pointer', lineHeight:1, padding:'0 4px', borderRadius:5 };
  return (
    <div ref={ref} style={{position:'absolute',top:'calc(100% + 4px)',left:0,zIndex:200,background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:12,padding:'12px 12px 10px',width:224,boxShadow:'0 12px 40px rgba(0,0,0,.8)'}}>
      <form onSubmit={e=>{e.preventDefault();submitTyped();}} style={{display:'flex',gap:6,marginBottom:10}}>
        <input value={typed} onChange={e=>{setTyped(e.target.value);setTypedErr(false);}}
          placeholder="DD/MM/YYYY" inputMode="numeric" autoFocus
          style={{flex:1,minWidth:0,background:'var(--bg-base)',border:`1px solid ${typedErr?'var(--danger)':'var(--border-strong)'}`,borderRadius:6,padding:'6px 8px',color:'var(--text-primary)',fontSize:12,outline:'none',fontFamily:'"JetBrains Mono",monospace'}}/>
        <button type="submit" style={{background:'var(--accent)',border:'none',borderRadius:6,color:'#fff',padding:'0 10px',fontSize:11,fontWeight:600,cursor:'pointer',flexShrink:0}}>Go</button>
      </form>
      {typedErr && <div style={{fontSize:10.5,color:'var(--danger)',marginTop:-6,marginBottom:8}}>Enter a valid date as DD/MM/YYYY</div>}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
        <div style={{display:'flex'}}>
          <button onClick={()=>setView(new Date(yr-1,mo,1))} title="Previous year" style={navBtn} onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'} onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>«</button>
          <button onClick={()=>setView(new Date(yr,mo-1,1))} title="Previous month" style={navBtn} onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'} onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>‹</button>
        </div>
        <span style={{fontSize:12,fontWeight:700,color:'var(--text-primary)'}}>{MCAL_MONTHS[mo]} {yr}</span>
        <div style={{display:'flex'}}>
          <button onClick={()=>setView(new Date(yr,mo+1,1))} title="Next month" style={navBtn} onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'} onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>›</button>
          <button onClick={()=>setView(new Date(yr+1,mo,1))} title="Next year" style={navBtn} onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'} onMouseLeave={e=>e.currentTarget.style.color='var(--text-secondary)'}>»</button>
        </div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2,marginBottom:3}}>
        {MCAL_DAYS.map((d,i)=><div key={i} style={{textAlign:'center',fontSize:10,color:'var(--text-secondary)',fontWeight:700,padding:'2px 0'}}>{d}</div>)}
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2}}>
        {cells.map((d,i)=>{
          if (!d) return <div key={i}/>;
          const key = fmtKey(new Date(yr,mo,d));
          const sel = key === value;
          const isToday = key === todayKey();
          return (
            <button key={i} onClick={()=>{ onChange(key); onClose(); }}
              style={{background:sel?'var(--accent)':isToday&&!sel?'var(--bg-surface)':'none',border:isToday&&!sel?'1px solid #818cf840':'1px solid transparent',borderRadius:6,color:sel?'#fff':isToday?'var(--accent)':'var(--text-tertiary)',fontSize:11,padding:'4px 0',cursor:'pointer',transition:'all 80ms',textAlign:'center',lineHeight:1.4}}
              onMouseEnter={e=>{ if(!sel) e.currentTarget.style.background='var(--border-strong)'; }}
              onMouseLeave={e=>{ if(!sel) e.currentTarget.style.background=isToday?'var(--bg-surface)':'none'; }}>
              {d}
            </button>
          );
        })}
      </div>
      <button onClick={()=>{ onChange(todayKey()); onClose(); }} style={{marginTop:8,width:'100%',background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:11,padding:'5px',cursor:'pointer',fontFamily:'Manrope,sans-serif',transition:'all 110ms'}} onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--accent)';e.currentTarget.style.color='var(--accent)';}} onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border-strong)';e.currentTarget.style.color='var(--text-secondary)';}}>Jump to today</button>
    </div>
  );
}

/* ── JournalWeekNav — the Journal feed always shows exactly one Monday–Sunday
   week; this steps which one. Week is the primary unit (‹ ›), Month/Year
   buttons jump several weeks at a time, and the calendar icon jumps straight
   to an arbitrary date's week. ── */
function JournalWeekNav({ viewDate, onChange }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const { startKey, endKey } = weekRangeKeys(viewDate);
  const isThisWeek = startKey === weekRangeKeys(todayKey()).startKey;
  const shiftDays = n => onChange(fmtKey(new Date(parseKey(viewDate).getTime() + n*86400000)));
  const shiftMonths = n => { const d = parseKey(viewDate); onChange(fmtKey(new Date(d.getFullYear(), d.getMonth()+n, d.getDate()))); };
  const shiftYears  = n => { const d = parseKey(viewDate); onChange(fmtKey(new Date(d.getFullYear()+n, d.getMonth(), d.getDate()))); };
  const navBtn = { background:'var(--bg-surface)', border:'1px solid var(--border)', borderRadius:6, color:'var(--text-secondary)', fontSize:11.5, padding:'5px 8px', cursor:'pointer', fontFamily:'Manrope,sans-serif', display:'flex', alignItems:'center', gap:3, whiteSpace:'nowrap' };
  return (
    <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:6,marginBottom:18,maxWidth:900}}>
      <button onClick={()=>shiftYears(-1)} title="Previous year" style={navBtn}>« Year</button>
      <button onClick={()=>shiftMonths(-1)} title="Previous month" style={navBtn}>‹ Month</button>
      <button onClick={()=>shiftDays(-7)} title="Previous week" style={navBtn}>‹ Week</button>
      <div style={{position:'relative'}}>
        <button onClick={()=>setPickerOpen(v=>!v)} style={{...navBtn,color:'var(--text-primary)',fontWeight:600,minWidth:100,justifyContent:'center'}}>
          <span style={{width:12,height:12,display:'flex'}}>{Ic.cal}</span> {weekLabel(startKey,endKey)}
        </button>
        {pickerOpen && <JournalDatePicker value={viewDate} onChange={onChange} onClose={()=>setPickerOpen(false)}/>}
      </div>
      <button onClick={()=>shiftDays(7)} title="Next week" style={navBtn}>Week ›</button>
      <button onClick={()=>shiftMonths(1)} title="Next month" style={navBtn}>Month ›</button>
      <button onClick={()=>shiftYears(1)} title="Next year" style={navBtn}>Year »</button>
      {!isThisWeek && (
        <button onClick={()=>onChange(todayKey())} style={{...navBtn,color:'var(--accent)',borderColor:'var(--accent)'}}>This week</button>
      )}
    </div>
  );
}

/* ── PdfView ─────────────────────────────────────────────────────
   Renders a stored PDF with pdf.js onto a canvas. Canvas rather than an
   <iframe>/<embed> because the bytes arrive as an authenticated fetch (no
   header can ride on a frame src), and because it keeps `object-src 'none'`
   in the CSP intact. */
function PdfView({ file, onRemove }) {
  const [state, setState]   = useState('loading'); /* loading | ready | error */
  const [error, setError]   = useState(null);
  const [page, setPage]     = useState(1);
  const [pages, setPages]   = useState(0);
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef(null);
  const docRef    = useRef(null);
  const taskRef   = useRef(null);   /* in-flight render, so page flips can cancel */
  const wrapRef   = useRef(null);

  /* Load the document once per file. */
  useEffect(() => {
    if (!file?.key) return;
    let dead = false;
    setState('loading'); setError(null);
    (async () => {
      try {
        const [lib, url] = await Promise.all([pdfjs(), Files.url(file.key)]);
        const doc = await lib.getDocument({ url, isEvalSupported: false }).promise;
        if (dead) { try { doc.destroy(); } catch {} return; }
        docRef.current = doc;
        setPages(doc.numPages);
        setPage(1);
        setState('ready');
      } catch (e) {
        if (dead) return;
        setError(e.message === 'UNAUTHORIZED' ? 'Not authorised — check your sync token' : 'Could not load this PDF');
        setState('error');
      }
    })();
    return () => {
      dead = true;
      try { taskRef.current?.cancel(); } catch {}
      try { docRef.current?.destroy(); } catch {}
      docRef.current = null;
    };
  }, [file?.key]);

  /* Draw the current page, sized to the container so it stays readable on a
     phone and sharp on a retina screen. */
  useEffect(() => {
    if (state !== 'ready' || !docRef.current) return;
    let dead = false;
    (async () => {
      try {
        try { taskRef.current?.cancel(); } catch {}
        const pg = await docRef.current.getPage(page);
        if (dead) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const avail = (wrapRef.current?.clientWidth || 600) - 2;
        const base  = pg.getViewport({ scale: 1 });
        const scale = Math.max(0.2, avail / base.width);
        const dpr   = Math.min(window.devicePixelRatio || 1, 2);
        const vp    = pg.getViewport({ scale: scale * dpr });
        canvas.width  = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width  = '100%';
        canvas.style.height = 'auto';
        const task = pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
        taskRef.current = task;
        await task.promise;
      } catch (e) {
        /* A cancelled render is the expected outcome of flipping pages fast. */
        if (!dead && e?.name !== 'RenderingCancelledException') setError('Could not render this page');
      }
    })();
    return () => { dead = true; };
  }, [state, page, expanded]);

  const download = async () => {
    try {
      const url = await Files.url(file.key);
      const a = document.createElement('a');
      a.href = url; a.download = file.name || 'document.pdf';
      a.click();
    } catch {}
  };

  const bar = { display:'flex', alignItems:'center', gap:8, padding:'8px 10px', borderBottom:'1px solid var(--border)', flexWrap:'wrap' };
  const btn = { background:'var(--bg-base)', border:'1px solid var(--border-strong)', borderRadius:6, color:'var(--text-secondary)', cursor:'pointer', fontSize:11, padding:'3px 8px', fontFamily:'Manrope,sans-serif' };

  return (
    <div style={{margin:'8px 0',background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:10,overflow:'hidden'}}>
      <div style={bar}>
        <svg style={{width:13,height:13,flexShrink:0,color:'var(--danger)'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/>
        </svg>
        <span style={{fontSize:12,fontWeight:600,color:'var(--text-primary)',minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>
          {file?.name || 'document.pdf'}
        </span>
        {file?.size ? <span style={{fontSize:10.5,color:'var(--text-muted)',flexShrink:0}}>{fmtBytes(file.size)}</span> : null}
        <button style={btn} onClick={download}>Download</button>
        {onRemove && <button style={{...btn,color:'var(--danger)'}} onClick={onRemove}>Remove</button>}
      </div>

      {state==='loading' && <div style={{padding:'22px 14px',fontSize:12,color:'var(--text-muted)'}}>Loading PDF…</div>}
      {state==='error'   && <div style={{padding:'22px 14px',fontSize:12,color:'var(--danger)'}}>{error}</div>}

      {state==='ready' && (<>
        <div ref={wrapRef} style={{padding:10,maxHeight:expanded?'none':420,overflow:'auto',background:'var(--bg-base)'}}>
          <canvas ref={canvasRef} style={{display:'block',borderRadius:4,boxShadow:'0 1px 6px rgba(0,0,0,.25)'}}/>
        </div>
        <div style={{...bar,borderBottom:'none',borderTop:'1px solid var(--border)'}}>
          <button style={{...btn,opacity:page<=1?.4:1}} disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>‹ Prev</button>
          <span style={{fontSize:11,color:'var(--text-secondary)',fontFamily:'"JetBrains Mono",monospace'}}>{page} / {pages}</span>
          <button style={{...btn,opacity:page>=pages?.4:1}} disabled={page>=pages} onClick={()=>setPage(p=>Math.min(pages,p+1))}>Next ›</button>
          <span style={{flex:1}}/>
          <button style={btn} onClick={()=>setExpanded(v=>!v)}>{expanded?'Collapse':'Expand'}</button>
        </div>
      </>)}
    </div>
  );
}

/* ── FolderPickerDropdown — collapsible tree dropdown for folder assignment ── */
function FolderPickerDropdown({ value, folders, onChange }) {
  const [open, setOpen]       = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const selected = folders.find(f => f.id === value) || null;
  const tree = useMemo(() => buildFolderTree(folders), [folders]);

  const toggleExp = (fid, e) => {
    e.stopPropagation();
    setExpanded(prev => { const n = new Set(prev); n.has(fid) ? n.delete(fid) : n.add(fid); return n; });
  };

  const renderNode = node => {
    const isSel      = value === node.id;
    const isExp      = expanded.has(node.id);
    const hasKids    = node.children.length > 0;
    const fColor     = node.color || 'slate';
    return (
      <div key={node.id}>
        <div
          onClick={()=>{ onChange(node.id); setOpen(false); }}
          style={{display:'flex',alignItems:'center',gap:5,padding:'6px 10px',cursor:'pointer',
            background:isSel?'var(--accent-soft)':'transparent',
            color:isSel?'var(--accent)':'var(--text-primary)'}}
          onMouseEnter={e=>{if(!isSel)e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{if(!isSel)e.currentTarget.style.background=isSel?'var(--accent-soft)':'transparent';}}>
          {hasKids ? (
            <button onClick={e=>toggleExp(node.id,e)} style={{background:'none',border:'none',cursor:'pointer',
              padding:2,color:'var(--text-muted)',display:'flex',flexShrink:0,
              transform:isExp?'rotate(90deg)':'none',transition:'transform 130ms'}}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:9,height:9}}><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          ) : <span style={{width:13,flexShrink:0}}/>}
          <FolderIconSvg color={fColor} iconId={node.icon} size={15}/>
          <span style={{fontSize:12,flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{node.name}</span>
          {isSel && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{width:11,height:11,flexShrink:0}}><polyline points="20 6 9 17 4 12"/></svg>}
        </div>
        {isExp && hasKids && (
          <div style={{marginLeft:14,borderLeft:'1px solid var(--border)',paddingLeft:1}}>
            {node.children.map(child => renderNode(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={ref} style={{position:'relative',marginLeft:'auto',flexShrink:0}}>
      <button onClick={()=>setOpen(v=>!v)}
        style={{background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:6,
          color:selected?'var(--accent)':'var(--text-muted)',fontSize:11,padding:'3px 6px',
          cursor:'pointer',outline:'none',display:'flex',alignItems:'center',gap:4,maxWidth:140,
          fontFamily:'Manrope,sans-serif'}}>
        {selected
          ? <FolderIconSvg color={selected.color||'slate'} iconId={selected.icon} size={14}/>
          : <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
        }
        <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1,maxWidth:90}}>
          {selected ? selected.name : 'No folder'}
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{width:8,height:8,flexShrink:0,opacity:0.5}}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      {open && (
        <div style={{position:'absolute',right:0,top:'calc(100% + 4px)',zIndex:300,
          background:'var(--bg-surface-2)',border:'1px solid var(--border-strong)',
          borderRadius:10,boxShadow:'var(--shadow-3)',
          minWidth:180,maxWidth:260,maxHeight:280,overflowY:'auto'}}>
          <div
            onClick={()=>{ onChange(null); setOpen(false); }}
            style={{display:'flex',alignItems:'center',gap:5,padding:'7px 10px',cursor:'pointer',
              background:!value?'var(--accent-soft)':'transparent',
              color:!value?'var(--accent)':'var(--text-muted)',
              borderBottom:'1px solid var(--border)',fontSize:12}}
            onMouseEnter={e=>{if(value)e.currentTarget.style.background='var(--fill-hover)';}}
            onMouseLeave={e=>{if(value)e.currentTarget.style.background=!value?'var(--accent-soft)':'transparent';}}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            <span style={{flex:1}}>No folder</span>
            {!value && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{width:11,height:11,flexShrink:0}}><polyline points="20 6 9 17 4 12"/></svg>}
          </div>
          {tree.map(node => renderNode(node))}
        </div>
      )}
    </div>
  );
}

/* ── NoteEditor ── */
/* Grow a note's text box to fit its text, so a long paragraph that wraps never
   gets its own little scrollbar inside the page. The page's scroll position is
   kept while measuring. Measuring makes the browser lay the page out several
   times, and every keystroke asks more than once, so it's skipped when nothing
   that affects the height has changed. */
let fontsLoaded = 0;   /* a font arriving re-wraps the text */
const fittedTo = new WeakMap();
function fitTextarea(el) {
  if (!el) return;
  const trims = el.dataset.trimLead === '1' || el.dataset.trimTail === '1';
  const now = [el.value, el.clientWidth, el.dataset.trimLead, el.dataset.trimTail, fontsLoaded,
    ...(trims ? [el === document.activeElement, el.selectionStart, el.selectionEnd] : [])];
  const was = fittedTo.get(el);
  if (was && was.length === now.length && now.every((v, i) => v === was[i])) return;
  fittedTo.set(el, now);
  let sp = el.parentElement;
  while (sp && !/(auto|scroll)/.test(getComputedStyle(sp).overflowY)) sp = sp.parentElement;
  const top = sp ? sp.scrollTop : 0;
  el.style.height = 'auto';
  let h = el.scrollHeight, lift = 0;
  /* Blank lines that only separate this text from a code block, image or other
     block next to it are hidden — they'd show as a big empty gap. It's purely
     visual: the text keeps them, and they show again once the caret goes there. */
  const lead = el.dataset.trimLead === '1', tail = el.dataset.trimTail === '1';
  if (lead || tail) {
    const v = el.value;
    const a = lead ? (v.match(/^\s*\n/) || [''])[0].length : 0;
    const t = tail ? v.length - v.replace(/\n\s*$/, '').length : 0;
    const focused = el === document.activeElement;
    const ss = el.selectionStart, se = el.selectionEnd, dir = el.selectionDirection;
    const blank = !v.trim();
    const inGap = focused && (blank || ss < a || se > v.length - t);
    if ((a || t) && !inGap) {
      if (blank) { el.value = ''; h = el.scrollHeight; }
      else {
        el.value = v.slice(0, v.length - t);
        const withLead = el.scrollHeight;
        el.value = v.slice(a, v.length - t);
        h = el.scrollHeight; lift = withLead - h;
      }
      el.value = v;
      if (focused) el.setSelectionRange(ss, se, dir);
    }
  }
  el.style.height = h + 'px';
  el.scrollTop = lift;
  if (sp && sp.scrollTop !== top) sp.scrollTop = top;
}

function NoteEditor({ note, state, update, isMobile }) {
  const [inkJustAdded, setInkJustAdded] = useState(null);   /* a handwriting block just added opens ready to write */
  const [showCode, setShowCode] = useState(false);
  const [codeLang, setCodeLang] = useState('javascript');
  const [codeVal, setCodeVal] = useState('');
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tagFocused, setTagFocused] = useState(false);
  const noteTagRef = useRef(null);
  const [showLinkSearch, setShowLinkSearch] = useState(false);
  const [linkQuery, setLinkQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showWebLink, setShowWebLink] = useState(false);
  const [wlUrl,   setWlUrl]   = useState('');
  const [wlTitle, setWlTitle] = useState('');
  const [previewMode, setPreviewMode] = useState(true);
  const imgInputRef = useRef(null);
  const mdInputRef  = useRef(null);
  const pdfInputRef = useRef(null);
  /* Must stay above the `if (!note) return` below — Rules of Hooks. */
  const [pdfBusy, setPdfBusy] = useState(null); /* null | {label, error} */
  const activeTA = useRef(null); /* { el, partIdx, pos } */
  const editorRoot = useRef(null);
  useLayoutEffect(() => { editorRoot.current?.querySelectorAll('textarea.editor-body').forEach(fitTextarea); });
  useEffect(() => {
    const refit = () => editorRoot.current?.querySelectorAll('textarea.editor-body').forEach(fitTextarea);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refit) : null;   /* width changes re-wrap the text */
    if (ro && editorRoot.current) ro.observe(editorRoot.current);
    const onFonts = () => { fontsLoaded++; refit(); };
    window.addEventListener('resize', refit);
    document.fonts?.addEventListener?.('loadingdone', onFonts);
    return () => { ro?.disconnect(); window.removeEventListener('resize', refit); document.fonts?.removeEventListener?.('loadingdone', onFonts); };
  }, []);
  const pasteRef   = useRef(null);  /* latest addImages, for the listener below */
  /* Paste an image (Snipping Tool: Win+Shift+S, then Ctrl+V) anywhere in the
     note — while typing or just reading it. Text pastes are left alone. */
  useEffect(() => {
    const onPaste = e => {
      const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
      if (!files.length || !pasteRef.current) return;
      const t = e.target;
      const inEditor = editorRoot.current && editorRoot.current.contains(t);
      const typingElsewhere = !inEditor && t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (typingElsewhere) return;
      e.preventDefault();
      pasteRef.current(files);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  /* Every note opens read-only first, edit is an explicit choice — this
     component instance is reused across notes/tabs (not remounted), so
     without this a note opened while previewMode happened to be false from
     editing the last one would silently skip the preview landing. */
  /* …except an empty note, which has nothing to read — it opens ready to type. */
  useEffect(() => { setPreviewMode(!!(note?.body || '').trim()); }, [note?.id]);

  /* ── bodyParts — MUST be before any early return (Rules of Hooks) ── */
  const bodyParts = useMemo(() => note ? parseBody(note.body) : [{type:'text',content:''}], [note?.body]);

  if (!note) return (
    <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}>
      <div style={{fontFamily:'Fraunces,serif',fontSize:18,color:'var(--border-strong)'}}>Select or create a note</div>
    </div>
  );

  const upNote = patch => update('notes', state.notes.map(n => n.id===note.id ? {...n,...patch,updated:Date.now()} : n));
  const removeTag = t => upNote({ tags: note.tags.filter(x=>x!==t) });
  const addTag = t => {
    const clean = t.trim().replace(/^#*/,'#');
    if (clean.length <= 1) return;
    if (!note.tags.includes(clean)) upNote({tags:[...note.tags,clean]});
    if (!state.tags.includes(clean)) update('tags',[...state.tags,clean]);
  };

  const rebuildBody = np => np.map(p=>{
    if(p.type==='code') return '```'+p.lang+'\n'+p.content+'\n```';
    if(p.type==='link') return '[url:'+encodeURIComponent(p.title)+'|'+encodeURIComponent(p.url)+']';
    if(p.type==='image') return '[img:'+p.id+']';
    if(p.type==='pdf')   return '[pdf:'+p.id+']';
    if(p.type==='ink')   return '[ink:'+p.id+']';
    return p.content;
  }).join('');

  /* ── formatting toolbar ── */
  const insertLinePrefix = prefix => {
    if (!activeTA.current) return;
    const { el, partIdx } = activeTA.current;
    const pos = el.selectionStart;
    const val = el.value;
    const lineStart = val.lastIndexOf('\n', pos-1)+1;
    const newVal = val.slice(0,lineStart)+prefix+val.slice(lineStart);
    const np=[...bodyParts]; np[partIdx]={...np[partIdx],content:newVal};
    upNote({body:rebuildBody(np)});
    setTimeout(()=>{ el.focus(); el.selectionStart=el.selectionEnd=lineStart+prefix.length+(pos-lineStart); },0);
  };

  /* Toggle a block-level prefix on the current line — strips whatever prefix is
     already there, then applies the new one (or just removes it if it was the same). */
  const toggleLinePrefix = prefix => {
    if (!activeTA.current) return;
    const { el, partIdx } = activeTA.current;
    const pos = el.selectionStart;
    const val = el.value;
    const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
    const lineEnd = val.indexOf('\n', pos);
    const lineEndPos = lineEnd === -1 ? val.length : lineEnd;
    const line = val.slice(lineStart, lineEndPos);
    const existingM = line.match(/^(\s*)(#{1,3} |[-*] (?:\[[ xX]\] )?|> )?/);
    const indent = existingM[1];
    const existingPrefix = existingM[2] || '';
    const rawContent = line.slice(indent.length + existingPrefix.length);
    const newLine = indent + (existingPrefix === prefix ? rawContent : prefix + rawContent);
    const cursorDelta = newLine.length - line.length;
    const newVal = val.slice(0, lineStart) + newLine + val.slice(lineEndPos);
    const np = [...bodyParts]; np[partIdx] = {...np[partIdx], content: newVal};
    upNote({body: rebuildBody(np)});
    setTimeout(() => { el.focus(); el.selectionStart = el.selectionEnd = Math.max(lineStart, pos + cursorDelta); }, 0);
  };

  /* Inline code: wraps the selection in backticks (or unwraps it), so a command
     can sit inside a sentence — `git init` — rather than as its own block. With
     nothing selected it drops in `code` with the word selected, ready to type over. */
  const toggleInlineCode = () => {
    if (!activeTA.current) return;
    const { el, partIdx } = activeTA.current;
    if (!el.isConnected) return;
    const val = el.value, s = el.selectionStart, e = el.selectionEnd;
    const sel = val.slice(s, e);
    let newVal, a, b;
    if (sel.length >= 2 && sel[0] === '`' && sel[sel.length-1] === '`') {
      newVal = val.slice(0, s) + sel.slice(1, -1) + val.slice(e); a = s; b = e - 2;
    } else if (val[s-1] === '`' && val[e] === '`' && val[s-2] !== '`') {
      newVal = val.slice(0, s-1) + sel + val.slice(e+1); a = s - 1; b = e - 1;
    } else if (sel) {
      const lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0];
      const core = sel.slice(lead.length, sel.length - trail.length) || sel;
      newVal = val.slice(0, s) + lead + '`' + core + '`' + trail + val.slice(e);
      a = s + lead.length + 1; b = a + core.length;
    } else {
      newVal = val.slice(0, s) + '`code`' + val.slice(e); a = s + 1; b = s + 5;
    }
    const np = [...bodyParts]; np[partIdx] = {...np[partIdx], content: newVal};
    upNote({body: rebuildBody(np)});
    setTimeout(() => { el.focus(); el.setSelectionRange(a, b); }, 0);
  };

  const FMT = [
    {label:'H1', title:'Heading 1', fn:()=>toggleLinePrefix('# ')},
    {label:'H2', title:'Heading 2', fn:()=>toggleLinePrefix('## ')},
    {label:'H3', title:'Heading 3', fn:()=>toggleLinePrefix('### ')},
    {icon:(<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.4" fill="currentColor" stroke="none"/></svg>),
      title:'Bullet list', fn:()=>toggleLinePrefix('- ')},
    {icon:(<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="6" height="6" rx="1.5"/><polyline points="4.4 8 5.4 9 7.6 6.5"/><line x1="12" y1="8" x2="21" y2="8"/><line x1="3" y1="17" x2="21" y2="17" opacity=".4"/></svg>),
      title:'Todo item', fn:()=>toggleLinePrefix('- [ ] ')},
    {icon:(<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="6" y1="4" x2="6" y2="20"/><line x1="10.5" y1="8" x2="20" y2="8"/><line x1="10.5" y1="13" x2="20" y2="13"/><line x1="10.5" y1="18" x2="16" y2="18"/></svg>),
      title:'Quote', fn:()=>toggleLinePrefix('> ')},
    {label:(<span style={{fontFamily:'"JetBrains Mono",monospace',letterSpacing:'-.02em'}}>`x`</span>),
      title:'Inline code — `like this` inside a sentence (Ctrl/⌘+E)', aria:'Inline code', fn:toggleInlineCode},
    {icon:(<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="20" y2="12"/></svg>),
      title:'Divider', fn:()=>insertLinePrefix('---\n')},
  ];

  /* ── @Today auto-replace ── */
  const todayStamp = () => {
    const now = new Date();
    return now.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) +
           ' ' + now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  };

  const handleTitleChange = e => {
    let val = e.target.value;
    const pos = e.target.selectionStart;
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
    const match = val.slice(0, pos).match(/@[Tt]oday$/);
    if (match) {
      const stamp  = todayStamp();
      const before = val.slice(0, pos - match[0].length);
      const after  = val.slice(pos);
      val = before + stamp + after;
      upNote({title: val});
      setTimeout(()=>{ e.target.selectionStart = e.target.selectionEnd = before.length + stamp.length; }, 0);
      return;
    }
    upNote({title: val});
  };

  const handleBodyChange = (e, partIdx) => {
    let content = e.target.value;
    const pos = e.target.selectionStart;
    const match = content.slice(0, pos).match(/@[Tt]oday$/);
    if (match) {
      const stamp  = todayStamp();
      const before = content.slice(0, pos - match[0].length);
      const after  = content.slice(pos);
      content = before + stamp + after;
      const np=[...bodyParts]; np[partIdx]={...np[partIdx],content};
      upNote({body:rebuildBody(np)});
      setTimeout(()=>{ e.target.selectionStart=e.target.selectionEnd=before.length+stamp.length; },0);
      return;
    }
    const np=[...bodyParts]; np[partIdx]={...np[partIdx],content};
    upNote({body:rebuildBody(np)});
  };

  const handleCheckboxToggle = (partIdx, cbIdx) => {
    const lines = bodyParts[partIdx].content.split('\n');
    let n = 0;
    const toggled = lines.map(line => {
      const m = line.match(/^(\s*[-*] )(\[[ x]\] )(.*)$/i);
      if (m) {
        if (n === cbIdx) { n++; return m[1] + (/x/i.test(m[2]) ? '[ ] ' : '[x] ') + m[3]; }
        n++;
      }
      return line;
    });
    const np = [...bodyParts]; np[partIdx] = {...np[partIdx], content: toggled.join('\n')};
    upNote({body: rebuildBody(np)});
  };

  /* ── Smart keyboard handling for the note body ── */
  const handleBodyKeyDown = (e, partIdx) => {
    const el = e.target;
    const pos = el.selectionStart;
    const selEnd = el.selectionEnd;
    const val = el.value;
    const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
    const lineEnd = val.indexOf('\n', pos);
    const lineEndPos = lineEnd === -1 ? val.length : lineEnd;
    const line = val.slice(lineStart, lineEndPos);
    // matches: (indent)(bullet char) (optional todo prefix)(content)
    const bm = line.match(/^(\s*)([-*]) (\[[ xX]\] )?(.*)$/);

    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'e' || e.key === 'E')) {
      e.preventDefault();
      activeTA.current = { el, partIdx, pos };
      toggleInlineCode();
      return;
    }

    const apply = (newContent, newPos) => {
      const np = [...bodyParts]; np[partIdx] = {...np[partIdx], content: newContent};
      upNote({body: rebuildBody(np)});
      setTimeout(() => { el.selectionStart = el.selectionEnd = newPos; }, 0);
    };

    // ── Tab / Shift+Tab: indent or unindent current line ──
    if (e.key === 'Tab') {
      e.preventDefault();
      if (bm) {
        if (e.shiftKey) {
          if (bm[1].length < 2) return;
          apply(val.slice(0, lineStart) + line.slice(2) + val.slice(lineEndPos), Math.max(lineStart, pos - 2));
        } else {
          apply(val.slice(0, lineStart) + '  ' + line + val.slice(lineEndPos), pos + 2);
        }
      } else {
        apply(val.slice(0, pos) + '  ' + val.slice(pos), pos + 2);
      }
      return;
    }

    // ── Enter: smart bullet/todo continuation ──
    if (e.key === 'Enter' && !e.shiftKey && bm) {
      e.preventDefault();
      const indent = bm[1];
      const todoPrefix = bm[3] || '';
      const content = bm[4] || '';

      if (!content.trim()) {
        // Empty bullet — unindent one level, or exit list if already at root
        if (indent.length >= 2) {
          const newLine = indent.slice(2) + bm[2] + ' ' + (todoPrefix ? '[ ] ' : '');
          apply(val.slice(0, lineStart) + newLine + val.slice(lineEndPos), lineStart + newLine.length);
        } else {
          // Remove the empty bullet entirely
          apply(val.slice(0, lineStart) + val.slice(lineEndPos), lineStart);
        }
      } else {
        // Continue list: new bullet at same indent + same type
        const newBullet = '\n' + indent + bm[2] + ' ' + (todoPrefix ? '[ ] ' : '');
        apply(val.slice(0, pos) + newBullet + val.slice(pos), pos + newBullet.length);
      }
      return;
    }

    // ── Backspace: remove empty bullet / unindent ──
    if (e.key === 'Backspace' && bm && pos === selEnd) {
      const prefixLen = bm[1].length + 2 + (bm[3] ? bm[3].length : 0);
      const contentStart = lineStart + prefixLen;
      if (pos === contentStart && !bm[4]) {
        e.preventDefault();
        if (bm[1].length >= 2) {
          // Unindent first
          const newLine = bm[1].slice(2) + bm[2] + ' ' + (bm[3] ? '[ ] ' : '');
          apply(val.slice(0, lineStart) + newLine + val.slice(lineEndPos), lineStart + newLine.length);
        } else if (lineStart > 0) {
          // Remove the bullet line and merge with previous line
          apply(val.slice(0, lineStart - 1) + val.slice(lineEndPos), lineStart - 1);
        } else {
          // First line: strip the bullet prefix
          apply(val.slice(prefixLen), 0);
        }
        return;
      }
    }
  };

  /* ── PDF attachment ──
     Uploaded to R2 first; only the small metadata record goes into the note,
     so the synced state blob stays lean. (State for this lives above the
     early return — see the refs block — to keep hook order stable.) */
  const handlePdfAttach = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') { setPdfBusy({ label:'Not a PDF', error:true }); return; }
    if (file.size > MAX_PDF_BYTES) { setPdfBusy({ label:`Too large — max ${fmtBytes(MAX_PDF_BYTES)}`, error:true }); return; }
    try {
      setPdfBusy({ label:'Uploading…' });
      const meta = await Files.upload(file);
      const id = uid();
      const rec = { id, key:meta.key, name:meta.name, size:meta.size, type:meta.type, uploadedAt:Date.now() };
      insertAtCursor(
        {type:'pdf', id},
        (note.body||'')+'\n\n[pdf:'+id+']',
        {files: [...(note.files||[]), rec]}
      );
      setPdfBusy(null);
    } catch (err) {
      setPdfBusy({ label: pdfErrorLabel(err), error:true });
    }
  };

  /* ── images: picked, pasted (Snipping Tool, screenshots) ──
     Uploading is async, so the insert works on the newest copy of the note
     (functional update) — text typed meanwhile isn't lost. */
  const addImages = async files => {
    const imgs = [...files].filter(f => f && f.type && f.type.startsWith('image/') && f.type !== 'image/svg+xml');
    if (!imgs.length) return;
    const at = activeTA.current ? { ...activeTA.current } : null;
    const noteId = note.id;
    setPdfBusy({ label: imgs.length > 1 ? `Adding ${imgs.length} images…` : 'Adding image…' });
    const recs = [];
    for (const f of imgs) {
      try { recs.push(await storeNoteImage(f)); }
      catch (err) { setPdfBusy({ label: err?.message || 'Could not add image', error:true }); }
    }
    if (!recs.length) return;
    update('notes', prev => (prev || []).map(n => {
      if (n.id !== noteId) return n;
      const bp = parseBody(n.body);
      const add = recs.flatMap((r, k) => k ? [{ type:'text', content:'\n' }, { type:'image', id:r.id }] : [{ type:'image', id:r.id }]);
      const cur = at && bp[at.partIdx];
      let np;
      if (cur && cur.type === 'text') {
        np = [...bp];
        np.splice(at.partIdx, 1, { type:'text', content:cur.content.slice(0, at.pos || 0) + '\n' }, ...add, { type:'text', content:'\n' + cur.content.slice(at.pos || 0) });
      } else np = [...bp, { type:'text', content:'\n\n' }, ...add, { type:'text', content:'\n' }];
      return { ...n, body:rebuildBody(np), images:[...(n.images || []), ...recs], updated:Date.now() };
    }));
    setPdfBusy(prev => prev?.error ? prev : null);
  };
  const handleImg = e => { const fs = [...(e.target.files || [])]; e.target.value = ''; addImages(fs); };
  pasteRef.current = addImages;

  /* ── markdown import / export ── */
  const insertTextAtCursor = text => {
    if (activeTA.current) {
      const { partIdx, pos=0 } = activeTA.current;
      const cur = bodyParts[partIdx];
      if (cur && cur.type==='text') {
        const before = cur.content.slice(0,pos);
        const after  = cur.content.slice(pos);
        const np=[...bodyParts]; np[partIdx]={...np[partIdx],content:before+text+after};
        upNote({body:rebuildBody(np)});
        return;
      }
    }
    upNote({body:(note.body?note.body+'\n\n':'')+text});
  };
  const handleMdUpload = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => insertTextAtCursor(ev.target.result);
    reader.readAsText(file, 'UTF-8');
    e.target.value='';
  };
  const exportMd = () => {
    const content = note.body || '';
    const blob = new Blob([content], {type:'text/markdown'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (note.title||'note').replace(/[^a-zA-Z0-9\-_ ]/g,'').trim()||'note';
    a.download += '.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ── linked notes ── */
  const addWebLink = e => {
    e.preventDefault();
    if (!wlUrl.trim()) return;
    const raw = /^https?:\/\//i.test(wlUrl) ? wlUrl.trim() : 'https://'+wlUrl.trim();
    const url = safeHttpUrl(raw);
    if (!url) return;
    const title = wlTitle.trim() || (() => { try { return new URL(url).hostname; } catch { return url; } })();
    insertAtCursor(
      {type:'link', title, url},
      (note.body||'')+'\n\n[url:'+encodeURIComponent(title)+'|'+encodeURIComponent(url)+']'
    );
    setWlUrl(''); setWlTitle(''); setShowWebLink(false);
  };
  const removeWebLink = id => upNote({webLinks:(note.webLinks||[]).filter(l=>l.id!==id)});

  const addLink = id => { if(!(note.links||[]).includes(id)) upNote({links:[...(note.links||[]),id]}); setLinkQuery(''); };
  const removeLink = id => upNote({links:(note.links||[]).filter(x=>x!==id)});
  const linkedNotes = (note.links||[]).map(id=>state.notes.find(n=>n.id===id)).filter(Boolean);
  const linkable = state.notes.filter(n=>n.id!==note.id&&(!linkQuery||n.title.toLowerCase().includes(linkQuery.toLowerCase())));

  /* ── insert a part at the active cursor position, or append ── */
  const insertAtCursor = (newPart, fallbackBody, extraPatch={}) => {
    if (activeTA.current) {
      const { partIdx, pos=0 } = activeTA.current;
      const cur = bodyParts[partIdx];
      if (cur && cur.type==='text') {
        const before = cur.content.slice(0, pos);
        const after  = cur.content.slice(pos);
        const np = [...bodyParts];
        np.splice(partIdx, 1,
          {type:'text', content: before},
          newPart,
          {type:'text', content: after}
        );
        upNote({body: rebuildBody(np), ...extraPatch});
        return;
      }
    }
    upNote({body: fallbackBody, ...extraPatch});
  };

  /* ── handwriting: a block the Apple Pencil writes on (kept as ink, not
     Scribbled into text) ── */
  const insertInk = () => {
    const ink = newInk();
    insertAtCursor({ type:'ink', id:ink.id }, (note.body||'') + '\n\n[ink:' + ink.id + ']\n', { inks:[...(note.inks||[]), ink] });
    setInkJustAdded(ink.id);
  };
  const patchInk = (id, patch) => update('notes', prev => (prev||[]).map(n => n.id !== note.id ? n
    : { ...n, inks:(n.inks||[]).map(k => k.id === id ? { ...k, ...patch } : k), updated:Date.now() }));

  /* ── code insert ── */
  const insertCode = () => {
    if (!codeVal.trim()) return;
    insertAtCursor(
      {type:'code', lang:codeLang, content:codeVal},
      (note.body||'')+'\n\n```'+codeLang+'\n'+codeVal+'\n```'
    );
    setCodeVal(''); setShowCode(false);
  };

  /* Inserts a ready-to-edit flowchart rather than an empty fence — a blank
     mermaid block is just a syntax error until you know the syntax, and the
     starter doubles as a reminder of the shape. */
  const insertFlowchart = () => {
    insertAtCursor(
      {type:'code', lang:'mermaid', content:MERMAID_STARTER},
      (note.body||'')+'\n\n```mermaid\n'+MERMAID_STARTER+'\n```'
    );
  };

  /* ── toolbar button style helper ── */
  const tbBtn = {background:'var(--fill)',border:'1px solid transparent',borderRadius:'var(--r-pill)',color:'var(--text-secondary)',padding:isMobile?'8px 12px':'5px 9px',fontSize:isMobile?13:11,fontWeight:600,cursor:'pointer',fontFamily:'Manrope,sans-serif',transition:'all 110ms',minHeight:isMobile?40:26};
  const tbIconBtn = {...tbBtn,width:isMobile?40:30,height:isMobile?40:30,padding:0,display:'flex',alignItems:'center',justifyContent:'center'};

  return (
    <div ref={editorRoot} style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',minHeight:0}}>

      {/* ── title + emoji ── */}
      <div style={{padding:isMobile?'16px 14px 0':'24px 32px 0',flexShrink:0}}>
        <div style={{display:'flex',alignItems:'flex-start',gap:10,marginBottom:14}}>
          <div style={{position:'relative',flexShrink:0}}>
            <span style={{fontSize:28,cursor:'pointer',lineHeight:1.3,display:'block',borderRadius:8,padding:'0 2px',transition:'background 120ms'}}
              title="Click to pick emoji"
              onClick={()=>setShowEmojiPicker(v=>!v)}
              onMouseEnter={e=>e.currentTarget.style.background='var(--bg-surface)'}
              onMouseLeave={e=>e.currentTarget.style.background='none'}>
              {note.emoji||'📝'}
            </span>
            {showEmojiPicker&&<EmojiPicker onSelect={em=>upNote({emoji:em})} onClose={()=>setShowEmojiPicker(false)}/>}
          </div>
          <textarea className="editor-title" rows={1} value={note.title}
            onChange={handleTitleChange}
            placeholder="Untitled" style={{height:'auto'}}/>
        </div>

        {/* tags row */}
        <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',paddingBottom:10}} className="divider">
          {note.tags.map(t=>(
            <span key={t} className="tag" style={{background:`${tagColor(t)}18`,color:tagColor(t)}}>
              {t}<span onClick={()=>removeTag(t)} style={{cursor:'pointer',opacity:.7,marginLeft:2}}>×</span>
            </span>
          ))}
          {showTagPicker ? (() => {
            const allTags = [...new Set(state.notes.flatMap(n=>n.tags))];
            const suggestions = allTags.filter(t =>
              !note.tags.includes(t) &&
              (!tagInput || t.toLowerCase().includes(tagInput.replace(/^#/,'').toLowerCase()))
            ).slice(0,6);
            return (
              <div style={{position:'relative'}}>
                <form onSubmit={e=>{e.preventDefault();addTag(tagInput);setTagInput('');setShowTagPicker(false);setTagFocused(false);}} style={{display:'flex',gap:4}}>
                  <input ref={noteTagRef} autoFocus value={tagInput} aria-label="Add a tag"
                    onChange={e=>setTagInput(e.target.value)}
                    onFocus={()=>setTagFocused(true)}
                    onBlur={()=>setTimeout(()=>setTagFocused(false),150)}
                    placeholder="#tag"
                    style={{background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:6,padding:'2px 8px',color:'var(--text-primary)',fontSize:12,width:110,outline:'none'}}/>
                  <button type="submit" style={{background:'var(--accent)',border:'none',borderRadius:6,color:'#fff',padding:'2px 8px',fontSize:12,cursor:'pointer'}}>add</button>
                  <button type="button" onClick={()=>{setShowTagPicker(false);setTagInput('');}} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',fontSize:15,lineHeight:1}}>×</button>
                </form>
                {tagFocused && suggestions.length>0 && (
                  <TagSuggest anchorRef={noteTagRef} tags={suggestions} onPick={t=>{addTag(t);setTagInput('');setShowTagPicker(false);}}/>
                )}
              </div>
            );
          })() : (
            <button onClick={()=>setShowTagPicker(true)} style={{background:'none',border:'1px dashed var(--border-strong)',borderRadius:6,color:'var(--text-muted)',padding:'2px 8px',fontSize:11,cursor:'pointer',display:'flex',alignItems:'center',gap:3}}>
              <svg style={{width:9,height:9}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>tag
            </button>
          )}
          {/* folder picker */}
          <FolderPickerDropdown
            value={note.folderId||null}
            folders={state.folders||[]}
            onChange={folderId=>upNote({folderId})}
          />
        </div>
      </div>

      {/* ── formatting toolbar — edit mode only; preview keeps just the mode switch,
           so reading a note doesn't cost a whole extra toolbar's worth of scroll ── */}
      <div style={{padding:isMobile?'6px 12px':'6px 32px',borderBottom:'1px solid var(--border)',display:'flex',gap:6,alignItems:'center',flexShrink:0,flexWrap:'wrap'}}>
        {!previewMode && (<>
        {FMT.map((f,i)=>(
          <button key={i} onClick={f.fn} title={f.title} aria-label={f.aria||f.title} style={f.icon?tbIconBtn:tbBtn}
            onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';e.currentTarget.style.color='var(--text-primary)';}}
            onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';e.currentTarget.style.color='var(--text-secondary)';}}>
            {f.icon ? React.cloneElement(f.icon,{style:{width:14,height:14}}) : f.label}
          </button>
        ))}
        <div style={{width:1,height:16,background:'var(--border-strong)',margin:'0 2px'}}/>
        {/* image */}
        <button onClick={()=>imgInputRef.current?.click()} title="Upload image" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        </button>
        <input ref={imgInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple style={{display:'none'}} onChange={handleImg}/>
        {/* pdf attachment */}
        <button onClick={()=>{setPdfBusy(null);pdfInputRef.current?.click();}} title="Attach a PDF" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg>
        </button>
        <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" style={{display:'none'}} onChange={handlePdfAttach}/>
        {pdfBusy && (
          <span style={{fontSize:10.5,color:pdfBusy.error?'var(--danger)':'var(--text-muted)',maxWidth:200,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}
                title={pdfBusy.label}>{pdfBusy.label}</span>
        )}
        {/* handwriting */}
        <button onClick={insertInk} title="Handwrite — add a block your Apple Pencil writes on, kept as handwriting" aria-label="Add handwriting"
          style={{...tbBtn,display:'inline-flex',alignItems:'center',gap:5}}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          Handwrite
        </button>
        {/* code */}
        <button onClick={()=>setShowCode(v=>!v)} title="Add code snippet" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
        </button>
        {/* mermaid flowchart */}
        <button onClick={insertFlowchart} title="Insert a flowchart (mermaid)" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="8" height="5" rx="1"/><rect x="2" y="17" width="8" height="5" rx="1"/><rect x="14" y="17" width="8" height="5" rx="1"/><path d="M12 7v4"/><path d="M6 17v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/></svg>
        </button>
        {/* web url */}
        <button onClick={()=>{setShowWebLink(v=>!v);setShowLinkSearch(false);}} title="Add web link"
          style={{...tbIconBtn,color:showWebLink?'var(--accent)':'var(--text-secondary)',background:showWebLink?'var(--accent-soft)':'var(--fill)'}}
          onMouseEnter={e=>{if(!showWebLink)e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{if(!showWebLink)e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        </button>
        {/* link note */}
        <button onClick={()=>{setShowLinkSearch(v=>!v);setShowWebLink(false);}} title="Link a note"
          style={{...tbIconBtn,color:showLinkSearch?'var(--accent)':'var(--text-secondary)',background:showLinkSearch?'var(--accent-soft)':'var(--fill)'}}
          onMouseEnter={e=>{if(!showLinkSearch)e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{if(!showLinkSearch)e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </button>
        <div style={{width:1,height:16,background:'var(--border-strong)',margin:'0 2px'}}/>
        {/* .md import */}
        <button onClick={()=>mdInputRef.current?.click()} title="Import a .md file" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </button>
        <input ref={mdInputRef} type="file" accept=".md,.markdown,text/markdown,text/plain" style={{display:'none'}} onChange={handleMdUpload}/>
        {/* .md export */}
        <button onClick={exportMd} title="Export as .md file" style={tbIconBtn}
          onMouseEnter={e=>{e.currentTarget.style.background='var(--fill-hover)';}}
          onMouseLeave={e=>{e.currentTarget.style.background='var(--fill)';}}>
          <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </button>
        </>)}
        <div style={{marginLeft:'auto',display:'flex',gap:6}}>
          <button onClick={()=>setPreviewMode(v=>!v)} title={previewMode?'Edit this note':'Preview rendered markdown'}
            style={{...tbBtn,padding:'6px 14px',color:previewMode?'#fff':'var(--text-secondary)',background:previewMode?'var(--accent)':'var(--fill)',display:'flex',alignItems:'center',gap:5}}>
            <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {previewMode
                ? <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                : <><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/></>}
            </svg>
            {previewMode ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>

      {/* ── body ── */}
      <div style={{flex:1,overflow:'auto',padding:isMobile?'12px 14px 24px':'14px 32px 32px'}} className="scrollbar">

        {/* recordings and videos — Play opens the floating player */}
        <NoteMedia note={note} update={update} previewMode={previewMode}/>

        {/* web link panel */}
        {showWebLink && (
          <form onSubmit={addWebLink} style={{background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:10,padding:'10px 12px',marginBottom:14,display:'flex',flexDirection:'column',gap:8}}>
            <div style={{fontSize:11,color:'var(--text-secondary)'}}>Add a web link:</div>
            <input autoFocus value={wlUrl} onChange={e=>setWlUrl(e.target.value)} placeholder="https://example.com"
              style={{background:'var(--bg-sidebar)',border:'1px solid var(--border-strong)',borderRadius:6,padding:'6px 10px',color:'var(--text-primary)',fontSize:13,outline:'none',fontFamily:'Manrope,sans-serif'}}/>
            <input value={wlTitle} onChange={e=>setWlTitle(e.target.value)} placeholder="Label (optional)"
              style={{background:'var(--bg-sidebar)',border:'1px solid var(--border-strong)',borderRadius:6,padding:'6px 10px',color:'var(--text-primary)',fontSize:13,outline:'none',fontFamily:'Manrope,sans-serif'}}/>
            <div style={{display:'flex',gap:8}}>
              <button type="submit" className="btn-primary" style={{fontSize:12,padding:'5px 14px'}}>Add link</button>
              <button type="button" className="btn-ghost" onClick={()=>{setShowWebLink(false);setWlUrl('');setWlTitle('');}} style={{fontSize:12,padding:'5px 12px'}}>Cancel</button>
            </div>
          </form>
        )}

        {/* link search dropdown */}
        {showLinkSearch && (
          <div style={{background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:10,padding:'10px 12px',marginBottom:14}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:6}}>
              <div style={{fontSize:11,color:'var(--text-secondary)'}}>Link notes — click to add or remove:</div>
              <button onClick={()=>{setShowLinkSearch(false);setLinkQuery('');}} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',fontSize:11,padding:'0 2px'}}>Done</button>
            </div>
            <input autoFocus value={linkQuery} onChange={e=>setLinkQuery(e.target.value)} placeholder="Search by title…"
              style={{background:'var(--bg-sidebar)',border:'1px solid var(--border-strong)',borderRadius:6,padding:'5px 10px',color:'var(--text-primary)',fontSize:12.5,width:'100%',outline:'none',marginBottom:6,boxSizing:'border-box'}}/>
            <div style={{maxHeight:160,overflow:'auto'}}>
              {linkable.slice(0,10).map(n=>{
                const linked = (note.links||[]).includes(n.id);
                return <div key={n.id}
                  onClick={()=>linked ? removeLink(n.id) : addLink(n.id)}
                  style={{display:'flex',alignItems:'center',gap:8,padding:'6px 8px',borderRadius:6,cursor:'pointer',transition:'background 110ms',opacity:linked?1:0.85}}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--border-strong)'}
                  onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  <span style={{fontSize:13,flexShrink:0}}>{n.emoji||'📝'}</span>
                  <span style={{fontSize:13,color:'var(--text-primary)',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{n.title||'Untitled'}</span>
                  {linked && <span style={{fontSize:11,color:'var(--accent)',flexShrink:0,fontWeight:600}}>✓ linked</span>}
                </div>;
              })}
              {linkable.length===0&&<div style={{color:'var(--text-muted)',fontSize:12,padding:'4px 8px'}}>No other notes found.</div>}
            </div>
          </div>
        )}

        {/* text + code + inline link + inline image parts */}
        {bodyParts.map((part,i)=>
          part.type==='code' && part.lang==='mermaid'
            ? <MermaidBlock key={i} value={part.content}
                onChange={v=>{const np=[...bodyParts];np[i]={...np[i],content:v};upNote({body:rebuildBody(np)});}}
                onLangChange={l=>{const np=[...bodyParts];np[i]={...np[i],lang:l};upNote({body:rebuildBody(np)});}}/>
          : part.type==='code'
            ? <CodeBlock key={i} value={part.content} lang={part.lang}
                onChange={v=>{const np=[...bodyParts];np[i]={...np[i],content:v};upNote({body:rebuildBody(np)});}}
                onLangChange={l=>{const np=[...bodyParts];np[i]={...np[i],lang:l};upNote({body:rebuildBody(np)});}}/>
            : part.type==='link'
            ? (() => {
                const linkUrl = safeHttpUrl(part.url);
                return <div key={i} style={{display:'flex',alignItems:'center',gap:8,background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:8,padding:'7px 10px',margin:'4px 0',transition:'border-color 120ms'}}
                onMouseEnter={e=>e.currentTarget.style.borderColor='var(--border-strong)'}
                onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
                <svg style={{width:12,height:12,color:'var(--accent)',flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                {linkUrl
                  ? <a href={linkUrl} target="_blank" rel="noopener noreferrer"
                      style={{flex:1,color:'var(--accent)',fontSize:13,textDecoration:'none',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif'}}
                      onMouseEnter={e=>e.currentTarget.style.textDecoration='underline'}
                      onMouseLeave={e=>e.currentTarget.style.textDecoration='none'}>
                      {part.title}
                    </a>
                  : <span style={{flex:1,color:'var(--text-secondary)',fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif'}}>{part.title} (blocked URL)</span>
                }
                <span style={{fontSize:11,color:'var(--text-muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:160,flexShrink:0}}>
                  {linkUrl ? (()=>{try{return new URL(linkUrl).hostname;}catch{return '';}})() : ''}
                </span>
                <button onClick={()=>{const np=[...bodyParts];np.splice(i,1);upNote({body:rebuildBody(np)});}} className="del-btn" style={{padding:'2px 4px',flexShrink:0}} title="Remove link">
                  <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>;
              })()
            : part.type==='image'
            ? (() => {
                const img = (note.images||[]).find(x=>x.id===part.id);
                if (!img) return null;
                return <div key={i} style={{margin:'8px 0',background:'var(--bg-surface)',borderRadius:10,overflow:'hidden',border:'1px solid var(--border)',maxWidth:'100%',position:'relative',display:'inline-block',width:'100%'}}>
                  <NoteImg img={img} style={{display:'block',maxWidth:'100%',maxHeight:320,objectFit:'contain'}}/>
                  <button aria-label="Remove image" onClick={()=>{
                    const np=[...bodyParts]; np.splice(i,1);
                    if (img.key) Files.remove(img.key);
                    upNote({body:rebuildBody(np), images:(note.images||[]).filter(x=>x.id!==img.id)});
                  }} style={{position:'absolute',top:6,right:6,background:'rgba(0,0,0,.75)',border:'none',borderRadius:5,color:'#fff',cursor:'pointer',width:22,height:22,fontSize:13,lineHeight:1,display:'flex',alignItems:'center',justifyContent:'center'}}>×</button>
                  <input value={img.caption||''} onChange={e=>upNote({images:(note.images||[]).map(x=>x.id===img.id?{...x,caption:e.target.value}:x)})}
                    placeholder="Add caption…" style={{display:'block',width:'100%',background:'transparent',border:'none',borderTop:'1px solid var(--border)',color:'var(--text-secondary)',fontSize:11.5,padding:'6px 10px',outline:'none',boxSizing:'border-box'}}/>
                </div>;
              })()
            : part.type==='ink'
            ? (() => {
                const ink = (note.inks||[]).find(x=>x.id===part.id);
                if (!ink) return null;
                return <InkBlock key={ink.id} ink={ink} startEditing={inkJustAdded===ink.id}
                  onChange={patch=>patchInk(ink.id, patch)}
                  onRemove={()=>{
                    if (!confirm('Remove this handwriting?')) return;
                    const np=[...bodyParts]; np.splice(i,1);
                    if (ink.key) Files.remove(ink.key);
                    upNote({body:rebuildBody(np), inks:(note.inks||[]).filter(x=>x.id!==ink.id)});
                  }}/>;
              })()
            : part.type==='pdf'
            ? (() => {
                const f = (note.files||[]).find(x=>x.id===part.id);
                if (!f) return null;
                return <PdfView key={i} file={f} onRemove={()=>{
                  const np=[...bodyParts]; np.splice(i,1);
                  upNote({body:rebuildBody(np), files:(note.files||[]).filter(x=>x.id!==f.id)});
                  Files.remove(f.key);
                }}/>;
              })()
            : previewMode
            ? <MarkdownView key={i} compact={bodyParts.length>1} content={part.content.replace(i>0?/^\s*\n/:/^(?!)/,'').replace(i<bodyParts.length-1?/\n\s*$/:/(?!)$/,'')} onCheckboxToggle={idx=>handleCheckboxToggle(i,idx)}/>
            : <textarea key={i} className="editor-body" value={part.content}
                rows={bodyParts.length===1 ? Math.max(5,(part.content.match(/\n/g)||[]).length+2) : 1}
                data-trim-lead={i>0?'1':undefined}
                data-trim-tail={i<bodyParts.length-1?'1':undefined}
                onFocus={e=>{ activeTA.current={el:e.target,partIdx:i,pos:e.target.selectionStart}; fitTextarea(e.target); }}
                onBlur={e=>{ if(activeTA.current?.el===e.target) activeTA.current.pos=e.target.selectionStart; const el=e.target; setTimeout(()=>fitTextarea(el),0); }}
                onSelect={e=>{ if(activeTA.current?.el===e.target) activeTA.current.pos=e.target.selectionStart; fitTextarea(e.target); }}
                onChange={e=>handleBodyChange(e,i)}
                onKeyDown={e=>handleBodyKeyDown(e,i)}
                placeholder={i===0?'Start writing… (click toolbar buttons to format)':part.content===''?'Continue writing…':''}/>
        )}

        {/* code insert panel */}
        {showCode && (
          <div style={{marginTop:16,background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:10,padding:'14px 16px'}}>
            <div style={{fontSize:11,color:'var(--text-secondary)',marginBottom:8}}>Insert code snippet:</div>
            <CodeBlock value={codeVal} lang={codeLang} onChange={setCodeVal} onLangChange={setCodeLang}/>
            <div style={{display:'flex',gap:8,marginTop:10}}>
              <button className="btn-primary" onClick={insertCode} style={{fontSize:12,padding:'5px 12px'}}>Insert</button>
              <button className="btn-ghost" onClick={()=>setShowCode(false)} style={{fontSize:12,padding:'5px 12px'}}>Cancel</button>
            </div>
          </div>
        )}

        {/* web links */}
        {(note.webLinks||[]).length>0 && (
          <div style={{marginTop:20}}>
            <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:8,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase'}}>Links</div>
            <div style={{display:'flex',flexDirection:'column',gap:6}}>
              {(note.webLinks||[]).map(l=>{
                const linkUrl = safeHttpUrl(l.url);
                return <div key={l.id} style={{display:'flex',alignItems:'center',gap:8,background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:8,padding:'7px 10px',transition:'border-color 120ms'}}
                  onMouseEnter={e=>e.currentTarget.style.borderColor='var(--border-strong)'}
                  onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
                  <svg style={{width:12,height:12,color:'var(--accent)',flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                  {linkUrl
                    ? <a href={linkUrl} target="_blank" rel="noopener noreferrer"
                        style={{flex:1,color:'var(--accent)',fontSize:13,textDecoration:'none',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif'}}
                        onMouseEnter={e=>e.currentTarget.style.textDecoration='underline'}
                        onMouseLeave={e=>e.currentTarget.style.textDecoration='none'}>
                        {l.title}
                      </a>
                    : <span style={{flex:1,color:'var(--text-secondary)',fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif'}}>{l.title} (blocked URL)</span>
                  }
                  <span style={{fontSize:11,color:'var(--text-muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:160,flexShrink:0}}>
                    {linkUrl ? (() => { try { return new URL(linkUrl).hostname; } catch { return ''; } })() : ''}
                  </span>
                  <button onClick={()=>removeWebLink(l.id)} className="del-btn" style={{padding:'2px 4px',flexShrink:0}} title="Remove link">
                    <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>;
              })}
            </div>
          </div>
        )}

        {/* legacy images not yet placed inline */}
        {(()=>{
          const inlineIds = new Set(bodyParts.filter(p=>p.type==='image').map(p=>p.id));
          const orphans = (note.images||[]).filter(img=>!inlineIds.has(img.id));
          if (!orphans.length) return null;
          return <div style={{marginTop:20}}>
            <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:10,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase'}}>Images</div>
            <div style={{display:'flex',flexWrap:'wrap',gap:14}}>
              {orphans.map(img=>{
                return <div key={img.id} style={{position:'relative',maxWidth:'100%',background:'var(--bg-surface)',borderRadius:10,overflow:'hidden',border:'1px solid var(--border)'}}>
                  <NoteImg img={img} style={{display:'block',maxWidth:'100%',maxHeight:280,objectFit:'contain'}}/>
                  <button aria-label="Remove image" onClick={()=>{ if (img.key) Files.remove(img.key); upNote({images:(note.images||[]).filter(x=>x.id!==img.id)}); }}
                    style={{position:'absolute',top:6,right:6,background:'rgba(0,0,0,.75)',border:'none',borderRadius:5,color:'#fff',cursor:'pointer',width:22,height:22,fontSize:13,lineHeight:1,display:'flex',alignItems:'center',justifyContent:'center'}}>×</button>
                  <input value={img.caption||''} onChange={e=>upNote({images:(note.images||[]).map(x=>x.id===img.id?{...x,caption:e.target.value}:x)})}
                    placeholder="Add caption…" style={{display:'block',width:'100%',background:'transparent',border:'none',borderTop:'1px solid var(--border)',color:'var(--text-secondary)',fontSize:11.5,padding:'6px 10px',outline:'none'}}/>
                </div>;
              })}
            </div>
          </div>;
        })()}
        {(note.files||[]).filter(f=>f.type==='text/plain').map(f=><TranscriptAttachment key={f.id} file={f} note={note}/>)}
      </div>

      {/* ── linked notes bar ── */}
      {linkedNotes.length>0 && (
        <div style={{padding:'8px 32px',borderTop:'1px solid var(--border)',display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',flexShrink:0}}>
          <span style={{fontSize:11,color:'var(--text-muted)',flexShrink:0}}>Linked:</span>
          {linkedNotes.map(n=>(
            <span key={n.id}
              style={{display:'inline-flex',alignItems:'center',gap:5,background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:6,padding:'2px 8px',fontSize:12,cursor:'pointer',transition:'border-color 110ms'}}
              onClick={()=>update('ui',{...state.ui,noteId:n.id})}
              onMouseEnter={e=>e.currentTarget.style.borderColor='var(--accent)'}
              onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
              <span style={{fontSize:12}}>{n.emoji||'📝'}</span>
              <span style={{color:'var(--text-tertiary)'}}>{n.title||'Untitled'}</span>
              <span onClick={e=>{e.stopPropagation();removeLink(n.id);}} className="del-btn" style={{marginLeft:2,padding:'0 2px',fontSize:13,lineHeight:1}}>×</span>
            </span>
          ))}
        </div>
      )}

      {/* ── footer ── */}
      <div style={{padding:'8px 32px',borderTop:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center',flexShrink:0}}>
        <span style={{fontSize:11,color:'var(--text-muted)',display:'flex',flexDirection:'column',gap:1}}>
          {note.created&&<span>Created <span style={{color:'var(--text-secondary)'}}>{new Date(note.created).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span></span>}
          <span>Updated <span style={{color:'var(--text-secondary)'}}>{new Date(note.updated).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span></span>
        </span>
        <button onClick={()=>{
            if(confirm('Delete this note?')){
              const id = note.id;
              purgeNoteFiles(state.notes, id);
              update('notes', prev => (prev||state.notes).filter(n=>n.id!==id));
              update('notesDeleted', prev => [...(prev||[]), { id, deletedAt: Date.now() }]);
              update('ui', {...state.ui, noteId:null});
            }
          }}
          className="del-btn" style={{fontSize:12,gap:5}}>
          <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> Delete note
        </button>
      </div>
    </div>
  );
}

/* ── NoteTabs — in-app tab strip for switching between open notes ──
   Not browser tabs: this is a single-page app, so each "tab" is just an entry
   in a device-local id list with the editor rendering whichever is active.
   Horizontally scrollable rather than shrinking tabs to nothing, so a title
   stays readable no matter how many are open. */
function NoteTabs({ notes, openIds, activeId, onSelect, onClose, fullView, onToggleFullView, isMobile }) {
  const stripRef = useRef(null);
  const activeRef = useRef(null);

  /* Keep the active tab in view when it changes from outside the strip —
     clicking a note in the list, or closing the tab to its right. */
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block:'nearest', inline:'nearest' });
  }, [activeId]);

  /* A vertical wheel over a horizontal strip should scroll it, not the page. */
  const onWheel = e => {
    const el = stripRef.current;
    if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft += e.deltaY;
  };

  const tabs = openIds.map(id => notes.find(n => n.id === id)).filter(Boolean);
  if (!tabs.length && !fullView) return null;

  return (
    <div style={{display:'flex',alignItems:'stretch',borderBottom:'1px solid var(--border)',background:'var(--bg-base)',flexShrink:0,minWidth:0}}>
      <div ref={stripRef} onWheel={onWheel} className="scrollbar"
        style={{display:'flex',alignItems:'stretch',gap:2,overflowX:'auto',overflowY:'hidden',flex:1,minWidth:0,padding:'4px 4px 0'}}>
        {tabs.map(n => {
          const active = n.id === activeId;
          return (
            <div key={n.id} ref={active ? activeRef : null}
              onClick={()=>onSelect(n.id)}
              /* Middle-click closes, matching every other tabbed interface. */
              onAuxClick={e=>{ if (e.button === 1) { e.preventDefault(); onClose(n.id); } }}
              title={n.title || 'Untitled'}
              style={{
                display:'flex',alignItems:'center',gap:6,flexShrink:0,cursor:'pointer',
                maxWidth:isMobile?150:200,padding:'6px 8px 6px 10px',borderRadius:'7px 7px 0 0',
                background:active?'var(--bg-surface)':'transparent',
                border:'1px solid',
                borderColor:active?'var(--border)':'transparent',
                borderBottom:'none',
                color:active?'var(--text-primary)':'var(--text-secondary)',
                transition:'background 110ms,color 110ms',
              }}
              onMouseEnter={e=>{ if(!active) e.currentTarget.style.background='var(--bg-surface)'; }}
              onMouseLeave={e=>{ if(!active) e.currentTarget.style.background='transparent'; }}>
              <span style={{fontSize:12,flexShrink:0}}>{n.emoji||'📝'}</span>
              <span style={{fontSize:12,fontWeight:active?600:500,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',minWidth:0}}>
                {n.title || 'Untitled'}
              </span>
              {/* A finger-sized target on phones and touch screens (see .note-tab-x). */}
              <button type="button" className={`note-tab-x${isMobile ? ' big' : ''}`} aria-label={`Close ${n.title || 'Untitled'}`} title="Close tab"
                onClick={e=>{e.stopPropagation();onClose(n.id);}}>×</button>
            </div>
          );
        })}
      </div>
      {/* Desktop only — on mobile the editor is already full-bleed, so this
          would only hide the bottom nav bar with no equivalent gain. */}
      {!isMobile && (
        <button onClick={onToggleFullView}
          title={fullView ? 'Exit full view (Esc)' : 'Full view — hide the sidebar and note list'}
          style={{flexShrink:0,alignSelf:'center',background:fullView?'var(--accent)':'transparent',border:'1px solid',borderColor:fullView?'var(--accent)':'var(--border)',borderRadius:6,color:fullView?'#fff':'var(--text-secondary)',cursor:'pointer',padding:'4px 7px',margin:'0 6px',display:'flex',alignItems:'center',gap:4,fontSize:11,fontFamily:'Manrope,sans-serif'}}>
          <span style={{width:12,height:12,display:'flex'}}>{fullView ? Ic.shrink : Ic.expand}</span>
          {fullView ? 'Exit' : 'Full'}
        </button>
      )}
    </div>
  );
}

/* ── NotesView ── */
/* fullView/setFullView are owned by App — full view also hides the sidebar and
   the cover banner, which live outside this component. */
/* One note in the list. Drawn again only when that note (or its selection)
   changes, so typing in one doesn't redraw the rest; `on` is a ref holding the
   list's current handlers. */
const NoteListCard = React.memo(function NoteListCard({ n, on, active, checked, folderName }) {
  return (
    <div 
      className={`note-card card cafe-notecard fadeUp ${active&&!checked?'sel':''} ${checked?'checked':''}`}
      style={{marginBottom:8,'--spine':spineFor(n.id)}}
      onClick={()=>{ checked?on.current.toggleSelect({stopPropagation:()=>{}},n.id):on.current.openNote(n.id); }}
      onContextMenu={e=>{e.preventDefault();on.current.setCtxMenu({x:e.clientX,y:e.clientY,id:n.id});}}>
      {/* pin/favourite button — visible on hover, or always if pinned */}
      <button className={`note-pin${n.pinned?' on':''}`} onClick={e=>on.current.togglePin(e,n.id)} title={n.pinned?'Unpin note':'Pin note'}>
        <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill={n.pinned?'currentColor':'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
      </button>
      {/* trash button — visible on hover */}
      <button className="note-del" onClick={e=>{e.stopPropagation();on.current.deleteNote(n.id);}} title="Delete note">
        <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
      </button>
      <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:5,paddingRight:56}}>
        {/* select checkbox */}
        <span className={`note-cb tick${checked?' on':''}`} onClick={e=>on.current.toggleSelect(e,n.id)} style={{width:15,height:15,borderRadius:4,flexShrink:0}}>
          {checked&&<svg style={{width:8,height:8}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
        </span>
        <span style={{fontSize:16,flexShrink:0}}>{n.emoji||'📝'}</span>
        <span style={{fontSize:13,fontWeight:600,color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>{n.title||'Untitled'}</span>
        {folderName&&<span style={{fontSize:10,color:'var(--accent)',flexShrink:0,maxWidth:54,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>📁{folderName}</span>}
      </div>
      <div style={{fontSize:12,color:'var(--text-secondary)',overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',lineHeight:1.5,marginBottom:6,wordBreak:'break-word'}}>
        {notePreview(n.body)}
      </div>
      {n.tags.length>0&&(
        <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
          {n.tags.slice(0,3).map(t=>(
            <span key={t} className="tag" style={{background:`${tagColor(t)}15`,color:tagColor(t),fontSize:10}}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
});
/* The note list draws this many to begin with, and more as you scroll. */
const NOTE_LIST_PAGE = 60;

function NotesView({ state, update, isMobile, fullView, setFullView }) {
  const [search, setSearch] = useState('');
  const [listWidth, setListWidth] = useState(280);
  const cafeUI = useContext(CafeCtx);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [ctxMenu, setCtxMenu] = useState(null);
  const [dateFilter, setDateFilter] = useState(null); // 'YYYY-MM-DD' or null
  const [showCal, setShowCal] = useState(false);
  const calBtnRef = useRef(null);
  const [favOnly, setFavOnly] = useState(false);
  const filterTag = state.ui.filterTag || '';
  const filterFolder = state.ui.folderId || null;
  const setFilterTag = t => update('ui',{...state.ui,filterTag:t});
  const noteId = state.ui.noteId;

  /* ── open tabs (device-local, see NoteTabsPref) ── */
  const [openIds, setOpenIds] = useState(() => NoteTabsPref.get());
  useEffect(() => { NoteTabsPref.set(openIds); }, [openIds]);

  /* Any note that becomes active gets a tab — so the existing "click a note in
     the list" paths need no changes, and a note opened on another device (ui.noteId
     syncs) surfaces here too. Also drops tabs for notes that no longer exist,
     which is how a tab disappears when its note is deleted or synced away. */
  useEffect(() => {
    setOpenIds(prev => {
      const live = prev.filter(id => state.notes.some(n => n.id === id));
      let next = (noteId && !live.includes(noteId)) ? [...live, noteId] : live;
      /* Evict oldest-first when over the cap, but never the note being edited —
         otherwise the strip could stop showing the very note on screen. */
      while (next.length > MAX_NOTE_TABS) {
        const dropIdx = next.findIndex(id => id !== noteId);
        if (dropIdx === -1) break;
        next = next.filter((_, i) => i !== dropIdx);
      }
      return next.length === prev.length && next.every((id,i) => id === prev[i]) ? prev : next;
    });
  }, [noteId, state.notes]);

  const openNote = id => update('ui', { ...state.ui, noteId: id });

  /* Tell other devices which tabs are open here — only as an offer they can
     take up (see notesUiAfterSync); it never opens anything there by itself. */
  useEffect(() => {
    if ((state.ui.openTabs || []).join() === openIds.join()) return;
    update('ui', u => ({ ...u, openTabs: openIds, noteDevice: DEVICE_ID, noteAt: Date.now() }), { lazy: true });
  }, [openIds]);

  /* Notes open on another device that aren't open here: offered, not opened. */
  const elsewhere = state.ui.notesElsewhere;
  const offerIds = elsewhere && !elsewhere.dismissed
    ? (elsewhere.ids || []).filter(id => state.notes.some(n => n.id === id) && !openIds.includes(id)) : [];
  const openElsewhere = () => {
    setOpenIds(prev => [...prev, ...offerIds.filter(id => !prev.includes(id))].slice(-MAX_NOTE_TABS));
    const target = elsewhere.active && state.notes.some(n => n.id === elsewhere.active) ? elsewhere.active : offerIds[offerIds.length - 1];
    update('ui', u => ({ ...u, noteId: target, notesElsewhere: { ...elsewhere, dismissed: true } }));
  };
  const dismissElsewhere = () => update('ui', u => ({ ...u, notesElsewhere: { ...elsewhere, dismissed: true } }));
  const elsewhereJsx = offerIds.length > 0 && (
    <div className="notes-elsewhere" role="status">
      <span className="ne-text">
        {offerIds.length === 1
          ? <>“{state.notes.find(n => n.id === offerIds[0])?.title || 'Untitled'}” is open on your other device</>
          : <>{offerIds.length} notes are open on your other device</>}
      </span>
      <button type="button" className="btn-primary ne-open" onClick={openElsewhere}>{offerIds.length === 1 ? 'Open it' : 'Open them'}</button>
      <button type="button" className="ne-x" aria-label="Not now" title="Not now" onClick={dismissElsewhere}>×</button>
    </div>
  );

  /* Computed from the current list rather than inside a setOpenIds updater:
     updaters can run during the render phase, and calling update() (which sets
     state in App) from there is an update-while-rendering. */
  const closeTab = id => {
    const idx = openIds.indexOf(id);
    const next = openIds.filter(x => x !== id);
    setOpenIds(next);
    /* Closing the active tab moves to its neighbour — the one on the right,
       falling back to the left — rather than dumping you on an empty editor. */
    if (id === noteId) openNote(next[idx] ?? next[idx - 1] ?? null);
  };

  const filterFolderDescIds = useMemo(
    () => filterFolder ? new Set(getFolderDescIds(filterFolder, state.folders||[])) : null,
    [filterFolder, state.folders]
  );
  const filtered = useMemo(() => state.notes.filter(n => {
    const q = search.toLowerCase();
    const dateStr = q && n.created ? new Date(n.created).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}).toLowerCase() : '';
    const matchQ = !q || n.title.toLowerCase().includes(q) || (n.body||'').toLowerCase().includes(q) || dateStr.includes(q)
      || (n.inks||[]).some(k => (k.text||'').toLowerCase().includes(q));
    const matchT = !filterTag || n.tags.includes(filterTag);
    const matchF = !filterFolderDescIds || filterFolderDescIds.has(n.folderId);
    const matchD = !dateFilter || (n.created && fmtKey(new Date(n.created)) === dateFilter);
    const matchFav = !favOnly || n.pinned;
    return matchQ && matchT && matchF && matchD && matchFav;
  }), [state.notes, search, filterTag, filterFolderDescIds, dateFilter, favOnly]);

  const grouped = useMemo(() => {
    const today = todayKey();
    const yesterday = fmtKey(new Date(Date.now() - 86400000));
    const byKey = {};
    [...filtered].sort((a,b)=>(b.created||0)-(a.created||0)).forEach(n => {
      const key = n.created ? fmtKey(new Date(n.created)) : '0000-00-00';
      const label = key === today ? 'Today' : key === yesterday ? 'Yesterday' :
        (n.created ? new Date(n.created).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : 'Unknown');
      if (!byKey[key]) byKey[key] = { label, items:[] };
      byKey[key].items.push(n);
    });
    return Object.entries(byKey).sort(([a],[b])=>b.localeCompare(a)).map(([,v])=>v);
  }, [filtered]);

  const [listCap, setListCap] = useState(NOTE_LIST_PAGE);
  const shownGroups = useMemo(() => {
    let left = listCap; const out = [];
    for (const g of grouped) { if (left <= 0) break; out.push(g.items.length <= left ? g : { ...g, items:g.items.slice(0, left) }); left -= g.items.length; }
    return out;
  }, [grouped, listCap]);
  /* callback ref: the marker sits after the last card drawn; near it, draw more */
  const moreIO = useRef(null);
  const moreRef = useCallback(el => {
    moreIO.current?.disconnect(); moreIO.current = null;
    if (!el) return;
    moreIO.current = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setListCap(c => c + NOTE_LIST_PAGE); }, { root:el.parentElement, rootMargin:'0px 0px 1200px 0px' });
    moreIO.current.observe(el);
  }, [listCap, filtered.length > listCap]);
  const folderNames = useMemo(() => new Map((state.folders||[]).map(f => [f.id, f.name])), [state.folders]);

  const newNote = () => {
    const n = { id:uid(), emoji:'📝', title:'', body:'', tags:[], links:[], images:[], files:[], folderId: filterFolder||null, created:Date.now(), updated:Date.now() };
    update('notes', [n, ...state.notes]);
    update('ui', {...state.ui, noteId:n.id});
  };

  /* ── import a PDF as its own note ──
     Uploads the file to R2, then extracts its text into the note body so the
     PDF's contents are reachable by the same search and tagging as any other
     note. The [pdf:…] marker at the top renders the document itself. */
  const pdfNoteInputRef = useRef(null);
  const [importing, setImporting] = useState(null); /* null | {label, error} */
  const [dragOver, setDragOver]   = useState(false);

  const importPdfAsNote = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') { setImporting({ label:'Not a PDF file', error:true }); return; }
    if (file.size > MAX_PDF_BYTES) { setImporting({ label:`Too large — max ${fmtBytes(MAX_PDF_BYTES)}`, error:true }); return; }
    try {
      setImporting({ label:`Uploading ${file.name}…` });
      const bytes = await file.arrayBuffer();
      const meta  = await Files.upload(file);

      let extracted = { text:'', pages:0, truncated:false };
      try {
        setImporting({ label:'Reading text…' });
        extracted = await extractPdfText(bytes, (p, total) =>
          setImporting({ label:`Reading text… page ${p} of ${total}` }));
      } catch {
        /* A PDF that resists text extraction (scanned, or DRM'd) is still
           perfectly good as an attachment — keep the note, skip the text. */
      }

      const fileId = uid();
      const rec = { id:fileId, key:meta.key, name:meta.name, size:meta.size, type:meta.type, uploadedAt:Date.now() };
      const title = (file.name || 'document.pdf').replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() || 'Untitled PDF';

      const parts = [`[pdf:${fileId}]`];
      if (extracted.text) {
        parts.push('---', extracted.text);
        if (extracted.truncated) parts.push(`\n_Text extraction truncated at ${fmtBytes(MAX_PDF_TEXT)} — the full document is attached above._`);
      } else {
        parts.push('---', '_No selectable text found in this PDF (it may be a scan). The document is attached above._');
      }

      const n = {
        id:uid(), emoji:'📄', title, body:parts.join('\n\n'),
        tags:[], links:[], images:[], files:[rec],
        folderId: filterFolder||null, created:Date.now(), updated:Date.now(),
      };
      update('notes', [n, ...state.notes]);
      update('ui', {...state.ui, noteId:n.id});
      setImporting(null);
    } catch (err) {
      setImporting({ label: pdfErrorLabel(err), error:true });
    }
  };

  const togglePin = (e, id) => {
    e.stopPropagation();
    update('notes', state.notes.map(n=>n.id===id?{...n,pinned:!n.pinned}:n));
  };
  const deleteNote = id => {
    purgeNoteFiles(state.notes, id);
    update('notes', state.notes.filter(n=>n.id!==id));
    update('notesDeleted', [...(state.notesDeleted||[]), { id, deletedAt: Date.now() }]);
    if (noteId===id) update('ui',{...state.ui,noteId:null});
    setSelectedIds(prev=>{ const s=new Set(prev); s.delete(id); return s; });
  };
  const toggleSelect = (e, id) => {
    e.stopPropagation();
    setSelectedIds(prev=>{ const s=new Set(prev); s.has(id)?s.delete(id):s.add(id); return s; });
  };
  const deleteSelected = () => {
    purgeNoteFiles(state.notes, selectedIds);
    update('notes', state.notes.filter(n=>!selectedIds.has(n.id)));
    update('notesDeleted', [...(state.notesDeleted||[]), ...[...selectedIds].map(id => ({ id, deletedAt: Date.now() }))]);
    if (selectedIds.has(noteId)) update('ui',{...state.ui,noteId:null});
    setSelectedIds(new Set());
  };
  const rowOn = useRef(null);
  rowOn.current = { openNote, toggleSelect, togglePin, deleteNote, setCtxMenu };
  const selectAll = () => setSelectedIds(new Set(filtered.map(n=>n.id)));
  const clearSel  = () => setSelectedIds(new Set());

  const selectedNote = state.notes.find(n=>n.id===noteId);
  /* Ranked by how often you actually use them, so the filter bar's visible
     slots go to the tags that earn them — see TagFilterBar. */
  const noteTagRanked = useMemo(()=>tagCounts(state.notes), [state.notes]);
  const noteTagCounts = useMemo(()=>new Map(noteTagRanked), [noteTagRanked]);
  const allTags       = useMemo(()=>noteTagRanked.map(([t])=>t), [noteTagRanked]);

  /* Mobile: full-screen editor with back button */
  if (isMobile && noteId && selectedNote) {
    return (
      <div className={cafeUI?'cafe-panel solid':undefined} style={{display:'flex',flexDirection:'column',height:'100%',overflow:'hidden'}}>
        <div style={{padding:'10px 10px 6px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',flexShrink:0}}>
          <button onClick={()=>update('ui',{...state.ui,noteId:null})}
            style={{background:'none',border:'none',color:'var(--accent)',cursor:'pointer',fontSize:14,fontFamily:'Manrope,sans-serif',fontWeight:600,display:'flex',alignItems:'center',gap:5,padding:'11px 8px',margin:'-11px -8px'}}>
            <svg style={{width:18,height:18}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
            Notes
          </button>
          {/* A big, obvious way to close the note — the tab's × is small to hit. */}
          <button type="button" className="note-close-btn" aria-label="Close note" onClick={()=>closeTab(noteId)}>
            Close
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
          </button>
        </div>
        <NoteTabs notes={state.notes} openIds={openIds} activeId={noteId}
          onSelect={openNote} onClose={closeTab}
          fullView={fullView} onToggleFullView={()=>setFullView(v=>!v)} isMobile={isMobile}/>
        <NoteEditor note={selectedNote} state={state} update={update} isMobile={isMobile}/>
      </div>
    );
  }

  const listPanel = (
    <div className={cafeUI?'cafe-panel':undefined}
      onDragOver={e=>{ if([...(e.dataTransfer?.types||[])].includes('Files')){ e.preventDefault(); e.dataTransfer.dropEffect='copy'; setDragOver(true);} }}
      onDragLeave={e=>{ if(!e.currentTarget.contains(e.relatedTarget)) setDragOver(false); }}
      onDrop={e=>{
        if(![...(e.dataTransfer?.types||[])].includes('Files')) return;
        e.preventDefault(); setDragOver(false);
        const f=[...(e.dataTransfer.files||[])].find(x=>x.type==='application/pdf');
        if(f) importPdfAsNote(f);
        else setImporting({label:'Only PDF files can be imported as notes',error:true});
      }}
      style={{
      width: isMobile ? '100%' : listWidth,
      minWidth: isMobile ? 0 : 160,
      borderRight: isMobile ? 'none' : '1px solid var(--border)',
      display:'flex', flexDirection:'column', overflow:'hidden',
      flex: isMobile ? 1 : 'none',
      position:'relative',
      outline: dragOver ? '2px dashed var(--accent)' : 'none',
      outlineOffset: -2,
    }}>
      {dragOver && (
        <div style={{position:'absolute',inset:0,zIndex:5,background:'rgba(129,140,248,.10)',display:'flex',alignItems:'center',justifyContent:'center',pointerEvents:'none'}}>
          <span style={{fontSize:12,fontWeight:600,color:'var(--accent)',background:'var(--modal-bg)',border:'1px solid var(--accent)',borderRadius:8,padding:'8px 14px'}}>
            Drop a PDF to import it as a note
          </span>
        </div>
      )}
      <div style={{padding:'16px 14px 10px',flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
          <span style={{fontFamily:'Fraunces,serif',fontSize:21,fontWeight:600,color:'var(--text-primary)',lineHeight:1.1}}>Notes</span>
          <span style={{fontSize:11,color:'var(--text-secondary)',marginTop:3}}>{state.notes.length} {state.notes.length===1?'note':'notes'}</span>
          <div style={{flex:1}}/>
          {cafeUI&&(
            <button type="button" onClick={cafeUI.openAmbience} className="icon-btn" title="Ambience" aria-label="Ambience" style={{width:30,height:30}}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="7" cy="18" r="2" fill="currentColor"/></svg>
            </button>
          )}
        </div>
        {elsewhereJsx}
        <div style={{display:'flex',gap:8,marginBottom:dateFilter?6:10}}>
          <input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes…" style={{flex:1,borderRadius:'var(--r-pill)',minWidth:0}}/>
          {/* calendar date-filter button */}
          <div style={{flexShrink:0}}>
            <button ref={calBtnRef} onClick={()=>setShowCal(v=>!v)} title="Filter by date" className="icon-btn" aria-expanded={showCal}
              style={{width:34,height:34,background:showCal||dateFilter?'var(--accent)':'var(--fill)',color:showCal||dateFilter?'#fff':'var(--text-secondary)'}}>
              <svg style={{width:15,height:15}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </button>
            {showCal&&(
              <Popover anchorRef={calBtnRef} onClose={()=>setShowCal(false)} width={252}>
                <CalendarPanel value={dateFilter} clearLabel="Clear date filter"
                  onPick={d=>{setDateFilter(d||null);setShowCal(false);}}
                  onClear={()=>{setDateFilter(null);setShowCal(false);}}/>
              </Popover>
            )}
          </div>
          {/* favourites-only toggle */}
          <button onClick={()=>setFavOnly(v=>!v)} title={favOnly?'Show all notes':'Show favourites only'} className="icon-btn"
            style={{width:34,height:34,background:favOnly?'var(--warning)':'var(--fill)',color:favOnly?'#fff':'var(--text-secondary)'}}>
            <svg style={{width:15,height:15}} viewBox="0 0 24 24" fill={favOnly?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </button>
          {/* import a PDF as its own note */}
          <button onClick={()=>{setImporting(null);pdfNoteInputRef.current?.click();}} title="Import a PDF as a note" className="icon-btn"
            style={{width:34,height:34,background:'var(--fill)'}}>
            <svg style={{width:15,height:15}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/>
            </svg>
          </button>
          <input ref={pdfNoteInputRef} type="file" accept="application/pdf,.pdf" style={{display:'none'}}
            onChange={e=>{const f=e.target.files?.[0];e.target.value='';importPdfAsNote(f);}}/>
          <button className="btn-primary" onClick={newNote} title="New note" style={{padding:0,width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            {React.cloneElement(Ic.plus,{style:{width:15,height:15}})}
          </button>
        </div>
        {importing && (
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:8,padding:'5px 11px',borderRadius:'var(--r-pill)',
                       background:importing.error?'rgba(244,63,94,.10)':'var(--accent-soft)',
                       border:`1px solid ${importing.error?'rgba(244,63,94,.30)':'var(--accent-ring)'}`}}>
            <span style={{fontSize:11,color:importing.error?'var(--danger)':'var(--accent)',flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis'}}>{importing.label}</span>
            {importing.error && <button onClick={()=>setImporting(null)} style={{background:'none',border:'none',color:'var(--danger)',cursor:'pointer',fontSize:14,lineHeight:1,padding:'0 2px'}}>×</button>}
          </div>
        )}
        {favOnly&&(
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:8,padding:'5px 11px',background:'rgba(245,158,11,.12)',border:'1px solid rgba(245,158,11,.28)',borderRadius:'var(--r-pill)'}}>
            <svg style={{width:11,height:11,color:'var(--warning)',flexShrink:0}} viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span style={{fontSize:11,color:'var(--warning)',flex:1}}>Favourites only</span>
            <button onClick={()=>setFavOnly(false)} style={{background:'none',border:'none',color:'var(--warning)',cursor:'pointer',fontSize:14,lineHeight:1,padding:'0 2px'}}>×</button>
          </div>
        )}
        {dateFilter&&(
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:8,padding:'5px 11px',background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',borderRadius:'var(--r-pill)'}}>
            <svg style={{width:11,height:11,color:'var(--accent)',flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span style={{fontSize:11,color:'var(--accent)',flex:1}}>
              {friendlyDate(dateFilter)}
            </span>
            <button onClick={()=>setDateFilter(null)} style={{background:'none',border:'none',color:'var(--accent)',cursor:'pointer',fontSize:14,lineHeight:1,padding:'0 2px'}}>×</button>
          </div>
        )}
        <TagFilterBar tags={allTags} counts={noteTagCounts} value={filterTag} onChange={setFilterTag} max={2}/>
        {/* mobile folder strip — horizontal scrollable chips */}
        {isMobile && (state.folders||[]).length > 0 && (
          <div style={{overflowX:'auto',display:'flex',gap:5,margin:'6px -14px 0',padding:'2px 14px 4px',scrollbarWidth:'none',flexShrink:0}}>
            <button onClick={()=>update('ui',{...state.ui,folderId:null})}
              style={{display:'flex',alignItems:'center',gap:4,padding:'5px 11px',borderRadius:99,border:'1.5px solid',flexShrink:0,fontSize:12,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif',
                background:!filterFolder?'var(--accent-soft)':'transparent',
                borderColor:!filterFolder?'var(--accent-ring)':'var(--border)',
                color:!filterFolder?'var(--accent)':'var(--text-secondary)'}}>
              All
            </button>
            {flattenFolderTree(buildFolderTree(state.folders||[])).map(f=>(
              <button key={f.id} onClick={()=>update('ui',{...state.ui,view:'notes',folderId:f.id})}
                style={{display:'flex',alignItems:'center',gap:5,padding:'4px 10px',borderRadius:99,border:'1.5px solid',flexShrink:0,fontSize:12,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap',fontFamily:'Manrope,sans-serif',
                  paddingLeft:f.depth>0?8+f.depth*4:10,
                  background:filterFolder===f.id?'var(--accent-soft)':'transparent',
                  borderColor:filterFolder===f.id?'var(--accent-ring)':'var(--border)',
                  color:filterFolder===f.id?'var(--accent)':'var(--text-secondary)'}}>
                <FolderIconSvg color={f.color||'slate'} iconId={f.icon} size={15}/>
                {f.depth>0&&<span style={{opacity:0.45,fontSize:10,marginRight:-2}}>{'›'.repeat(f.depth)}</span>}
                {f.name}
              </button>
            ))}
          </div>
        )}
        {/* desktop folder breadcrumb */}
        {!isMobile && filterFolder&&(()=>{
          const fldrs = state.folders||[];
          const path = [];
          let cur = fldrs.find(f=>f.id===filterFolder);
          while (cur) { path.unshift(cur); cur = cur.parentId ? fldrs.find(f=>f.id===cur.parentId) : null; }
          return (
            <div style={{display:'flex',alignItems:'center',gap:4,padding:'6px 0 2px',flexWrap:'wrap'}}>
              <svg style={{width:11,height:11,color:'var(--accent)',flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              {path.map((f,i)=>(
                <React.Fragment key={f.id}>
                  {i>0&&<span style={{fontSize:10,color:'var(--text-muted)'}}>›</span>}
                  <span onClick={()=>update('ui',{...state.ui,folderId:f.id})} style={{fontSize:11,color:f.id===filterFolder?'var(--accent)':'var(--text-secondary)',cursor:'pointer',fontWeight:600}}>{f.name}</span>
                </React.Fragment>
              ))}
              <button onClick={()=>update('ui',{...state.ui,folderId:null})} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:13,lineHeight:1,padding:'0 2px',marginLeft:2}}>×</button>
            </div>
          );
        })()}
      </div>
      <div style={{flex:1,overflow:'auto',padding:'0 10px 10px'}} className="scrollbar">
        {filtered.length===0 && <div style={{color:'var(--text-muted)',fontSize:13,padding:'20px 4px'}}>No notes found.</div>}
        {shownGroups.map(g=>(
          <div key={g.label}>
            <div style={{fontSize:10,fontWeight:700,letterSpacing:'.07em',color:'var(--text-muted)',textTransform:'uppercase',padding:'10px 4px 6px'}}>{g.label}</div>
            {g.items.map(n=>(
              <NoteListCard key={n.id} n={n} on={rowOn} active={noteId===n.id} checked={selectedIds.has(n.id)}
                folderName={!filterFolder && folderNames.get(n.folderId) || ''}/>
            ))}
          </div>
        ))}
        {filtered.length>listCap&&<div ref={moreRef} style={{height:1}} aria-hidden="true"/>}
        {/* bulk action bar */}
        {selectedIds.size>0&&(
          <div className="bulk-bar">
            <span style={{fontSize:12,color:'var(--text-secondary)',flex:1}}>{selectedIds.size} selected</span>
            <button onClick={selectAll} style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:12,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>All</button>
            <button onClick={clearSel}  style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:12,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Clear</button>
            <button onClick={deleteSelected} className="del-btn" style={{border:'1px solid rgba(244,63,94,.3)',borderRadius:6,padding:'4px 12px',fontSize:12,gap:5,fontFamily:'Manrope,sans-serif',fontWeight:600,color:'var(--danger)',background:'rgba(244,63,94,.08)'}}>
              <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              Delete {selectedIds.size}
            </button>
          </div>
        )}
        {/* right-click context menu */}
        {ctxMenu&&(
          <ContextMenu x={ctxMenu.x} y={ctxMenu.y} onClose={()=>setCtxMenu(null)} items={[
            {label:'Select', icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
              fn:()=>setSelectedIds(prev=>{const s=new Set(prev);s.add(ctxMenu.id);return s;})},
            'sep',
            {label:'Delete note', danger:true, icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>,
              fn:()=>deleteNote(ctxMenu.id)},
          ]}/>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return <div style={{display:'flex',height:'100%',overflow:'hidden'}}>{listPanel}</div>;
  }

  /* Full view drops the list panel (and, via App, the sidebar and cover banner)
     so the editor gets the whole page. Only meaningful with a note open —
     otherwise there'd be nothing left on screen. */
  const editorPane = (
    <div className={cafeUI?'cafe-editor-sheet':undefined} style={{flex:1,minWidth:0,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <NoteTabs notes={state.notes} openIds={openIds} activeId={noteId}
        onSelect={openNote} onClose={closeTab}
        fullView={fullView} onToggleFullView={()=>setFullView(v=>!v)} isMobile={isMobile}/>
      <NoteEditor note={selectedNote} state={state} update={update} isMobile={isMobile}/>
    </div>
  );

  if (fullView && selectedNote) {
    return <div style={{display:'flex',height:'100%',overflow:'hidden'}}>{editorPane}</div>;
  }

  return (
    <div style={{display:'flex',height:'100%',overflow:'hidden'}}>
      {listPanel}
      {/* drag-to-resize handle */}
      <div className="resize-handle"
        onMouseDown={e => {
          const startX = e.clientX, startW = listWidth;
          const onMove = mv => setListWidth(Math.max(160, Math.min(500, startW + mv.clientX - startX)));
          const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
          };
          document.body.style.cursor = 'col-resize';
          document.body.style.userSelect = 'none';
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
          e.preventDefault();
        }}
      />
      {editorPane}
    </div>
  );
}

/* ── TasksView ── */
const getMondayOfWeek = ts => {
  const d = new Date(ts);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  d.setHours(0,0,0,0);
  return d;
};
/* a usable timestamp: created if it's a real date, else updated, else now */
const validTs = (...xs) => { for (const x of xs) { const n = Number(x); if (Number.isFinite(n) && n > 0) return n; } return Date.now(); };
/* When a task is filed in the Archive: the week it was finished in (so a week's
   folder holds what got done that week); tasks archived unfinished — or done
   before completion times were recorded — by the week they were made. */
const archiveTsOf = t => (t.done && Number(t.completedAt) > 0) ? Number(t.completedAt) : validTs(t.created, t.updated);
const doneTsOf = t => validTs(t.completedAt, t.updated);
/* Weekly tidy: once the Mon–Sun week a task was finished in is over (after
   Sunday 23:59), it moves to the Archive. A task you take back out of the
   Archive stays out until it's finished again. */
const weekEndAfter = ts => { const m = getMondayOfWeek(ts); m.setDate(m.getDate() + 7); return m.getTime(); };
const autoArchivable = (t, now) => !!t.done && !t.archived
  && !(Number(t.unarchivedAt) >= doneTsOf(t)) && weekEndAfter(doneTsOf(t)) <= now;
const DONE_OPEN_KEY = 'folio_tasks_done_open', DONE_PEEK = 5;
const archiveWeekLabel = m => 'Week of ' + m.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});

/* ── MinutesField ──
   A labelled minutes box with − / + steppers, replacing bare number inputs
   (tiny native spinners, no label, unreadable on a phone). Typing keeps digits
   only; ↑/↓ step; an optional field (clearable) goes back to empty with −
   at its minimum. `value` is a string or number; onChange gets a string. */
function MinutesField({ label, value, onChange, min = 1, max = 999, step = 5, start, clearable, placeholder = '—', title, tone }) {
  const num = value === '' || value == null ? null : Number(value);
  const clamp = n => Math.max(min, Math.min(max, n));
  const bump = dir => {
    if (num == null) { if (dir > 0) onChange(String(clamp(start ?? step))); return; }
    const next = num + dir * step;
    if (dir < 0 && next < min) { onChange(clearable ? '' : String(min)); return; }
    onChange(String(clamp(next)));
  };
  return (
    <div className="minutes-field" title={title} style={tone ? { '--mf':tone } : undefined}>
      <span className="minutes-label">{label}</span>
      <div className="minutes-box" role="group" aria-label={label}>
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => bump(-1)} disabled={num == null || (!clearable && num <= min)}>−</button>
        <input inputMode="numeric" pattern="[0-9]*" autoComplete="off" aria-label={`${label} in minutes`} value={value ?? ''} placeholder={placeholder}
          onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
          onBlur={() => { if (num != null) { const c = clamp(num); if (c !== num) onChange(String(c)); } }}
          onKeyDown={e => { if (e.key === 'ArrowUp') { e.preventDefault(); bump(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1); } }}/>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => bump(1)} disabled={num != null && num >= max}>+</button>
        <span className="minutes-unit">min</span>
      </div>
    </div>
  );
}

/* A task with subtasks can only be completed once every subtask is. */
const openSubCount = t => (t.subtasks || []).filter(s => !s.done).length;
const taskLocked = t => !!t && !t.done && openSubCount(t) > 0;
const lockedNotice = t => { const n = openSubCount(t); return `Finish ${n} subtask${n !== 1 ? 's' : ''} before completing “${t.title}”.`; };
/* Unticking a subtask of a finished task, or adding one, reopens the task. */
const reopenTask = t => ({ ...t, done:false, completedAt:null });
/* Every task carries a subtasks list; imported or very old data may not, and
   the Tasks page reads its length. Applied whenever state is loaded or merged. */
const withSubtasks = t => Array.isArray(t?.subtasks) ? t : { ...t, subtasks:[] };
/* A short message anywhere in the app, shown at the top of the screen whatever
   the scroll position (the App listens for this event). */
const folioNotice = text => { try { window.dispatchEvent(new CustomEvent('folio-notice', { detail:text })); } catch {} };

function TasksView({ state, update, isMobile, pom, setPom }) {
  const [newTitle, setNewTitle] = useState('');
  const [newPrio, setNewPrio] = useState('medium');
  const [newDue, setNewDue] = useState('');
  const [newTags, setNewTags] = useState([]);
  const [newTimeBlock, setNewTimeBlock] = useState('');
  const [newPomWork, setNewPomWork] = useState(25);
  const [newPomBreak, setNewPomBreak] = useState(5);
  const [blockerEdit, setBlockerEdit] = useState(null);
  const [noteEditing, setNoteEditing] = useState({});
  const [expanded, setExpanded] = useState({});
  const [subInput, setSubInput] = useState({});
  const [editing, setEditing] = useState(null);
  const [editingSub, setEditingSub] = useState(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState(new Set());
  const [ctxMenu, setCtxMenu] = useState(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [peek, setPeek] = useState(null);   /* an archived task opened to read */
  /* Done can run to dozens by Sunday: the latest few, grouped by day, the rest
     a tap away; the whole section can be folded (remembered on this device). */
  const [doneOpen, setDoneOpenRaw] = useState(() => { try { return localStorage.getItem(DONE_OPEN_KEY) !== '0'; } catch { return true; } });
  const setDoneOpen = v => { setDoneOpenRaw(v); try { localStorage.setItem(DONE_OPEN_KEY, v ? '1' : '0'); } catch {} };
  const [doneAll, setDoneAll] = useState(false);
  /* which archive week-folders are open (key → bool); the newest week starts open.
     Remembered on this device. */
  const [archFolders, setArchFoldersRaw] = useState(() => { try { return JSON.parse(localStorage.getItem('folio_archive_folders') || '{}') || {}; } catch { return {}; } });
  const setArchFolders = fn => setArchFoldersRaw(prev => { const next = typeof fn === 'function' ? fn(prev) : fn; try { localStorage.setItem('folio_archive_folders', JSON.stringify(next)); } catch {} return next; });
  /* 'list' (grouped by date) or 'columns' (one column per priority); remembered on this device */
  const [layout, setLayoutRaw] = useState(() => { try { return localStorage.getItem('folio_tasks_layout') === 'columns' ? 'columns' : 'list'; } catch { return 'list'; } });
  const setLayout = v => { setLayoutRaw(v); try { localStorage.setItem('folio_tasks_layout', v); } catch {} };
  const [tagFilter, setTagFilter] = useState(() => state.ui.filterTag || '');
  const cafeUI = useContext(CafeCtx);
  /* The Tags view navigates here with ui.filterTag set. Consume it into this
     view's own filter and clear it, so it applies once rather than pinning the
     screen to that tag for the rest of the session. */
  useEffect(() => {
    if (!state.ui.filterTag) return;
    setTagFilter(state.ui.filterTag);
    update('ui', { ...state.ui, filterTag:'' });
  }, [state.ui.filterTag]);

  /* completedAt: when it was ticked, for the Work log's "tasks you ticked off" */
  const toggleTask = id => {
    const cur = state.tasks.find(t=>t.id===id);
    if (taskLocked(cur)) {
      folioNotice(lockedNotice(cur));
      setExpanded(prev => ({ ...prev, [id]:true }));   /* show what's left */
      return;
    }
    update('tasks', state.tasks.map(t=>t.id===id?{...t,done:!t.done,completedAt:t.done?null:Date.now(),updated:Date.now()}:t));
    if (cur && !cur.done) announceTaskDone(cur.id);
  };
  const toggleSub = (tid,sid) => update('tasks', state.tasks.map(t => {
    if (t.id!==tid) return t;
    const subtasks = (t.subtasks||[]).map(s=>s.id===sid?{...s,done:!s.done}:s);
    const unticked = (t.subtasks||[]).some(s=>s.id===sid && s.done);
    const base = { ...t, subtasks, updated:Date.now() };
    return unticked && t.done ? reopenTask(base) : base;
  }));
  const delTask = id => {
    update('tasks', state.tasks.filter(t=>t.id!==id));
    update('tasksDeleted', [...(state.tasksDeleted||[]), { id, deletedAt: Date.now() }]);
    setSelectedTaskIds(p=>{const s=new Set(p);s.delete(id);return s;});
  };
  /* the archive folder a task lands in (week of its creation date) */
  const archiveKeyOf = t => fmtKey(getMondayOfWeek(archiveTsOf(t)));
  /* Another page (the Work log) asked to show a task: open its card — in Done
     or the Archive if that's where it is — and scroll to it. */
  useEffect(() => {
    const id = state.ui.taskFocus; if (!id) return;
    const t = state.tasks.find(x => x.id === id);
    update('ui', { ...state.ui, taskFocus:null });
    if (!t) return;
    setExpanded(prev => ({ ...prev, [id]:true }));
    if (t.archived) {
      setArchiveOpen(true);
      const k = archiveKeyOf(t), [y, m] = k.split('-').map(Number);
      setArchFolders(prev => ({ ...prev, [`y:${y}`]:true, [`q:${y}-${Math.floor((m - 1) / 3) + 1}`]:true, [`m:${y}-${m}`]:true, [k]:true }));
      setPeek(id);   /* archived rows are compact: open it to read */
    } else if (t.done) { setDoneOpen(true); setDoneAll(true); }
    setTimeout(() => { const el = document.querySelector(`[data-task="${CSS.escape(id)}"]`); if (el) { el.scrollIntoView({ block:'center', behavior:'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } }, 120);
  }, [state.ui.taskFocus]);
  const announceArchived = list => {
    if (!list.length) return;
    setArchiveOpen(true);
    setArchFolders(prev => ({ ...prev, ...Object.fromEntries(list.flatMap(t => {
      const k = archiveKeyOf(t), [y, m] = k.split('-').map(Number);
      return [[`y:${y}`, true], [`q:${y}-${Math.floor((m - 1) / 3) + 1}`, true], [`m:${y}-${m}`, true], [k, true]];
    })) }));
    folioNotice(list.length === 1
      ? `Archived “${list[0].title}” — it's in ${archiveWeekLabel(getMondayOfWeek(archiveTsOf(list[0])))}.`
      : `Archived ${list.length} tasks — find them under Archive.`);
  };
  const archiveTask = id => {
    update('tasks', state.tasks.map(t=>t.id===id?{...t,archived:true,updated:Date.now()}:t));
    announceArchived(state.tasks.filter(t=>t.id===id));
  };
  const unarchiveTask = id => update('tasks', state.tasks.map(t=>t.id===id?{...t,archived:false,unarchivedAt:Date.now(),updated:Date.now()}:t));
  const archiveSelectedTasks = () => {
    update('tasks', state.tasks.map(t=>selectedTaskIds.has(t.id)?{...t,archived:true,updated:Date.now()}:t));
    announceArchived(state.tasks.filter(t=>selectedTaskIds.has(t.id)&&!t.archived));
    setSelectedTaskIds(new Set());
  };
  const toggleTaskSel = (e,id) => { e.stopPropagation(); setSelectedTaskIds(p=>{const s=new Set(p);s.has(id)?s.delete(id):s.add(id);return s;}); };
  const deleteSelectedTasks = () => {
    update('tasks',state.tasks.filter(t=>!selectedTaskIds.has(t.id)));
    update('tasksDeleted', [...(state.tasksDeleted||[]), ...[...selectedTaskIds].map(id => ({ id, deletedAt: Date.now() }))]);
    setSelectedTaskIds(new Set());
  };
  const addTaskTag = (id, tag) => {
    const c=tag.startsWith('#')?tag:'#'+tag;
    update('tasks',state.tasks.map(t=>t.id===id&&!(t.tags||[]).includes(c)?{...t,tags:[...(t.tags||[]),c],updated:Date.now()}:t));
    if (!state.tags.includes(c)) update('tags',[...state.tags,c]);
  };
  const removeTaskTag = (id, tag) => update('tasks',state.tasks.map(t=>t.id===id?{...t,tags:(t.tags||[]).filter(tg=>tg!==tag),updated:Date.now()}:t));
  /* Whole-set write, for the tag picker — it hands back the final list rather
     than one add or one remove at a time. Any genuinely new tag is registered
     in state.tags so it shows up as an option everywhere else. */
  const setTaskTags = (id, next) => {
    update('tasks', state.tasks.map(t => t.id===id ? {...t, tags:next, updated:Date.now()} : t));
    const fresh = next.filter(tg => !state.tags.includes(tg));
    if (fresh.length) update('tags', [...state.tags, ...fresh]);
  };
  const taskOnlyTags = useMemo(() => [...new Set(
    state.tasks.flatMap(t => t.tags||[]),
  )].sort((a,b)=>a.localeCompare(b)), [state.tasks]);

  const addTask = e => {
    e.preventDefault();
    if(!newTitle.trim()) return;
    const task = {id:uid(),title:newTitle,done:false,priority:newPrio,due:newDue,tags:newTags,subtasks:[],created:Date.now(),updated:Date.now(),pomWork:Number(newPomWork)||25,pomBreak:Number(newPomBreak)||5};
    if (newTimeBlock) task.timeBlock = Number(newTimeBlock);
    update('tasks',[task,...state.tasks]);
    const freshTags = newTags.filter(tg=>!state.tags.includes(tg));
    if (freshTags.length) update('tags',[...state.tags,...freshTags]);
    setNewTitle(''); setNewDue(''); setNewPrio('medium'); setNewTags([]); setNewTimeBlock(''); setNewPomWork(25); setNewPomBreak(5);
  };
  const cancelAdd = () => { setNewTitle(''); setNewDue(''); setNewPrio('medium'); setNewTags([]); setNewTimeBlock(''); setNewPomWork(25); setNewPomBreak(5); };
  const addSub = (tid) => {
    const v = subInput[tid]||'';
    if(!v.trim()) return;
    update('tasks',state.tasks.map(t=>t.id===tid?{...(t.done?reopenTask(t):t),subtasks:[...(t.subtasks||[]),{id:uid(),title:v,done:false}],updated:Date.now()}:t));
    setSubInput({...subInput,[tid]:''});
  };
  const startEdit = t => setEditing({ id:t.id, title:t.title, priority:t.priority||'medium', due:t.due||'', tags:t.tags||[], timeBlock:t.timeBlock??'', pomWork:t.pomWork??25, pomBreak:t.pomBreak??5 });
  const saveEdit = e => {
    e.preventDefault();
    if(!editing.title.trim()) return;
    update('tasks', state.tasks.map(t=>t.id===editing.id?{...t,title:editing.title,priority:editing.priority,due:editing.due,tags:editing.tags||[],timeBlock:editing.timeBlock?Number(editing.timeBlock):null,pomWork:Number(editing.pomWork)||25,pomBreak:Number(editing.pomBreak)||5,updated:Date.now()}:t));
    const newTags = (editing.tags||[]).filter(tg=>!state.tags.includes(tg));
    if (newTags.length) update('tags',[...state.tags,...newTags]);
    setEditing(null);
  };
  const startEditSub = (tid,s) => setEditingSub({ tid, sid:s.id, title:s.title });
  const saveEditSub = e => {
    e.preventDefault();
    if(!editingSub.title.trim()) return;
    update('tasks', state.tasks.map(t=>t.id===editingSub.tid?{...t,subtasks:t.subtasks.map(s=>s.id===editingSub.sid?{...s,title:editingSub.title}:s),updated:Date.now()}:t));
    setEditingSub(null);
  };
  const delSub = (tid,sid) => update('tasks', state.tasks.map(t=>t.id===tid?{...t,subtasks:t.subtasks.filter(s=>s.id!==sid),updated:Date.now()}:t));

  const updateTaskNotes = (id, text) =>
    update('tasks', state.tasks.map(t => t.id===id ? {...t, taskNotes:text, updated:Date.now()} : t));

  const promoteToNote = t => {
    const subList = (t.subtasks||[]).map(s=>`- [${s.done?'x':' '}] ${s.title}`).join('\n');
    const parts = [];
    if (t.taskNotes) parts.push(t.taskNotes);
    if (subList) parts.push(`## Checklist\n\n${subList}`);
    const body = parts.join('\n\n');
    const n = {id:uid(),emoji:'📝',title:t.title,body,tags:t.tags||[],links:[],images:[],files:[],folderId:null,created:Date.now(),updated:Date.now()};
    update('notes',[n,...state.notes]);
    update('ui',{...state.ui,view:'notes',noteId:n.id});
  };

  const PRIO_ORDER = { high:0, medium:1, low:2, none:3 };
  const byPrio = arr => [...arr].sort((a,b)=>(PRIO_ORDER[a.priority||'none']??3)-(PRIO_ORDER[b.priority||'none']??3));
  /* nearest date first (overdue on top, undated last), then priority, then oldest */
  const byDue = arr => [...arr].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')
    || (PRIO_ORDER[a.priority||'none']??3)-(PRIO_ORDER[b.priority||'none']??3) || (a.created||0)-(b.created||0));
  const taskFilter = t => !tagFilter || (t.tags||[]).includes(tagFilter);
  const taskTagRanked = useMemo(()=>tagCounts(state.tasks), [state.tasks]);
  const taskTagCounts = useMemo(()=>new Map(taskTagRanked), [taskTagRanked]);
  const allTaskTags   = useMemo(()=>taskTagRanked.map(([t])=>t), [taskTagRanked]);

  const groups = [
    /* overdue first, oldest at the top, so nothing late hides among future tasks */
    { label:'Overdue',  items: byDue(state.tasks.filter(t=>!t.archived&&!t.done&&t.due&&t.due<todayKey()&&taskFilter(t))) },
    { label:'Today',    items: byPrio(state.tasks.filter(t=>!t.archived&&!t.done&&t.due===todayKey()&&taskFilter(t))) },
    { label:'Upcoming', items: byDue(state.tasks.filter(t=>!t.archived&&!t.done&&t.due&&t.due>todayKey()&&taskFilter(t))) },
    { label:'No date',  items: byPrio(state.tasks.filter(t=>!t.archived&&!t.done&&!t.due&&taskFilter(t))) },
    /* most recently completed first (older tasks without a completion time go by their last change) */
    { label:'Done',     items: state.tasks.filter(t=>!t.archived&&t.done&&taskFilter(t)).sort((a,b)=>(Number(b.completedAt)||Number(b.updated)||0)-(Number(a.completedAt)||Number(a.updated)||0)) },
  ];
  const prioCols = [['high','High'],['medium','Medium'],['low','Low'],['none','No priority']].map(([id,label]) => ({
    id, label,
    items: byDue(state.tasks.filter(t => !t.archived && !t.done && taskFilter(t) && ((['high','medium','low'].includes(t.priority) ? t.priority : 'none') === id))),
  }));
  const archivedGroups = useMemo(() => {
    const archived = state.tasks.filter(t => t.archived && (!tagFilter || (t.tags||[]).includes(tagFilter)));
    const map = new Map();
    archived.forEach(t => {
      const monday = getMondayOfWeek(archiveTsOf(t));
      const key = fmtKey(monday);
      const label = archiveWeekLabel(monday);
      if (!map.has(key)) {
        const sunday = new Date(monday); sunday.setDate(sunday.getDate() + 6);
        const f = d => d.toLocaleDateString('en-GB', { day:'numeric', month:'short' });
        map.set(key, { label, key, range:`${f(monday)} – ${f(sunday)}`, items:[] });
      }
      map.get(key).items.push(t);
    });
    return [...map.values()].sort((a,b) => b.key.localeCompare(a.key));
  }, [state.tasks, tagFilter]);
  const visibleIds = groups.flatMap(g=>g.items.map(t=>t.id));
  const allVisibleSelected = visibleIds.length>0 && visibleIds.every(id=>selectedTaskIds.has(id));
  const toggleSelectAll = () => setSelectedTaskIds(allVisibleSelected ? new Set() : new Set(visibleIds));
  const todayK = todayKey();
  const live = state.tasks.filter(t => !t.archived);
  const openCount    = live.filter(t => !t.done).length;
  const overdueCount = live.filter(t => !t.done && t.due && t.due < todayK).length;
  const taskStats = [
    { n:live.filter(t => !t.done && t.due === todayK).length, label:'Due today' },
    { n:overdueCount, label:'Overdue' },
    { n:live.filter(t => !t.done && t.due && t.due > todayK).length, label:'Upcoming' },
    { n:live.filter(t => t.done).length, label:'Done' },
  ];

  /* One task card. A plain function (not a component) so inputs inside it keep focus across renders;
     shared by the list and the columns layout. */
  const taskCard = t => (
            <div key={t.id} data-task={t.id} className={`card cafe-taskcard${selectedTaskIds.has(t.id)?' sel':''}${t.done?' done':''}`}
              style={{marginBottom:8,'--spine':t.blocked&&!t.done?'var(--warning)':PRIO_SPINE[t.priority||'none']}}
              onContextMenu={e=>{e.preventDefault();setCtxMenu({x:e.clientX,y:e.clientY,id:t.id});}}>
              {editing&&editing.id===t.id ? (
                <form onSubmit={saveEdit} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,padding:'9px 12px 9px 20px',borderRadius:'var(--r-lg)',boxShadow:'inset 0 0 0 1.5px var(--accent)'}}>
                  <input className="input" autoFocus value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}
                    style={{flex:'1 1 140px',minWidth:0,background:'transparent',border:'none',padding:0,fontSize:13.5,color:'var(--text-primary)'}}/>
                  <div style={{display:'flex',gap:6,flexShrink:0,flexWrap:'wrap',...(isMobile?{width:'100%'}:{})}}>
                    <select value={editing.priority} onChange={e=>setEditing({...editing,priority:e.target.value})}
                      style={{background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:6,color:PRIO[editing.priority],fontSize:12,padding:'3px 7px'}}>
                      {Object.keys(PRIO).map(p=><option key={p} value={p}>{p}</option>)}
                    </select>
                    <DateField value={editing.due} onChange={d=>setEditing({...editing,due:d})} placeholder="Due date" presets="due"/>
                    <div className="timer-fields" role="group" aria-label="Time limits">
                      <MinutesField label="Time cap" value={editing.timeBlock} clearable start={30} step={5} max={600} placeholder="None" tone="var(--warning)"
                        title="Time cap: the most total minutes you want to spend on this task" onChange={v=>setEditing({...editing,timeBlock:v})}/>
                      <MinutesField label="Focus" value={editing.pomWork} step={5} max={120} tone="var(--accent)"
                        title="Pomodoro focus length" onChange={v=>setEditing({...editing,pomWork:v})}/>
                      <MinutesField label="Break" value={editing.pomBreak} step={1} max={60} tone="var(--success)"
                        title="Pomodoro break length" onChange={v=>setEditing({...editing,pomBreak:v})}/>
                    </div>
                    {/* tag management in edit */}
                    {(editing.tags||[]).map(tg=>(
                      <span key={tg} className="tag" style={{background:`${tagColor(tg)}22`,color:tagColor(tg),fontSize:11,padding:'3px 8px'}}>
                        {tg}<span onClick={()=>setEditing({...editing,tags:(editing.tags||[]).filter(x=>x!==tg)})} style={{cursor:'pointer',marginLeft:3,opacity:.7}}>×</span>
                      </span>
                    ))}
                    <TagEditor tags={editing.tags||[]} allTags={taskOnlyTags} compact
                      onChange={next=>setEditing({...editing,tags:next})}/>
                    <button className="btn-primary" type="submit" style={{padding:'4px 12px',fontSize:12}}>Save</button>
                    <button type="button" onClick={()=>setEditing(null)} style={{padding:'4px 10px',fontSize:12,background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',cursor:'pointer'}}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="task-row" style={{display:'flex',alignItems:'center',gap:9,padding:'10px 13px 10px 20px',flexWrap:'wrap'}}>
                  {/* select checkbox — bulk-edit affordance, see .task-sel */}
                  <span className={`tick task-sel${selectedTaskIds.has(t.id)?' on':''}`}
                    onClick={e=>toggleTaskSel(e,t.id)}
                    style={{width:15,height:15,borderRadius:4,flexShrink:0,opacity: selectedTaskIds.has(t.id)?1:undefined}}
                    title="Select">
                    {selectedTaskIds.has(t.id)&&<svg style={{width:8,height:8}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                  </span>
                  <span className={`tick${t.done?' on':''}`} onClick={()=>toggleTask(t.id)}
                    role="checkbox" aria-checked={!!t.done} aria-disabled={taskLocked(t) || undefined}
                    title={taskLocked(t) ? `Finish ${openSubCount(t)} subtask${openSubCount(t)!==1?'s':''} first` : (t.done ? 'Mark not done' : 'Mark done')}
                    style={taskLocked(t) ? { opacity:.35, cursor:'not-allowed' } : undefined}>
                    {t.done&&<svg style={{width:10,height:10}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                  </span>
                  <span style={{fontSize:13.5,color:t.done?'var(--text-muted)':'var(--text-primary)',textDecoration:t.done?'line-through':'none',wordBreak:'break-word',overflowWrap:'anywhere',minWidth:0}}>{t.title}</span>
                  {!t.done && (t.priority==='high'||t.priority==='medium'||t.priority==='low') && (
                    <span className="prio-chip" style={{'--p':PRIO_SPINE[t.priority]}}>{t.priority==='high'?'High':t.priority==='medium'?'Medium':'Low'}</span>
                  )}
                  {t.blocked&&!t.done&&(
                    <span style={{fontSize:10,color:'var(--warning)',fontWeight:600,flexShrink:0,display:'flex',alignItems:'center',gap:3,background:'#f59e0b18',border:'1px solid #f59e0b33',borderRadius:99,padding:'2px 7px'}}>
                      <svg style={{width:9,height:9}} viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15" stroke="currentColor" strokeWidth="2.5"/></svg>
                      {t.blockedReason||'On hold'}
                    </span>
                  )}
                  {/* Capped: past two, tags stop labelling the row and start
                      competing with the title. The rest are reachable — and
                      removable — through this row's edit mode. */}
                  <TagChips tags={t.tags||[]} max={2} size={10} onPick={tg=>removeTaskTag(t.id,tg)}/>
                  {/* Quick tag edit — same picker as edit mode, so the row and
                      the form can't drift apart. Hidden until hover, like the
                      other row actions. */}
                  {!t.done&&(
                    <span className="task-tagbtn">
                      <TagEditor tags={t.tags||[]} allTags={taskOnlyTags} compact label="Tag"
                        onChange={next=>setTaskTags(t.id,next)}/>
                    </span>
                  )}
                  <div style={{flex:1}}/>
                  {!t.done && t.parked && pom?.taskId !== t.id && (
                    <span className="task-parked" title={`Left for later — ${fmtClock(t.parked.remaining)} of ${t.parked.phase === 'work' ? 'focus' : 'break'} left`}><svg viewBox="0 0 24 24" width="9" height="9" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg> {fmtClock(t.parked.remaining)} left</span>
                  )}
                  {!t.done && (t.timeSpent || 0) > 0 && (
                    <span className="task-took" title="Focus on this task so far">⏱︎ {fmtStudy(t.timeSpent)} so far</span>
                  )}
                  {t.done && (t.focusAtDone ?? t.timeSpent) > 0 && (
                    <span className="task-took" title="Focus time this task took">⏱︎ {fmtStudy(t.focusAtDone ?? t.timeSpent)}</span>
                  )}
                  {(()=>{ const st = taskStamp(t);
                    return st && <span className="cafe-stamp" style={{color:st.color,flexShrink:0,margin:'0 4px'}}
                      title={t.due ? `Due ${friendlyDate(t.due)}` : undefined}>{st.text}</span>; })()}
                  {t.timeBlock&&<span style={{fontSize:10,color:'var(--warning)',display:'flex',alignItems:'center',gap:2,flexShrink:0}}
                    title={`Time cap: ${t.timeBlock}m${t.timeSpent?` · ${Math.round(t.timeSpent/60)}m spent`:''}`}>
                    <svg style={{width:9,height:9}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    {t.timeBlock}m
                  </span>}
                  {t.taskNotes&&!t.done&&(
                    <span style={{display:'flex',alignItems:'center',flexShrink:0,color:'var(--text-muted)'}} title="Has notes">
                      <svg style={{width:10,height:10}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                    </span>
                  )}
                  <button onClick={()=>setExpanded({...expanded,[t.id]:!expanded[t.id]})} className="icon-btn"
                    style={{width:'auto',minWidth:30,gap:4,padding:'0 7px',color:expanded[t.id]?'var(--accent)':'var(--text-secondary)'}}
                    title={t.subtasks.length>0?`${t.subtasks.filter(s=>s.done).length}/${t.subtasks.length} subtasks`:'Add subtasks'}>
                    <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.5" fill="currentColor" stroke="none"/></svg>
                    {t.subtasks.length>0&&<span style={{fontSize:10,color:expanded[t.id]?'var(--accent)':'var(--text-muted)'}}>{t.subtasks.filter(s=>s.done).length}/{t.subtasks.length}</span>}
                  </button>
                  {!t.done&&(
                    <button onClick={()=>{
                      if(pom?.taskId===t.id) { pomPlayClick(pom,setPom,t); return; }
                      if(pom) pomStop(pom,setPom,state.tasks,update,state.tasks.find(x=>x.id===pom.taskId));
                      if(t.parked && pomResume(t,setPom,update)) return;   /* left for later: pick it up */
                      if(t.timeBlock){
                        const capSecs=t.timeBlock*60, endsAt=Date.now()+capSecs*1000;
                        const next={taskId:t.id,mode:'cap',phase:'work',remaining:capSecs,endsAt,
                          sessionsDone:0,workSecs:capSecs,breakSecs:0,paused:false,awaitingStart:false};
                        setPom(next);
                        schedulePomodoroNotification(buildPomNotif(next,t));
                      } else {
                        const workSecs=(t.pomWork??25)*60, endsAt=Date.now()+workSecs*1000;
                        const next={taskId:t.id,mode:'pomodoro',phase:'work',remaining:workSecs,endsAt,
                          sessionsDone:0,workSecs,breakSecs:(t.pomBreak??5)*60,paused:false,awaitingStart:false};
                        setPom(next);
                        schedulePomodoroNotification(buildPomNotif(next,t));
                      }
                    }} className="icon-btn"
                      title={pom?.taskId===t.id?(pom.awaitingStart?'Start next phase':pom.paused?'Resume timer':'Pause timer'):t.parked?`Pick up where you left off (${fmtClock(t.parked.remaining)} left)`:(t.timeBlock?`Start ${t.timeBlock}m cap timer`:'Start pomodoro')}
                      style={{color:pom?.taskId===t.id?(pom.awaitingStart||pom.paused?'var(--warning)':'var(--success)'):'var(--text-muted)'}}>
                      {pom?.taskId===t.id&&!pom.paused&&!pom.awaitingStart
                        ? <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                        : <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                      }
                    </button>
                  )}
                  {!t.done&&(
                    <div style={{position:'relative'}}>
                      <button
                        onClick={()=>{
                          if(t.blocked){
                            update('tasks',state.tasks.map(t2=>t2.id===t.id?{...t2,blocked:false,blockedReason:'',updated:Date.now()}:t2));
                          } else {
                            setBlockerEdit(blockerEdit?.id===t.id?null:{id:t.id,reason:''});
                          }
                        }}
                        className="icon-btn"
                        title={t.blocked?`On hold${t.blockedReason?': '+t.blockedReason:''} — click to remove flag`:'Flag as on hold / waiting'}
                        style={{color:t.blocked?'var(--warning)':'var(--text-muted)'}}>
                        <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill={t.blocked?'currentColor':'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
                          <line x1="4" y1="22" x2="4" y2="15"/>
                        </svg>
                      </button>
                      {blockerEdit?.id===t.id&&(
                        <div style={{position:'absolute',right:0,top:'calc(100% + 4px)',zIndex:60,background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:10,padding:'12px',minWidth:210,boxShadow:'var(--shadow-3)'}}>
                          <div style={{fontSize:12,fontWeight:600,color:'var(--text-secondary)',marginBottom:8}}>Flag as on hold</div>
                          <input autoFocus placeholder="Waiting for… (optional)"
                            value={blockerEdit.reason}
                            onChange={e=>setBlockerEdit({...blockerEdit,reason:e.target.value})}
                            onKeyDown={e=>{
                              if(e.key==='Enter'){e.preventDefault();update('tasks',state.tasks.map(t2=>t2.id===t.id?{...t2,blocked:true,blockedReason:blockerEdit.reason,updated:Date.now()}:t2));setBlockerEdit(null);}
                              if(e.key==='Escape')setBlockerEdit(null);
                            }}
                            style={{width:'100%',background:'var(--bg-surface-2)',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-primary)',fontSize:12,padding:'5px 8px',outline:'none',fontFamily:'Manrope,sans-serif',boxSizing:'border-box'}}/>
                          <div style={{display:'flex',gap:6,marginTop:8}}>
                            <button onClick={()=>{update('tasks',state.tasks.map(t2=>t2.id===t.id?{...t2,blocked:true,blockedReason:blockerEdit.reason,updated:Date.now()}:t2));setBlockerEdit(null);}}
                              className="btn-primary" style={{fontSize:11,padding:'4px 12px'}}>Flag it</button>
                            <button onClick={()=>setBlockerEdit(null)}
                              style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:11,padding:'4px 10px',cursor:'pointer'}}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {!t.done&&(
                    <button onClick={()=>startEdit(t)} className="icon-btn" title="Edit task">
                      <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                  )}
                  <button onClick={()=>archiveTask(t.id)} className="icon-btn" title="Archive task">
                    <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="4" rx="1"/><path d="M4 7v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
                  </button>
                  <button onClick={()=>delTask(t.id)} className="icon-btn danger" title="Delete task">
                    <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                  </button>
                </div>
              )}
              {expanded[t.id]&&(
                <div style={{margin:'0 14px 0 20px',padding:'6px 0 12px',borderTop:'1px solid var(--border)'}}>
                  {/* subtasks */}
                  {t.subtasks.map(s=>(
                    <div key={s.id}>
                      {editingSub&&editingSub.tid===t.id&&editingSub.sid===s.id ? (
                        <form onSubmit={saveEditSub} style={{display:'flex',alignItems:'center',gap:6,padding:'4px 8px',borderRadius:6,border:'1px solid var(--accent)',marginBottom:2}}>
                          <input autoFocus value={editingSub.title} onChange={e=>setEditingSub({...editingSub,title:e.target.value})}
                            style={{flex:1,minWidth:0,background:'transparent',border:'none',color:'var(--text-primary)',fontSize:12.5,padding:0,outline:'none'}}/>
                          <button type="submit" style={{background:'none',border:'none',color:'var(--accent)',fontSize:11,cursor:'pointer'}}>save</button>
                          <button type="button" onClick={()=>setEditingSub(null)} style={{background:'none',border:'none',color:'var(--text-secondary)',fontSize:11,cursor:'pointer'}}>cancel</button>
                        </form>
                      ) : (
                        <div style={{display:'flex',alignItems:'center',gap:8,padding:'5px 8px',borderRadius:6}}>
                          <span className={`tick${s.done?' on':''}`} onClick={()=>toggleSub(t.id,s.id)} style={{width:14,height:14,borderRadius:4}}>
                            {s.done&&<svg style={{width:8,height:8}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                          </span>
                          <span style={{flex:1,fontSize:12.5,color:s.done?'var(--text-muted)':'var(--text-tertiary)',textDecoration:s.done?'line-through':'none'}}>{s.title}</span>
                          {!s.done&&(
                            <button onClick={()=>startEditSub(t.id,s)} className="del-btn" style={{color:'var(--text-muted)',padding:'2px 3px'}} title="Edit subtask">
                              <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </button>
                          )}
                          <button onClick={()=>delSub(t.id,s.id)} className="del-btn" style={{padding:'2px 3px'}} title="Delete subtask">
                            <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  <form onSubmit={e=>{e.preventDefault();addSub(t.id);}} style={{display:'flex',gap:6,marginTop:4}}>
                    <input value={subInput[t.id]||''} onChange={e=>setSubInput({...subInput,[t.id]:e.target.value})}
                      placeholder="Add subtask…" style={{background:'transparent',border:'none',borderBottom:'1px solid var(--border-strong)',color:'var(--text-secondary)',fontSize:12,padding:'3px 0',outline:'none',flex:1,minWidth:0}}/>
                    <button type="submit" style={{background:'none',border:'none',color:'var(--accent)',fontSize:12,cursor:'pointer'}}>add</button>
                  </form>

                  {/* task notes */}
                  <div style={{marginTop:12,borderTop:'1px solid var(--border)',paddingTop:8}}>
                    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:5}}>
                      <span style={{fontSize:10,fontWeight:700,letterSpacing:'.07em',color:'var(--text-muted)',textTransform:'uppercase'}}>Notes</span>
                      <div style={{display:'flex',alignItems:'center',gap:10}}>
                        {(t.taskNotes||noteEditing[t.id])&&(
                          <button onClick={()=>setNoteEditing({...noteEditing,[t.id]:!noteEditing[t.id]})}
                            style={{background:'none',border:'none',fontSize:11,color:'var(--text-muted)',cursor:'pointer',padding:0,fontFamily:'Manrope,sans-serif'}}>
                            {noteEditing[t.id]?'Preview':'Edit'}
                          </button>
                        )}
                        <button onClick={()=>promoteToNote(t)}
                          title="Convert task notes + subtasks into a full markdown note"
                          style={{background:'none',border:'none',fontSize:11,color:'var(--accent)',cursor:'pointer',display:'flex',alignItems:'center',gap:3,padding:0,fontFamily:'Manrope,sans-serif'}}>
                          <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                          Open as note
                        </button>
                      </div>
                    </div>
                    {noteEditing[t.id] ? (
                      <textarea
                        autoFocus
                        value={t.taskNotes||''}
                        onChange={e=>updateTaskNotes(t.id,e.target.value)}
                        onBlur={()=>{ if(!t.taskNotes) setNoteEditing({...noteEditing,[t.id]:false}); }}
                        placeholder="Add notes, links, findings… supports markdown"
                        style={{width:'100%',background:'transparent',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-primary)',fontSize:12.5,padding:'7px 9px',outline:'none',resize:'vertical',minHeight:80,fontFamily:'Manrope,sans-serif',boxSizing:'border-box',lineHeight:1.6}}
                      />
                    ) : t.taskNotes ? (
                      <div onClick={()=>setNoteEditing({...noteEditing,[t.id]:true})} style={{cursor:'text'}} className="md-view task-note-preview">
                        <MarkdownView content={t.taskNotes}/>
                      </div>
                    ) : (
                      <div onClick={()=>setNoteEditing({...noteEditing,[t.id]:true})}
                        style={{cursor:'text',padding:'4px 0',fontSize:12,color:'var(--text-muted)',fontStyle:'italic'}}>
                        Click to add notes… supports markdown
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
  );

  return (
    <div className="scrollbar cafe-scroll" style={{flex:1,overflow:'auto',padding:isMobile?'20px 16px':'32px 36px'}}>
      <div style={{maxWidth:1120,margin:'0 auto'}}>
      <CafeHero isMobile={isMobile}
        eyebrow={<>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>
          <span>{openCount ? `${openCount} open${overdueCount ? ` · ${overdueCount} overdue` : ''}` : 'All caught up'}</span>
        </>}
        title="Tasks"
        subtitle="Everything on your plate, sorted by when it's due."
        actions={<>
          <div className="journal-switch" role="tablist" aria-label="Task layout" style={{marginBottom:0}}>
            {[['list','List'],['columns','Columns']].map(([v,label])=>(
              <button key={v} type="button" role="tab" aria-selected={layout===v} className={layout===v?'on':undefined} onClick={()=>setLayout(v)}>{label}</button>
            ))}
          </div>
          {visibleIds.length>0&&(
            <button type="button" onClick={toggleSelectAll} className={cafeSecondaryCls(cafeUI)}>{allVisibleSelected?'Deselect all':'Select all'}</button>
          )}
          <AmbienceButton/>
        </>}/>
      <div className="cafe-stats-row">
        {taskStats.map(st => (
          <div key={st.label} className="card cafe-stat">
            <span style={{ fontFamily:'Fraunces,serif', fontSize:22, fontWeight:600, color:st.label==='Overdue'&&st.n?'var(--danger)':'var(--text-primary)', lineHeight:1.1 }}>{st.n}</span>
            <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)' }}>{st.label}</span>
          </div>
        ))}
      </div>
      {allTaskTags.length>0&&(
        <div className="card" style={{padding:'8px 12px',marginBottom:14}}>
          <TagFilterBar tags={allTaskTags} counts={taskTagCounts} value={tagFilter} onChange={setTagFilter}/>
        </div>
      )}

      {/* add task */}
      <form onSubmit={addTask} className="card" style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',marginBottom:26,padding:'9px 10px 9px 16px'}}>
        <input className="input" value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="New task…" style={{flex:'1 1 160px',minWidth:0,background:'transparent',border:'none',padding:0,fontSize:14}}/>
        <div style={{display:'flex',gap:8,flexShrink:0,flexWrap:'wrap',...(isMobile?{width:'100%'}:{})}}>
          <select value={newPrio} onChange={e=>setNewPrio(e.target.value)} style={{background:'var(--fill)',border:'1px solid var(--hairline)',borderRadius:'var(--r-pill)',color:PRIO[newPrio],fontSize:12,fontWeight:600,padding:'6px 10px',cursor:'pointer',outline:'none',fontFamily:'Manrope,sans-serif'}}>
            {Object.keys(PRIO).map(p=><option key={p} value={p}>{p}</option>)}
          </select>
          <DateField value={newDue} onChange={setNewDue} placeholder="Due date" presets="due"/>
          <button className="btn-primary" type="submit" style={{padding:'7px 18px',fontSize:13,flexShrink:0}}>Add</button>
          {(newTitle||newDue)&&(
            <button type="button" onClick={cancelAdd} className="btn-ghost" style={{padding:'7px 14px',fontSize:13,flexShrink:0}}>Cancel</button>
          )}
        </div>
        {newTitle&&(
          <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',width:'100%',borderTop:'1px solid var(--border)',paddingTop:7,marginTop:1}}>
            {(newTags||[]).map(tg=>(
              <span key={tg} className="tag" style={{background:`${tagColor(tg)}22`,color:tagColor(tg),fontSize:11,padding:'3px 8px',borderRadius:99}}>
                {tg}<span onClick={()=>setNewTags(newTags.filter(x=>x!==tg))} style={{cursor:'pointer',marginLeft:3,opacity:.7}}>×</span>
              </span>
            ))}
            <TagEditor tags={newTags} allTags={taskOnlyTags} compact label="Tag"
              onChange={setNewTags}/>
            <div style={{flex:1}}/>
            <div className="timer-fields" role="group" aria-label="Time limits">
              <MinutesField label="Time cap" value={newTimeBlock} clearable start={30} step={5} max={600} placeholder="None" tone="var(--warning)"
                title="Time cap: the most total minutes you want to spend on this task" onChange={setNewTimeBlock}/>
              <MinutesField label="Focus" value={newPomWork} step={5} max={120} tone="var(--accent)"
                title="Pomodoro focus length" onChange={setNewPomWork}/>
              <MinutesField label="Break" value={newPomBreak} step={1} max={60} tone="var(--success)"
                title="Pomodoro break length" onChange={setNewPomBreak}/>
            </div>
          </div>
        )}
      </form>

      {layout==='columns' && (
        prioCols.every(c=>c.items.length===0) ? null : (
          <div className="task-board" aria-label="Open tasks by priority">
            {prioCols.filter(c=>c.id!=='none'||c.items.length>0).map(c=>(
              <div key={c.id} className="task-col">
                <div className="task-col-head" style={{'--p':PRIO_SPINE[c.id]}}><span>{c.label}</span><span>{c.items.length}</span></div>
                {c.items.length===0 ? <div className="task-col-empty">Nothing here</div> : c.items.map(taskCard)}
              </div>
            ))}
          </div>
        )
      )}
      {groups.filter(g=>layout!=='columns'||g.label==='Done').map(g=>g.items.length===0?null:(
        <div key={g.label} style={{marginBottom:28}}>
          {g.label==='Overdue'
            ? <div className="task-overdue-head"><span>Overdue · {g.items.length}</span></div>
            : g.label==='Done'
            ? <ShelfLabel action={<span className="done-head-act">
                  <span style={{fontSize:11,opacity:.75}}>Moves to Archive when the week ends</span>
                  <button type="button" className="cafe-shelf-link" aria-expanded={doneOpen} onClick={()=>setDoneOpen(!doneOpen)}>{doneOpen ? 'Hide' : 'Show'}</button>
                </span>}>Done · {g.items.length}</ShelfLabel>
            : <ShelfLabel>{g.label} · {g.items.length}</ShelfLabel>}
          {g.label!=='Done' ? g.items.map(taskCard) : doneOpen && (() => {
            const shown = doneAll || tagFilter ? g.items : g.items.slice(0, DONE_PEEK);
            const dayOf = t => { const ts = Number(t.completedAt) || Number(t.updated) || 0; return ts ? fmtKey(new Date(ts)) : ''; };
            const label = k => !k ? 'Earlier' : k===todayKey() ? 'Today' : k===fmtKey(new Date(Date.now()-864e5)) ? 'Yesterday'
              : parseKey(k).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
            let last = null;
            return <>
              {shown.map(t => { const k = dayOf(t), head = k !== last; last = k; return (
                <React.Fragment key={t.id}>
                  {head && <div className="done-day">{label(k)}</div>}
                  {taskCard(t)}
                </React.Fragment>
              ); })}
              {!tagFilter && g.items.length > DONE_PEEK && (
                <button type="button" className="done-more" onClick={()=>setDoneAll(!doneAll)}>
                  {doneAll ? 'Show fewer' : `Show all ${g.items.length}`}
                </button>
              )}
            </>;
          })()}
        </div>
      ))}

      {visibleIds.length===0&&(
        <div className="card" style={{padding:'28px 20px',textAlign:'center',marginBottom:28}}>
          <div style={{fontFamily:'Fraunces,serif',fontSize:18,fontWeight:600,color:'var(--text-primary)',marginBottom:4}}>{tagFilter?`Nothing tagged ${tagFilter}`:'Your list is clear'}</div>
          <div style={{fontSize:13,color:'var(--text-secondary)'}}>{tagFilter?'Pick another tag, or clear the filter.':'Add a task above when something comes up.'}</div>
        </div>
      )}

      {/* archive section */}
      {archivedGroups.length > 0 && (
        <div style={{marginTop:8,marginBottom:8}}>
          <button onClick={()=>setArchiveOpen(v=>!v)} aria-expanded={archiveOpen}
            style={{display:'flex',alignItems:'center',gap:6,background:'none',border:'none',cursor:'pointer',
                    fontSize:11,fontWeight:700,letterSpacing:'.08em',color:cafeUI?.onScene?undefined:'var(--text-secondary)',opacity:.95,
                    textTransform:'uppercase',padding:'6px 0',marginBottom:archiveOpen?12:0,fontFamily:'Manrope,sans-serif'}}
            className={cafeUI?.onScene?'cafe-on-scene':undefined}>
            <svg style={{width:12,height:12,transform:archiveOpen?'rotate(90deg)':'none',transition:'transform 150ms',flexShrink:0}}
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            <svg style={{width:11,height:11,flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="3" width="20" height="4" rx="1"/><path d="M4 7v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7"/><line x1="10" y1="12" x2="14" y2="12"/>
            </svg>
            Archive
            <span>· {archivedGroups.reduce((n,g)=>n+g.items.length,0)}</span>
          </button>
          {archiveOpen && (() => {
            /* Year → quarter → month → week folders. The newest of each level starts
               open; choices are remembered per device; a tag filter opens everything
               that matched. A week belongs to the month (and so quarter/year) of its Monday. */
            const forceOpen = !!tagFilter;
            const years = [];
            for (const wg of archivedGroups) {
              const [y, m] = wg.key.split('-').map(Number);
              const q = Math.floor((m - 1) / 3) + 1;
              let yr = years.find(x => x.y === y);
              if (!yr) { yr = { y, key:`y:${y}`, quarters:[], count:0 }; years.push(yr); }
              let qt = yr.quarters.find(x => x.q === q);
              if (!qt) { qt = { q, key:`q:${y}-${q}`, months:[], count:0 }; yr.quarters.push(qt); }
              let mo = qt.months.find(x => x.m === m);
              if (!mo) { mo = { m, key:`m:${y}-${m}`, weeks:[], count:0 }; qt.months.push(mo); }
              mo.weeks.push(wg); mo.count += wg.items.length; qt.count += wg.items.length; yr.count += wg.items.length;
            }
            const MONTH_NAME = m => new Date(2000, m - 1, 1).toLocaleDateString('en-GB', { month:'long' });
            const QNAME = ['', 'Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];
            const isOpen = (key, byDefault) => forceOpen || (archFolders[key] ?? byDefault);
            const allKeys = years.flatMap(yr => [yr.key, ...yr.quarters.flatMap(qt => [qt.key, ...qt.months.flatMap(mo => [mo.key, ...mo.weeks.map(w => w.key)])])]);
            const allOpen = years.every((yr, yi) => isOpen(yr.key, yi === 0) && yr.quarters.every((qt, qi) => isOpen(qt.key, yi === 0 && qi === 0)
              && qt.months.every((mo, mi) => isOpen(mo.key, yi === 0 && qi === 0 && mi === 0)
                && mo.weeks.every((w, wi) => isOpen(w.key, yi === 0 && qi === 0 && mi === 0 && wi === 0)))));
            const topTags = items => Object.entries(items.reduce((m, t) => { (t.tags||[]).forEach(x => { m[x] = (m[x]||0) + 1; }); return m; }, {}))
              .sort((a, b) => b[1] - a[1]).slice(0, 3);
            const folder = ({ key, level, title, sub, count, items, open, children }) => {
              const panelId = `arch-${key.replace(/[^a-z0-9-]/gi, '_')}`;
              const tagTop = !open && items ? topTags(items) : [];
              return (
                <div key={key} className={`archive-folder lvl-${level}${open ? ' open' : ''}`}>
                  <button type="button" className="archive-folder-head" aria-expanded={open} aria-controls={open ? panelId : undefined}
                    aria-disabled={forceOpen || undefined} title={forceOpen ? 'Showing everything that matches the tag filter' : undefined}
                    onClick={() => !forceOpen && setArchFolders(prev => ({ ...prev, [key]: !open }))}>
                    <svg className="archive-folder-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {open
                        ? <path d="M3 8V6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h7.5A1.5 1.5 0 0 1 20 9v1M3.4 10h17.7a1 1 0 0 1 1 1.25l-1.6 7A1.5 1.5 0 0 1 19 19.4H5a1.5 1.5 0 0 1-1.5-1.2L2.2 11.3A1 1 0 0 1 3.4 10Z"/>
                        : <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V6.5Z"/>}
                    </svg>
                    <span className="archive-folder-title"><b>{title}</b>{sub && <span>{sub}</span>}</span>
                    {tagTop.length > 0 && (
                      <span className="archive-folder-tags">
                        {tagTop.map(([tg, n]) => <span key={tg} className="tag" style={{ background:`${tagColor(tg)}18`, color:tagColor(tg), fontSize:10 }}>{tg}{n > 1 ? ` ${n}` : ''}</span>)}
                      </span>
                    )}
                    <span className="archive-folder-count" aria-label={`${count} task${count !== 1 ? 's' : ''}`}>{count}</span>
                    <svg className="archive-folder-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" style={{ transform:open ? 'rotate(90deg)' : 'none' }}><polyline points="9 18 15 12 9 6"/></svg>
                  </button>
                  {open && <div id={panelId} className="archive-folder-body" role="region" aria-label={title}>{children}</div>}
                </div>
              );
            };
            const weekRows = items => (
              <>
                          {items.map(t=>(
                            <div key={t.id} style={{marginBottom:5}}
                              onContextMenu={e=>{e.preventDefault();setCtxMenu({x:e.clientX,y:e.clientY,id:t.id});}}>
                              <div className="card cafe-taskcard archive-row" data-task={t.id} style={{'--spine':'var(--border-strong)'}}>
                                <button type="button" className="archive-row-title archive-row-open" onClick={()=>setPeek(t.id)} title="See its notes, subtasks and focus time">{t.title || '(untitled)'}</button>
                                <span className="archive-row-meta">
                                  <TagChips tags={t.tags||[]} max={2} size={10}/>
                                  {t.due&&<span style={{fontSize:11,color:'var(--text-secondary)',whiteSpace:'nowrap'}}>{friendlyDate(t.due)}</span>}
                                </span>
                                <button onClick={()=>setPeek(t.id)} className="icon-btn" title="View notes and subtasks" aria-label={`View ${t.title}`} style={{color:'var(--text-secondary)'}}>
                                  <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                </button>
                                <button onClick={()=>unarchiveTask(t.id)} className="icon-btn" title="Restore from archive" style={{color:'var(--text-secondary)'}}>
                                  <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3"/></svg>
                                </button>
                                <button onClick={()=>delTask(t.id)} className="icon-btn danger" title="Delete permanently">
                                  <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                                </button>
                              </div>
                            </div>
                          ))}
              </>
            );
            return (
              <>
                {allKeys.length > 1 && !forceOpen && (
                  <div className="archive-tools">
                    <button type="button" className="archive-all-btn" onClick={() => setArchFolders(Object.fromEntries(allKeys.map(k => [k, !allOpen])))}>
                      {allOpen ? 'Collapse all folders' : 'Open all folders'}
                    </button>
                  </div>
                )}
                {years.map((yr, yi) => {
                  const yOpen = isOpen(yr.key, yi === 0);
                  return folder({ key:yr.key, level:'year', title:String(yr.y), sub:`${yr.quarters.length} quarter${yr.quarters.length !== 1 ? 's' : ''}`, count:yr.count, open:yOpen,
                    children: yr.quarters.map((qt, qi) => {
                      const qOpen = isOpen(qt.key, yi === 0 && qi === 0);
                      return folder({ key:qt.key, level:'quarter', title:`Q${qt.q} ${yr.y}`, sub:QNAME[qt.q], count:qt.count, open:qOpen,
                        children: qt.months.map((mo, mi) => folder({ key:mo.key, level:'month', title:`${MONTH_NAME(mo.m)} ${yr.y}`,
                          sub:`${mo.weeks.length} week${mo.weeks.length !== 1 ? 's' : ''}`, count:mo.count, items:mo.weeks.flatMap(w => w.items),
                          open:isOpen(mo.key, yi === 0 && qi === 0 && mi === 0),
                          children: mo.weeks.map((wg, wi) => folder({ key:wg.key, level:'week', title:wg.label, sub:wg.range, count:wg.items.length, items:wg.items,
                            open:isOpen(wg.key, yi === 0 && qi === 0 && mi === 0 && wi === 0), children:weekRows(wg.items) })) })),
                      });
                    }),
                  });
                })}
              </>
            );
          })()}
        </div>
      )}

      {/* bulk action bar */}
      {selectedTaskIds.size>0&&(
        <div className="bulk-bar" style={{margin:'0 0 16px'}}>
          <span style={{fontSize:12,color:'var(--text-secondary)',flex:1}}>{selectedTaskIds.size} selected</span>
          <button onClick={()=>setSelectedTaskIds(new Set())} style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:12,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Clear</button>
          <button onClick={archiveSelectedTasks} style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:12,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif',display:'flex',alignItems:'center',gap:4}}>
            <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="4" rx="1"/><path d="M4 7v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
            Archive
          </button>
          <button onClick={deleteSelectedTasks} className="del-btn" style={{border:'1px solid rgba(244,63,94,.3)',borderRadius:6,padding:'4px 12px',fontSize:12,gap:5,fontFamily:'Manrope,sans-serif',fontWeight:600,color:'var(--danger)',background:'rgba(244,63,94,.08)'}}>
            <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            Delete {selectedTaskIds.size}
          </button>
        </div>
      )}

      {/* right-click context menu */}
      {peek && <TaskPeek task={state.tasks.find(t => t.id === peek)} onClose={() => setPeek(null)}/>}
      {ctxMenu&&(
        <ContextMenu x={ctxMenu.x} y={ctxMenu.y} onClose={()=>setCtxMenu(null)} items={[
          ...(state.tasks.find(t=>t.id===ctxMenu.id)?.archived ? [] : [   /* archived tasks can't be selected: the selection would be invisible */
          {label:'Select', icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
            fn:()=>setSelectedTaskIds(p=>{const s=new Set(p);s.add(ctxMenu.id);return s;})},
          'sep', ]),
          state.tasks.find(t=>t.id===ctxMenu.id)?.archived
            ? {label:'Restore', icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3"/></svg>, fn:()=>unarchiveTask(ctxMenu.id)}
            : {label:'Archive', icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><rect x="2" y="3" width="20" height="4" rx="1"/><path d="M4 7v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7"/><line x1="10" y1="12" x2="14" y2="12"/></svg>, fn:()=>archiveTask(ctxMenu.id)},
          'sep',
          {label:'Delete task', danger:true, icon:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:13,height:13}}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>,
            fn:()=>delTask(ctxMenu.id)},
        ]}/>
      )}
      </div>
    </div>
  );
}

/* ── CalendarView ── */
const BLANK_FORM = { title:'', time:'09:00', duration:30, attendees:'', recurrence:'none', recurrenceDays:[], recurrenceEnd:'' };
const CAL_VIEW_KEY = 'folio_cal_view';
const CAL_VIEWS = [
  { id:'day',      label:'Day',       short:'Day' },
  { id:'workweek', label:'Work week', short:'Work' },
  { id:'week',     label:'Week',      short:'Week' },
  { id:'month',    label:'Month',     short:'Month' },
];

function occursOnDay(m, d) {
  const key = fmtKey(d);
  if (m.exceptionDate) return m.exceptionDate === key;     /* single edited occurrence */
  if (key < m.date) return false;
  if (m.recurrenceEnd && key > m.recurrenceEnd) return false;
  if ((m.exceptions||[]).includes(key)) return false;      /* overridden occurrence */
  if (m.date === key) return true;
  const r = m.recurrence || 'none';
  if (r === 'none')    return false;
  if (r === 'daily')   return true;
  if (r === 'weekly')  return (m.recurrenceDays||[]).includes(d.getDay());
  if (r === 'monthly') {
    const targetDay = parseKey(m.date).getDate();
    const daysInMonth = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
    return d.getDate() === Math.min(targetDay, daysInMonth);
  }
  return false;
}

function recurLabel(m) {
  if (!m.recurrence || m.recurrence === 'none') return null;
  if (m.recurrence === 'daily')   return 'Daily';
  if (m.recurrence === 'monthly') return 'Monthly';
  if (m.recurrence === 'weekly') {
    const names = [...(m.recurrenceDays||[])].sort((a,b)=>monIdx(a)-monIdx(b)).map(i=>DAY_SHORT[i]);
    return names.length ? names.join(', ') : 'Weekly';
  }
  return null;
}

/* ── People ──
   A glossary of the people you meet, learnt from what you type as attendees.
   state.people: [{ id, name, email, hidden?, created, updated }] — synced per
   person. The id comes from the email (or the name when there's none), so two
   devices learning the same person make the same record. Anyone named in a
   meeting but not stored yet still shows (found in meetings); "removing" one
   of those stores it as hidden so it stays gone. Meetings keep attendees as
   a plain "Name, Name" string. */
const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const personId = (name, email) => 'p-' + String(email || name || '').trim().toLowerCase().replace(/[^a-z0-9@._-]+/g, '-').slice(0, 80);
/* "Sam Patel <sam@x.com>", "sam@x.com" or "Sam Patel" */
function parsePerson(raw) {
  const t = String(raw || '').trim().replace(/^["']|["']$/g, '');
  if (!t) return null;
  const m = t.match(/^(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>$/);
  if (m) return { name:m[1].replace(/^["']|["']$/g, '').trim(), email:m[2].toLowerCase() };
  if (EMAIL_RE.test(t)) return { name:'', email:t.toLowerCase() };
  return { name:t, email:'' };
}
const splitAttendees = s => String(s || '').split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean);
const personLabel = p => p.name || p.email;
/* Everyone: stored people plus names found in meetings, with how often and
   when you last met them. */
function peopleIndex(state) {
  const by = new Map();
  for (const p of state.people || []) by.set(p.id, { ...p, meetings:0, last:'', stored:true });
  const find = token => {
    const t = token.toLowerCase();
    for (const p of by.values()) if ((p.email && p.email === t) || (p.name && p.name.toLowerCase() === t)) return p;
    return null;
  };
  for (const m of state.meetings || []) for (const tok of splitAttendees(m.attendees)) {
    const parsed = parsePerson(tok); if (!parsed) continue;
    let p = find(parsed.email || parsed.name) || (parsed.email && parsed.name ? find(parsed.name) : null);
    if (!p) { const id = personId(parsed.name, parsed.email); p = { id, name:parsed.name, email:parsed.email, meetings:0, last:'', stored:false }; by.set(id, p); }
    p.meetings++;
    const d = m.exceptionDate || m.date || '';
    if (d && d <= todayKey() && d > p.last) p.last = d;
  }
  return [...by.values()].filter(p => !p.hidden);
}

/* Attendees as chips with suggestions from the people you've met; whatever
   you add is remembered (onLearn). */
function AttendeesInput({ value, onChange, state, onLearn, placeholder = 'Names or emails' }) {
  const [text, setText] = useState('');
  const [hi, setHi] = useState(0);
  const chips = splitAttendees(value);
  const people = useMemo(() => peopleIndex(state), [state.people, state.meetings]);
  const q = text.trim().toLowerCase();
  const sugg = q ? people.filter(p => !chips.some(c => c.toLowerCase() === personLabel(p).toLowerCase())
      && ((p.name || '').toLowerCase().includes(q) || (p.email || '').includes(q)))
    .sort((a, b) => b.meetings - a.meetings || personLabel(a).localeCompare(personLabel(b))).slice(0, 6) : [];
  const add = raw => {
    const parsed = typeof raw === 'string' ? parsePerson(raw) : raw;
    if (!parsed || !(parsed.name || parsed.email)) return;
    const known = people.find(p => (parsed.email && p.email === parsed.email) || (parsed.name && p.name && p.name.toLowerCase() === parsed.name.toLowerCase()));
    const person = known ? { ...known, name:known.name || parsed.name, email:known.email || parsed.email } : parsed;
    const label = personLabel(person);
    if (!chips.some(c => c.toLowerCase() === label.toLowerCase())) onChange([...chips, label].join(', '));
    onLearn(person);
    setText(''); setHi(0);
  };
  const remove = c => onChange(chips.filter(x => x !== c).join(', '));
  return (
    <div className="att">
      <div className="att-box" onClick={e => e.currentTarget.querySelector('input')?.focus()}>
        {chips.map(c => {
          const p = people.find(x => personLabel(x).toLowerCase() === c.toLowerCase());
          return (
            <span key={c} className="att-chip" title={p?.email || c}>
              {c}{p?.email && p.name && <span className="att-mail">{p.email}</span>}
              <button type="button" aria-label={`Remove ${c}`} onClick={() => remove(c)}>×</button>
            </span>
          );
        })}
        <input value={text} placeholder={chips.length ? '' : placeholder} aria-label="Attendees"
          onChange={e => { const v = e.target.value; if (/[,;]$/.test(v)) { add(v.slice(0, -1)); return; } setText(v); setHi(0); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' && sugg.length) { e.preventDefault(); setHi(h => Math.min(sugg.length - 1, h + 1)); }
            else if (e.key === 'ArrowUp' && sugg.length) { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
            else if (e.key === 'Enter' && (text.trim() || sugg.length)) { e.preventDefault(); sugg[hi] ? add(sugg[hi]) : add(text); }
            else if (e.key === 'Backspace' && !text && chips.length) remove(chips[chips.length - 1]);
          }}
          onBlur={() => { if (text.trim()) add(text); }}
          onPaste={e => { const t = e.clipboardData?.getData('text') || ''; if (/[,;\n]/.test(t)) { e.preventDefault(); t.split(/[,;\n]+/).forEach(add); } }}/>
      </div>
      {sugg.length > 0 && (
        <div className="att-sugg" role="listbox" aria-label="People you've met">
          {sugg.map((p, i) => (
            <button key={p.id} type="button" role="option" aria-selected={i === hi} className={i === hi ? 'on' : undefined}
              onMouseDown={e => { e.preventDefault(); add(p); }}>
              <span className="att-av">{(personLabel(p)[0] || '?').toUpperCase()}</span>
              <span className="att-name">{p.name || p.email}</span>
              {p.name && p.email && <span className="att-mail">{p.email}</span>}
              {p.meetings > 0 && <span className="att-n">{p.meetings} meeting{p.meetings !== 1 ? 's' : ''}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* The glossary: everyone you've met, with their email — edit, add, remove. */
function PeopleModal({ state, update, onClose }) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState('');
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  const people = peopleIndex(state).sort((a, b) => b.meetings - a.meetings || personLabel(a).localeCompare(personLabel(b)));
  const qq = q.trim().toLowerCase();
  const shown = people.filter(p => !qq || (p.name || '').toLowerCase().includes(qq) || (p.email || '').includes(qq));
  const save = (p, patch) => update('people', prev => {
    const list = prev || [], now = Date.now(), cur = list.find(x => x.id === p.id);
    const next = { id:p.id, name:p.name, email:p.email, created:cur?.created || now, ...(cur || {}), ...patch, updated:now };
    return cur ? list.map(x => x.id === p.id ? next : x) : [...list, next];
  });
  const addNew = () => { const parsed = parsePerson(adding); if (!parsed) return; save({ id:personId(parsed.name, parsed.email), ...parsed }, parsed); setAdding(''); };
  const withEmail = people.filter(p => p.email).length;
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp people-modal" role="dialog" aria-label="People">
        <div className="wn-head">
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600 }}>People</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>{people.length} people · {withEmail} with an email — learnt from your meetings</div>
          </div>
          <button type="button" className="wn-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="wn-body scrollbar">
          <form className="people-add" onSubmit={e => { e.preventDefault(); addNew(); }}>
            <input className="input" value={adding} onChange={e => setAdding(e.target.value)} placeholder="Add someone — Name <email@work.com>" aria-label="Add a person"/>
            <button type="submit" className="btn-primary" disabled={!adding.trim()} style={{ opacity:adding.trim() ? 1 : .5 }}>Add</button>
          </form>
          {people.length > 6 && <input type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Find someone…" aria-label="Find someone"/>}
          {shown.length === 0 && <div style={{ fontSize:13, color:'var(--text-muted)', padding:'6px 2px' }}>{people.length ? 'No one matches.' : 'No one yet — add attendees to a meeting and they\'ll appear here.'}</div>}
          <div className="people-list">
            {shown.map(p => (
              <div key={p.id} className="people-row">
                <span className="att-av big">{(personLabel(p)[0] || '?').toUpperCase()}</span>
                <div className="people-fields">
                  <input defaultValue={p.name} placeholder="Name" aria-label={`Name of ${personLabel(p)}`}
                    onBlur={e => { const v = e.target.value.trim(); if (v !== (p.name || '')) save(p, { name:v }); }}/>
                  <input defaultValue={p.email} placeholder="email@…" aria-label={`Email of ${personLabel(p)}`} inputMode="email"
                    onBlur={e => { const v = e.target.value.trim().toLowerCase(); if (v !== (p.email || '')) save(p, { email:v }); }}/>
                </div>
                <span className="people-meta">{p.meetings ? `${p.meetings} meeting${p.meetings !== 1 ? 's' : ''}` : 'No meetings'}{p.last ? ` · last ${parseKey(p.last).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}` : ''}</span>
                <button type="button" className="work-x" aria-label={`Remove ${personLabel(p)}`} title="Remove from People (meetings keep their names)"
                  onClick={() => save(p, { hidden:true })}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CalendarView({ state, update, isMobile }) {
  const cafeUI = useContext(CafeCtx);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);
  const [panelWidth, setPanelWidth] = useState(310);
  const [notifPerm, setNotifPerm] = useState(() =>
    ('Notification' in window) ? Notification.permission : 'denied'
  );
  const [pushActive, setPushActive] = useState(false);
  const [pushToast,  setPushToast]  = useState(null); /* null | 'active' | 'foreground' */
  const [editModal,  setEditModal]  = useState(null);
  const [editForm,   setEditForm]   = useState(BLANK_FORM);
  const [editScope,  setEditScope]  = useState('all');
  const [confirmDel, setConfirmDel] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  /* Day · Work week · Week · Month, remembered per device. Week on a computer,
     Day on a phone (a week of columns is too narrow there). */
  const [view, setViewRaw] = useState(() => { try { const v = localStorage.getItem(CAL_VIEW_KEY); if (CAL_VIEWS.some(x => x.id === v)) return v; } catch {} return isMobile ? 'day' : 'week'; });
  const setView = v => { setViewRaw(v); try { localStorage.setItem(CAL_VIEW_KEY, v); } catch {} };
  const [editDay, setEditDay] = useState(null);   /* the occurrence's day an edit/delete is about */
  const [showPeople, setShowPeople] = useState(false);
  /* attendees typed into the open dialog, remembered only when the meeting is
     saved (a cancelled dialog's half-typed name isn't kept) */
  const pendingPeople = useRef({});
  const holdPerson = p => { if (p) pendingPeople.current[personLabel(p).toLowerCase()] = p; };
  const learnAttendees = attendees => {
    for (const label of splitAttendees(attendees)) learnPerson(pendingPeople.current[label.toLowerCase()] || parsePerson(label));
    pendingPeople.current = {};
  };
  /* remember a person typed as an attendee (new, or a name/email added to someone known) */
  const learnPerson = p => {
    if (!p || !(p.name || p.email)) return;
    update('people', prev => {
      const list = prev || [], now = Date.now();
      const cur = list.find(x => (p.email && x.email === p.email) || (p.name && x.name && x.name.toLowerCase() === p.name.toLowerCase()) || x.id === p.id);
      if (!cur) return [...list, { id:p.id || personId(p.name, p.email), name:p.name || '', email:p.email || '', created:now, updated:now }];
      const patch = { ...(!cur.name && p.name ? { name:p.name } : {}), ...(!cur.email && p.email ? { email:p.email } : {}), ...(cur.hidden ? { hidden:false } : {}) };
      return Object.keys(patch).length ? list.map(x => x === cur ? { ...x, ...patch, updated:now } : x) : list;
    });
  };

  useEffect(() => {
    if (notifPerm !== 'granted' || !('serviceWorker' in navigator)) {
      setPushActive(false); return;
    }
    navigator.serviceWorker.ready
      .then(reg => reg.pushManager.getSubscription())
      .then(sub => setPushActive(!!sub))
      .catch(() => setPushActive(false));
  }, [notifPerm]);

  const requestNotifPerm = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm !== 'granted') return;
    scheduleNotifications(state);
    const ok = await activatePush();
    if (ok) setPushActive(true);
    setPushToast(ok ? 'active' : 'foreground');
    setTimeout(() => setPushToast(null), 5000);
  };

  const calDate = state.ui.calDate ? parseKey(state.ui.calDate) : new Date();
  const selDate = state.ui.calDate || todayKey();
  const { times: selSalahTimes } = useSalahTimes(selDate, state.salah);
  /* the whole month's prayer times (plus the next month's, for a week that
     runs over) so every day in the week shows its own */
  const [salahDays, setSalahDays] = useState(null);
  useEffect(() => {
    const sl = state.salah;
    if (!sl?.enabled || sl.lat == null || sl.lng == null) { setSalahDays(null); return; }
    let dead = false;
    const next = (() => { const d = parseKey(selDate); d.setDate(d.getDate() + 7); return fmtKey(d); })();
    Promise.all([...new Set([selDate.slice(0, 7), next.slice(0, 7)])].map(m => loadSalahMonth(`${m}-01`, sl).catch(() => null)))
      .then(rs => { if (!dead) setSalahDays(Object.assign({}, ...rs.map(r => r?.days || {}))); });
    return () => { dead = true; };
  }, [selDate.slice(0, 7), state.salah?.enabled, state.salah?.lat, state.salah?.lng, state.salah?.method, state.salah?.asr]);

  const year = calDate.getFullYear(), month = calDate.getMonth();
  const firstDay = monIdx(new Date(year,month,1).getDay());
  const daysInMonth = new Date(year,month+1,0).getDate();
  const today = todayKey();
  const isToday = selDate === today;

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const cells = [];
  for(let i=0;i<firstDay;i++) cells.push(null);
  for(let d=1;d<=daysInMonth;d++) cells.push(new Date(year,month,d));

  const meetingsOnDay = d => state.meetings.filter(m => occursOnDay(m, d));

  /* Study plan per day, worked out from the courses: flashcard reviews FSRS has
     scheduled, lesson revisions, assignments due, course deadlines. Anything
     overdue is shown on today. */
  const studyByDay = useMemo(() => {
    const map = new Map();
    const at = k => { if (!map.has(k)) map.set(k, { cards:new Map(), lessons:[], assigns:[], ends:[], planned:[] }); return map.get(k); };
    const courses = state.courses || [];
    const { cards, lessons } = revisionPlan(state);
    for (const c of cards) {
      const k = cardDueKey(c), course = courses.find(x => x.id === c.courseId);
      if (!course) continue;
      const day = at(k); day.cards.set(course.id, { course, n:(day.cards.get(course.id)?.n || 0) + 1 });
    }
    for (const l of lessons) at(l.key < today ? today : l.key).lessons.push(l);
    for (const course of courses) if (course.status !== 'completed') for (const mod of course.modules || []) for (const lesson of mod.lessons || [])
      if (lesson.planDate && !lesson.done) at(lesson.planDate < today ? today : lesson.planDate).planned.push({ course, mod, lesson });
    for (const d of map.values()) d.planned.sort((a, b) => (a.lesson.planTime || '99').localeCompare(b.lesson.planTime || '99'));
    for (const course of courses) {
      if (course.status !== 'completed') for (const a of course.assignments || []) if (!a.done && a.due) at(a.due < today ? today : a.due).assigns.push({ a, course });
      if (course.endDate && course.status !== 'completed' && course.endDate >= today) at(course.endDate).ends.push(course);
    }
    return map;
  }, [state.courses, state.flashcards, today]);
  const studyOn = k => studyByDay.get(k);
  const cardTotal = d => d ? [...d.cards.values()].reduce((s, x) => s + x.n, 0) : 0;
  const selDayMeetings = meetingsOnDay(parseKey(selDate)).sort((a,b)=>a.time.localeCompare(b.time));

  const nav = dir => {
    const d = view === 'month' ? new Date(year, month + dir, 1)
      : (() => { const x = parseKey(selDate); x.setDate(x.getDate() + dir * (view === 'day' ? 1 : 7)); return x; })();
    update('ui', { ...state.ui, calDate:fmtKey(d) });
  };
  const goDay = (k, v) => { update('ui', { ...state.ui, calDate:k }); if (v) setView(v); };

  /* a new meeting on a day (the selected one by default), optionally at a time
     — clicking an empty slot in the time grid fills both */
  const openModal = (dateKey = selDate, time = null) => {
    pendingPeople.current = {};
    setForm({ ...BLANK_FORM, date:dateKey, ...(time ? { time } : {}), recurrenceDays:[parseKey(dateKey).getDay()] });
    setShowModal(true);
  };

  const addMeeting = e => {
    e.preventDefault();
    if(!form.title.trim()) return;
    const m = {
      id: uid(),
      title: form.title, time: form.time, duration: form.duration,
      attendees: form.attendees, date: form.date || selDate, noteId: '',
      recurrence: form.recurrence,
      recurrenceDays: form.recurrence==='weekly' ? form.recurrenceDays : [],
      recurrenceEnd: form.recurrence!=='none' ? form.recurrenceEnd : '',
      updated: Date.now(),
    };
    update('meetings',[...state.meetings, m]);
    learnAttendees(m.attendees);
    setShowModal(false);
  };

  const openMeetingNote = (m, dayKey = selDate) => {
    const recLine = recurLabel(m) ? `\n**Recurrence:** ${recurLabel(m)}${m.recurrenceEnd?' until '+m.recurrenceEnd:''}` : '';
    const body = `## Attendees\n${m.attendees||'—'}\n\n## Agenda\n- \n\n## Notes\n\n## Action Items\n- [ ] ${recLine}`;
    const n = { id:uid(), emoji:'🗓', title:`${m.title} — ${dayKey}`, body, tags:['#meeting'], links:[], images:[], created:Date.now(), updated:Date.now() };
    if (m.noteId && state.notes.some(x => x.id === m.noteId)) { update('ui', { ...state.ui, view:'notes', noteId:m.noteId }); return; }
    update('notes',[n,...state.notes]);
    update('meetings',state.meetings.map(x=>x.id===m.id?{...x,noteId:n.id,updated:Date.now()}:x));
    update('ui',{...state.ui,view:'notes',noteId:n.id});
  };

  const openEditMeeting = (m, dayKey = selDate) => {
    pendingPeople.current = {};
    setEditModal(m);
    setEditDay(dayKey);
    setConfirmDel(null);
    setEditScope('all');
    setEditForm({
      title:m.title, time:m.time, duration:m.duration, attendees:m.attendees||'',
      recurrence:m.recurrence||'none', recurrenceDays:m.recurrenceDays||[],
      recurrenceEnd:m.recurrenceEnd||'',
      day: m.exceptionDate || ((m.recurrence && m.recurrence !== 'none') ? dayKey : m.date),
    });
  };

  /* Move a meeting to another day. `fromKey` is the day it was picked up on.
     - one-off meeting / single edited occurrence: its date changes
     - one occurrence of a series: becomes its own entry on the new day and the
       series skips the old day (same mechanism as editing one occurrence)
     - a whole series: every date shifts by the same number of days (weekly
       weekdays shift with it), so "every Monday" moved by +2 is "every Wednesday" */
  const shiftKey = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return fmtKey(d); };
  const movedMeetings = (list, m, fromKey, toKey, scope, extra = {}) => {
    const now = Date.now();
    const recurring = m.recurrence && m.recurrence !== 'none' && !m.exceptionDate;
    if (m.exceptionDate) return list.map(x => x.id === m.id ? { ...x, ...extra, exceptionDate:toKey, date:toKey, updated:now } : x);
    if (!recurring) return list.map(x => x.id === m.id ? { ...x, ...extra, date:toKey, updated:now } : x);
    if (scope === 'one') {
      const occ = { ...m, ...extra, id:uid(), date:toKey, exceptionDate:toKey, editedFrom:m.editedFrom || m.id,
        recurrence:'none', recurrenceDays:[], recurrenceEnd:'', exceptions:[], updated:now };
      return [...list.map(x => x.id === m.id ? { ...x, exceptions:[...new Set([...(x.exceptions || []), fromKey])], updated:now } : x), occ];
    }
    const delta = Math.round((parseKey(toKey) - parseKey(fromKey)) / 86400000);
    return list.map(x => x.id !== m.id ? x : { ...x, ...extra,
      date: shiftKey(x.date, delta),
      recurrenceDays: (extra.recurrenceDays || x.recurrenceDays || []).map(d => ((d + delta) % 7 + 7) % 7),
      exceptions: (x.exceptions || []).map(k => shiftKey(k, delta)),
      updated: now });
  };
  const dropMeeting = (id, toKey) => {
    const m = state.meetings.find(x => x.id === id);
    if (!m || toKey === selDate) return;
    /* dragging one entry off a day moves just that occurrence */
    update('meetings', movedMeetings(state.meetings, m, selDate, toKey, 'one'));
    update('ui', { ...state.ui, calDate:toKey });
  };

  /* dropped in the time grid: that day, that time (one occurrence of a series) */
  const dropMeetingAt = (id, fromKey, toKey, time) => {
    const m = state.meetings.find(x => x.id === id);
    if (!m || (toKey === fromKey && time === m.time)) return;
    update('meetings', movedMeetings(state.meetings, m, fromKey, toKey, 'one', { time }));
  };

  const submitEditMeeting = e => {
    e.preventDefault();
    if (!editForm.title.trim()) return;
    const m = editModal;
    const isRecurring = m.recurrence && m.recurrence !== 'none';
    const updates = {
      title:editForm.title, time:editForm.time, duration:editForm.duration,
      attendees:editForm.attendees,
      recurrence:editForm.recurrence,
      recurrenceDays:editForm.recurrence==='weekly'?editForm.recurrenceDays:[],
      recurrenceEnd:editForm.recurrence!=='none'?editForm.recurrenceEnd:'',
    };
    const occDay = editDay || selDate;
    const day = editForm.day || occDay;
    const fromKey = m.exceptionDate || (isRecurring ? occDay : m.date);
    if (isRecurring && editScope==='one' && !m.exceptionDate) {
      const { recurrence, recurrenceDays, recurrenceEnd, ...occUpdates } = updates;
      update('meetings', movedMeetings(state.meetings, m, occDay, day, 'one', occUpdates));
    } else if (day !== fromKey) {
      update('meetings', movedMeetings(state.meetings, m, fromKey, day, 'all', updates));
    } else {
      update('meetings', state.meetings.map(x=>x.id===m.id?{...x,...updates,updated:Date.now()}:x));
    }
    if (day !== fromKey) update('ui', { ...state.ui, calDate:day });
    learnAttendees(updates.attendees);
    setEditModal(null);
  };

  const tombstoneMeetings = ids => update('meetingsDeleted', [...(state.meetingsDeleted||[]), ...ids.map(id => ({ id, deletedAt: Date.now() }))]);

  const handleDeleteClick = m => {
    const isRecurring = (m.recurrence && m.recurrence !== 'none') || m.exceptionDate;
    if (!isRecurring) {
      if (confirm(`Delete "${m.title}"?`)) {
        update('meetings', state.meetings.filter(x=>x.id!==m.id));
        tombstoneMeetings([m.id]);
      }
      return;
    }
    setConfirmDel(m.id === confirmDel ? null : m.id);
  };

  const doDeleteOne = (m, dayKey = selDate) => {
    if (m.exceptionDate) {
      update('meetings', state.meetings.filter(x=>x.id!==m.id));
      tombstoneMeetings([m.id]);
    } else {
      update('meetings', state.meetings.map(x=>x.id===m.id?{...x,exceptions:[...(x.exceptions||[]),dayKey],updated:Date.now()}:x));
    }
    setConfirmDel(null);
  };

  const doDeleteAll = m => {
    const origId = m.editedFrom || m.id;
    const removedIds = state.meetings.filter(x=>x.id===origId || x.editedFrom===origId).map(x=>x.id);
    update('meetings', state.meetings.filter(x=>x.id!==origId && x.editedFrom!==origId));
    tombstoneMeetings(removedIds);
    setConfirmDel(null);
  };

  /* toolbar toggle style helper */
  const tog = active => ({
    flex:1, padding:'6px 4px', borderRadius:6, fontSize:11.5, fontWeight:600,
    cursor:'pointer', border:'1px solid', transition:'all 110ms',
    background: active ? 'var(--accent)' : 'transparent',
    borderColor: active ? 'var(--accent)' : 'var(--border)',
    color: active ? '#fff' : 'var(--text-secondary)',
  });

  /* ── what's on a day ── */
  const tasksDueOn = k => (state.tasks || []).filter(t => !t.done && !t.archived && t.due === k);
  /* all-day items: study plan, revision, assignments, course ends, tasks due */
  const allDayItems = k => {
    const out = [], sd = studyOn(k);
    if (sd) {
      sd.planned.forEach(x => out.push({ key:'p' + x.lesson.id, tone:'plan', label:x.lesson.title, meta:`${x.lesson.planTime ? x.lesson.planTime + ' · ' : ''}${x.course.title}`,
        go:() => goRevise(update, state, x.course.id, x.lesson.id, false), tick:() => patchLesson(update, x.course.id, x.lesson.id, { done:true, doneAt:Date.now(), revisions:0, lastRevised:null }) }));
      const revN = cardTotal(sd) + sd.lessons.length;
      if (revN) out.push({ key:'rev', tone:'rev', label:`Revise ${revN}`, meta:[cardTotal(sd) ? `${cardTotal(sd)} card${cardTotal(sd) !== 1 ? 's' : ''}` : '', sd.lessons.length ? `${sd.lessons.length} lesson${sd.lessons.length !== 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '),
        go:() => { const c = [...sd.cards.values()][0]?.course || sd.lessons[0]?.course; if (c) goRevise(update, state, c.id); } });
      sd.assigns.forEach(x => out.push({ key:'a' + x.a.id, tone:'due', label:x.a.title, meta:`${x.a.due < today ? 'Overdue' : 'Due'} · ${x.course.title}`, go:() => goRevise(update, state, x.course.id, null, false) }));
      sd.ends.forEach(c => out.push({ key:'e' + c.id, tone:'due', label:`${c.title} ends`, meta:'Course target date', go:() => goRevise(update, state, c.id, null, false) }));
    }
    tasksDueOn(k).forEach(t => out.push({ key:'t' + t.id, tone:'task', label:t.title, meta:`Task${t.priority && t.priority !== 'none' ? ' · ' + t.priority : ''}`, go:() => update('ui', { ...state.ui, view:'tasks' }) }));
    return out;
  };
  const prayersOn = d => {
    if (!state.salah?.enabled || state.salah?.lat === null) return [];
    const pt = fmtKey(d) === selDate && selSalahTimes ? selSalahTimes : (salahDays ? salahDayFrom(salahDays, fmtKey(d), state.salah) : null);
    if (!pt) return [];
    return PRAYER_NAMES.filter(p => state.salah.prayers?.[p] !== false && pt[p] && pt[p] !== '--:--')
      .map(p => { const [h, m] = String(pt[p]).split(':').map(Number); return { name:PRAYER_LABELS[p], time:String(pt[p]).slice(0, 5), mins:h * 60 + m }; });
  };
  const toMins = t => { const [h, m] = String(t || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const hhmm = mins => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

  /* ── time grid (Day, Work week, Week) ── */
  const HOUR_H = isMobile ? 52 : 58;
  const gridDays = view === 'day' ? [parseKey(selDate)]
    : (() => { const m = getMondayOfWeek(parseKey(selDate).getTime()); return Array.from({ length:view === 'workweek' ? 5 : 7 }, (_, i) => { const d = new Date(m); d.setDate(m.getDate() + i); return d; }); })();
  const gridMeetings = gridDays.map(d => meetingsOnDay(d).map(m => ({ m, start:toMins(m.time), end:toMins(m.time) + Math.max(15, Number(m.duration) || 30) })).sort((a, b) => a.start - b.start || b.end - a.end));
  const startH = Math.min(7, ...gridMeetings.flat().map(x => Math.floor(x.start / 60)));
  const endH = Math.max(20, ...gridMeetings.flat().map(x => Math.ceil(x.end / 60)));
  const gridH = (endH - startH) * HOUR_H;
  const yOf = mins => (mins - startH * 60) / 60 * HOUR_H;
  /* side-by-side lanes for meetings that overlap */
  const laneOut = evs => {
    const out = []; let cluster = [], clusterEnd = -1;
    const flush = () => { const lanes = []; cluster.forEach(ev => { let i = lanes.findIndex(end => end <= ev.start); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = ev.end; ev.lane = i; }); cluster.forEach(ev => out.push({ ...ev, lanes:lanes.length })); cluster = []; };
    evs.forEach(ev => { if (ev.start >= clusterEnd && cluster.length) flush(); cluster.push(ev); clusterEnd = Math.max(clusterEnd, ev.end); });
    if (cluster.length) flush();
    return out;
  };
  const bodyRef = useRef(null);
  /* open the grid at the start of the working day (or an hour before now, today) */
  useLayoutEffect(() => {
    const el = bodyRef.current; if (!el || view === 'month') return;
    const showsToday = gridDays.some(d => fmtKey(d) === today);
    const nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const first = Math.min(...gridMeetings.flat().map(x => x.start), 8 * 60);
    el.scrollTop = Math.max(0, yOf(showsToday ? Math.min(nowM - 60, first) : first) - 8);
    /* on a narrow screen the week scrolls sideways: start at today (or the selected day) */
    const idx = gridDays.findIndex(d => fmtKey(d) === (showsToday ? today : selDate));
    const col = el.querySelectorAll('.cal-col')[idx];
    if (idx > 0 && col && el.scrollWidth > el.clientWidth) el.scrollLeft = col.offsetLeft - 54;
  }, [view, selDate]);
  const slotTime = (e, el) => { const r = el.getBoundingClientRect(); const mins = startH * 60 + (e.clientY - r.top) / HOUR_H * 60; return hhmm(Math.max(0, Math.min(23 * 60 + 45, Math.round(mins / 15) * 15))); };
  const nowD = new Date(nowTick), nowM = nowD.getHours() * 60 + nowD.getMinutes();
  const dayHead = d => {
    const k = fmtKey(d), items = allDayItems(k), cap = view === 'day' ? 99 : 3;
    return (
      <div key={k} className={`cal-col-head${k === today ? ' today' : ''}${k === selDate && view !== 'day' ? ' sel' : ''}`}>
        <button type="button" className="cal-col-date" onClick={() => goDay(k, view === 'day' ? null : 'day')} title={view === 'day' ? undefined : 'Open this day'}>
          <span className="cal-col-dow">{d.toLocaleDateString('en-GB', { weekday:view === 'day' ? 'long' : 'short' })}</span>
          <span className="cal-col-num">{d.getDate()}</span>
        </button>
        {items.length > 0 && (
          <div className="cal-allday">
            {items.slice(0, cap).map(it => (
              <div key={it.key} className={`cal-chip ${it.tone}`} role="button" tabIndex={0} title={`${it.label} — ${it.meta}`} onClick={it.go} onKeyDown={e => { if (e.key === 'Enter') it.go(); }}>
                <span className="cal-chip-label">{it.label}</span>
                {view === 'day' && <span className="cal-chip-meta">{it.meta}</span>}
                {view === 'day' && it.tick && <button type="button" className="fc-mini" onClick={e => { e.stopPropagation(); it.tick(); }}>Done</button>}
              </div>
            ))}
            {items.length > cap && <button type="button" className="cal-more" onClick={() => goDay(k, 'day')}>+{items.length - cap} more</button>}
          </div>
        )}
      </div>
    );
  };
  const timeGrid = (
    <div className="cal-grid" style={{ '--cols':gridDays.length, '--hour':HOUR_H + 'px' }}>
      <div className="cal-grid-body scrollbar" ref={bodyRef}>
        <div className="cal-grid-head">
          <div className="cal-gutter-head"/>
          {gridDays.map(dayHead)}
        </div>
        <div className="cal-grid-inner" style={{ height:gridH }}>
          <div className="cal-gutter">
            {Array.from({ length:endH - startH }, (_, i) => <span key={i} style={{ top:i * HOUR_H }}>{String(startH + i).padStart(2, '0')}:00</span>)}
          </div>
          {gridDays.map((d, di) => {
            const k = fmtKey(d), past = k < today;
            return (
              <div key={k} className={`cal-col${k === today ? ' today' : ''}${past ? ' past' : ''}`}
                onClick={e => { if (e.target === e.currentTarget) openModal(k, slotTime(e, e.currentTarget)); }}
                onDragOver={e => { if ([...e.dataTransfer.types].includes('text/x-meeting')) { e.preventDefault(); e.currentTarget.classList.add('drop'); } }}
                onDragLeave={e => e.currentTarget.classList.remove('drop')}
                onDrop={e => { e.currentTarget.classList.remove('drop'); const raw = e.dataTransfer.getData('text/x-meeting'); if (!raw) return; e.preventDefault();
                  const [id, fromKey, grab] = raw.split('|'); const t = toMins(slotTime({ clientY:e.clientY - Number(grab || 0) }, e.currentTarget)); dropMeetingAt(id, fromKey || k, k, hhmm(t)); }}>
                {prayersOn(d).map(p => (
                  <div key={p.name} className="cal-prayer" style={{ top:yOf(p.mins) }} title={`${p.name} ${p.time}`}><span>{p.name} {p.time}</span></div>
                ))}
                {laneOut(gridMeetings[di]).map(({ m, start, end, lane, lanes }) => {
                  const rec = !!recurLabel(m), h = Math.max(22, (end - start) / 60 * HOUR_H - 2), isPast = k < today || (k === today && end <= nowM);
                  return (
                    <div key={m.id} className={`cal-ev cal-meeting${rec ? ' rec' : ''}${isPast ? ' done' : ''}${h < 40 ? ' short' : ''}${h < 40 && (view !== 'day' || lanes > 2) ? ' tiny' : ''}`} role="button" tabIndex={0}
                      style={{ top:yOf(start) + 1, height:h, left:`calc(${lane / lanes * 100}% + 3px)`, width:`calc(${100 / lanes}% - 6px)` }}
                      draggable={!isMobile} title={`${m.title} · ${m.time}–${hhmm(end)}${m.attendees ? ' · ' + m.attendees : ''}${rec ? ' · ' + recurLabel(m) : ''}`}
                      onDragStart={e => { const r = e.currentTarget.getBoundingClientRect(); e.dataTransfer.setData('text/x-meeting', `${m.id}|${k}|${Math.round(e.clientY - r.top)}`); e.dataTransfer.effectAllowed = 'move'; }}
                      onClick={() => openEditMeeting(m, k)} onKeyDown={e => { if (e.key === 'Enter') openEditMeeting(m, k); }}>
                      <span className="cal-ev-title">{rec && <span className="cal-ev-rec" aria-label="Repeats">↻︎</span>}{m.title}</span>
                      <span className="cal-ev-time">{m.time}–{hhmm(end)}</span>
                      {h >= 58 && m.attendees && <span className="cal-ev-who">{m.attendees}</span>}
                      {view === 'day' && h >= 72 && (
                        <button type="button" className="cal-ev-note" onClick={e => { e.stopPropagation(); openMeetingNote(m, k); }}>{m.noteId ? 'Open note' : '+ Note'}</button>
                      )}
                    </div>
                  );
                })}
                {k === today && nowM >= startH * 60 && nowM <= endH * 60 && <div className="cal-now" style={{ top:yOf(nowM) }}><i/></div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  /* ── month ── */
  const monthGrid = (
    <div className="cal-month">
      <div className="cal-month-head">{WEEK_ORDER.map(i => DAY_SHORT[i]).map((d, i) => <div key={i}>{isMobile ? d[0] : d}</div>)}</div>
      <div className="cal-month-grid">
        {cells.map((d, i) => d === null ? <div key={`e${i}`} className="cal-cell empty"/> : (() => {
          const k = fmtKey(d), ms = meetingsOnDay(d).sort((a, b) => a.time.localeCompare(b.time)), items = allDayItems(k);
          const cap = isMobile ? 2 : 3, shown = [...ms.map(m => ({ m })), ...items].slice(0, cap), more = ms.length + items.length - shown.length;
          return (
            <div key={k} className={`cal-cell${k === today ? ' today' : ''}${k === selDate ? ' sel' : ''}${k < today ? ' past' : ''}`}
              onClick={() => goDay(k)} onDoubleClick={() => goDay(k, 'day')}
              onDragOver={e => { if ([...e.dataTransfer.types].includes('text/x-meeting')) { e.preventDefault(); e.currentTarget.classList.add('drop'); } }}
              onDragLeave={e => e.currentTarget.classList.remove('drop')}
              onDrop={e => { e.currentTarget.classList.remove('drop'); const raw = e.dataTransfer.getData('text/x-meeting'); if (raw) { e.preventDefault(); const [id, fromKey] = raw.split('|'); const m = state.meetings.find(x => x.id === id); if (m) dropMeetingAt(id, fromKey || selDate, k, m.time); update('ui', { ...state.ui, calDate:k }); } }}>
              <div className="cal-cell-num">{d.getDate()}</div>
              {shown.map((x, j) => x.m
                ? <div key={x.m.id + j} className={`cal-mchip${recurLabel(x.m) ? ' rec' : ''}`} title={`${x.m.time} ${x.m.title}`}>{!isMobile && <b>{x.m.time}</b>}{x.m.title}</div>
                : <div key={x.key} className={`cal-chip ${x.tone}`} title={`${x.label} — ${x.meta}`}><span className="cal-chip-label">{x.label}</span></div>)}
              {more > 0 && <div className="cal-more">+{more} more</div>}
            </div>
          );
        })())}
      </div>
    </div>
  );

  const title = view === 'month' ? `${MONTHS[month]} ${year}`
    : view === 'day' ? parseKey(selDate).toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })
    : (() => { const a = gridDays[0], b = gridDays[gridDays.length - 1]; const f = (d, y) => d.toLocaleDateString('en-GB', { day:'numeric', month:'short', ...(y ? { year:'numeric' } : {}) }); return `${f(a)} – ${f(b, true)}`; })();

  return (
    <div className={isMobile && view === 'month' ? 'cal-phone-scroll' : undefined} style={{display:'flex',flex:1,minHeight:0,overflowX:'hidden',overflowY:isMobile && view === 'month'?'auto':'hidden',flexDirection:isMobile?'column':'row'}}>

      <div className={['cal-main', cafeUI?'cafe-cal-sheet':''].join(' ').trim()} style={{padding:isMobile?'10px 8px':'18px 22px 18px 26px'}}>
        <div className="cal-bar">
          <div className="cal-nav">
            <button type="button" onClick={()=>nav(-1)} aria-label="Previous">‹</button>
            <button type="button" onClick={()=>update('ui',{...state.ui,calDate:today})} className="cal-today-btn">Today</button>
            <button type="button" onClick={()=>nav(1)} aria-label="Next">›</button>
          </div>
          <h2 className="cal-title">{title}</h2>
          <div className="cal-views" role="tablist" aria-label="Calendar view">
            {CAL_VIEWS.map(v => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : undefined} onClick={() => setView(v.id)}>{isMobile ? v.short : v.label}</button>
            ))}
          </div>
          <button type="button" className="btn-primary cal-add" onClick={() => openModal(view === 'month' || view === 'day' ? selDate : (gridDays.some(d => fmtKey(d) === today) ? today : fmtKey(gridDays[0])))}>+ {isMobile ? 'Meeting' : 'Add meeting'}</button>
          <button type="button" className="cal-icon cal-people-btn" onClick={() => setShowPeople(true)} title="People you meet, with their emails" aria-label="People">
            <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            {!isMobile && <span style={{fontSize:12.5,fontWeight:700}}>People</span>}
          </button>
          <button onClick={requestNotifPerm} className="cal-icon"
            title={notifPerm!=='granted'?'Enable alerts':pushActive?'Background push active':'Alerts on (foreground only)'}
            style={{color:notifPerm==='granted'?(pushActive?'var(--warning)':'var(--success)'):'var(--text-muted)'}}>
            <svg style={{width:14,height:14}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            {notifPerm==='granted' && pushActive && <span style={{fontSize:9,fontWeight:700,letterSpacing:'.04em'}}>BG</span>}
          </button>
          {cafeUI&&(
            <button type="button" onClick={cafeUI.openAmbience} title="Ambience" aria-label="Ambience" className="cal-icon">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="7" cy="18" r="2" fill="currentColor"/></svg>
            </button>
          )}
        </div>
        {pushToast && (
          <div style={{display:'flex',alignItems:'center',gap:8,padding:'9px 14px',borderRadius:8,marginBottom:12,
            background:pushToast==='active'?'rgba(245,158,11,0.08)':'rgba(16,185,129,0.07)',
            border:`1px solid ${pushToast==='active'?'rgba(245,158,11,0.25)':'rgba(16,185,129,0.25)'}`,
            color:pushToast==='active'?'var(--warning)':'var(--success)',fontSize:12,animation:'fadeIn 200ms ease'}}>
            {pushToast==='active'
              ? 'Background alerts active — you\'ll be notified even when the app is closed'
              : 'Alerts on (open app only) — connect sync to enable background alerts'}
          </div>
        )}
        {view === 'month' ? monthGrid : timeGrid}
        {view !== 'month' && !isMobile && <div className="cal-hint">Click an empty time to add a meeting · click a meeting to edit · drag to move it</div>}
      </div>

      {view === 'month' && !isMobile && (
        <div className="resize-handle"
          onMouseDown={e=>{
            const startX=e.clientX, startW=panelWidth;
            const onMove=mv=>setPanelWidth(Math.max(240,Math.min(520,startW-(mv.clientX-startX))));
            const onUp=()=>{document.removeEventListener('mousemove',onMove);document.removeEventListener('mouseup',onUp);document.body.style.cursor='';document.body.style.userSelect='';};
            document.body.style.cursor='col-resize';document.body.style.userSelect='none';
            document.addEventListener('mousemove',onMove);document.addEventListener('mouseup',onUp);e.preventDefault();
          }}
        />
      )}

      {/* ── day panel (Month view): the day's timeline ── */}
      {view === 'month' && (
      <div className={cafeUI?'cafe-panel':undefined} style={{width:isMobile?'100%':panelWidth,borderLeft:isMobile?'none':'1px solid var(--border)',borderTop:isMobile?'1px solid var(--border)':'none',display:'flex',flexDirection:'column',overflow:isMobile?'visible':'hidden',flexShrink:0,minHeight:isMobile?160:undefined}}>
        <div style={{padding:'20px 16px 12px',borderBottom:'1px solid var(--border)',flexShrink:0}}>
          <div style={{fontFamily:'Fraunces,serif',fontSize:16,fontWeight:600,marginBottom:2}}>
            {selDate===today ? 'Today' : parseKey(selDate).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'})}
          </div>
          <button className="btn-primary" onClick={openModal} style={{fontSize:12,padding:'5px 12px',marginTop:10,width:'100%'}}>+ Add meeting</button>
        </div>
        <div style={{flex:1,overflow:isMobile?'visible':'auto',padding:isMobile?'12px 12px 24px':'12px'}} className={isMobile?undefined:'scrollbar'}>
          {(()=>{
            const sd=studyOn(selDate); if(!sd) return null;
            const rows=[
              ...sd.planned.map(x=>({key:'p'+x.lesson.id,label:x.lesson.title,meta:`${x.lesson.planDate<today?'Missed · ':''}${x.lesson.planTime?x.lesson.planTime+' · ':''}${x.course.title}`,tone:'plan',go:()=>goRevise(update,state,x.course.id,x.lesson.id,false),tick:()=>patchLesson(update,x.course.id,x.lesson.id,{done:true,doneAt:Date.now(),revisions:0,lastRevised:null})})),
              ...[...sd.cards.values()].map(x=>({key:'c'+x.course.id,label:`Revise ${x.course.title}`,meta:`${x.n} card${x.n!==1?'s':''}`,tone:'rev',go:()=>goRevise(update,state,x.course.id)})),
              ...sd.lessons.map(x=>({key:'l'+x.lesson.id,label:`Revise: ${x.lesson.title}`,meta:x.course.title,tone:'rev',go:()=>goRevise(update,state,x.course.id,null,false),tick:selDate===today?()=>markLessonRevised(update,x.course.id,x.lesson.id):null})),
              ...sd.assigns.map(x=>({key:'a'+x.a.id,label:x.a.title,meta:`${x.course.title} · ${x.a.due<today?'overdue':'due'}`,tone:'due',go:()=>goRevise(update,state,x.course.id,null,false)})),
              ...sd.ends.map(c=>({key:'e'+c.id,label:`${c.title} ends`,meta:'Course target date',tone:'due',go:()=>goRevise(update,state,c.id,null,false)})),
            ];
            if(!rows.length) return null;
            return (
              <div style={{marginBottom:14}}>
                <div style={{fontSize:10.5,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',color:'var(--text-secondary)',margin:'0 4px 6px'}}>Study</div>
                {rows.map(r=>(
                  <div key={r.key} className="cal-study-row" onClick={r.go} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')r.go();}}>
                    <span style={{width:8,height:8,borderRadius:99,flexShrink:0,background:r.tone==='plan'?'var(--accent)':r.tone==='rev'?'var(--warning)':'var(--danger)'}}/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:12.5,fontWeight:600,color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.label}</div>
                      <div style={{fontSize:11,color:'var(--text-secondary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.meta}</div>
                    </div>
                    {r.tick && <button type="button" className="fc-mini" onClick={e=>{e.stopPropagation();r.tick();}}>Done</button>}
                  </div>
                ))}
              </div>
            );
          })()}
          {/* ── unified day timeline ── */}
          {(()=>{
            const tItems=[];
            if(state.salah?.enabled&&state.salah?.lat!==null&&selSalahTimes){
              const pt=selSalahTimes;
              PRAYER_NAMES.filter(p=>state.salah.prayers?.[p]!==false).forEach(p=>{
                const t=pt[p];if(!t||t==='--:--')return;
                const [h,m]=t.split(':').map(Number);
                tItems.push({type:'prayer',key:`p-${p}`,mins:h*60+m,time:t,label:PRAYER_LABELS[p]});
              });
            }
            selDayMeetings.forEach(m=>{
              const [h,mi]=(m.time||'00:00').split(':').map(Number);
              tItems.push({type:'meeting',key:m.id,mins:h*60+mi,meeting:m});
            });
            tItems.sort((a,b)=>a.mins-b.mins);
            let nowMins=null;
            if(isToday){
              const d=new Date(nowTick);
              nowMins=d.getHours()*60+d.getMinutes();
              tItems.push({type:'now',key:'now',mins:nowMins});
              tItems.sort((a,b)=>a.mins-b.mins);
            }
            if(!tItems.length)return <div style={{color:'var(--text-muted)',fontSize:12,padding:'8px 4px'}}>Nothing scheduled.</div>;
            return (
              <div style={{position:'relative',paddingLeft:4}}>
                <div style={{position:'absolute',left:15,top:14,bottom:14,width:1,background:'var(--border)',zIndex:0}}/>
                {tItems.map((item,idx)=>{
                  if(item.type==='now'){
                    const upcoming=tItems.slice(idx+1).find(x=>x.type!=='now');
                    let countdown=null;
                    if(upcoming){
                      const diff=upcoming.mins-item.mins;
                      const h=Math.floor(diff/60), mn=diff%60;
                      const label=upcoming.type==='prayer'?upcoming.label:upcoming.meeting.title;
                      countdown=`${h>0?h+'h ':''}${mn}m until ${label}`;
                    }
                    const nowLabel=new Date(nowTick).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
                    return(
                      <div key="now" style={{display:'flex',alignItems:'center',gap:10,marginBottom:12,position:'relative'}}>
                        <div style={{width:22,height:22,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,zIndex:1,position:'relative'}}>
                          <span style={{position:'absolute',width:14,height:14,borderRadius:'50%',background:'var(--danger)',animation:'ping 1.8s cubic-bezier(0,0,.2,1) infinite'}}/>
                          <span style={{width:9,height:9,borderRadius:'50%',background:'var(--danger)',position:'relative',boxShadow:'0 0 0 3px var(--modal-bg)'}}/>
                        </div>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap'}}>
                            <span style={{fontSize:11,fontWeight:700,color:'var(--danger)',fontFamily:'"JetBrains Mono",monospace'}}>{nowLabel}</span>
                            <span style={{fontSize:11.5,color:'var(--danger)',fontWeight:700,textTransform:'uppercase',letterSpacing:'.04em'}}>Now</span>
                          </div>
                          <div style={{fontSize:11,color:countdown?'var(--text-secondary)':'var(--text-muted)',marginTop:1}}>
                            {countdown||'Nothing else scheduled today'}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  if(item.type==='prayer')return(
                    <div key={item.key} style={{display:'flex',alignItems:'center',gap:10,marginBottom:9,position:'relative'}}>
                      <div style={{width:22,height:22,borderRadius:'50%',background:'rgba(245,158,11,0.14)',border:'1.5px solid rgba(245,158,11,0.42)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,zIndex:1}}>
                        <svg style={{width:9,height:9}} viewBox="0 0 24 24" fill="none" stroke="var(--warning)" strokeWidth="2.5" strokeLinecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/></svg>
                      </div>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <span style={{fontSize:11,fontWeight:700,color:'var(--warning)',fontFamily:'"JetBrains Mono",monospace',minWidth:37}}>{item.time}</span>
                        <span style={{fontSize:12,color:'#c9b97a',fontWeight:600}}>{item.label}</span>
                      </div>
                    </div>
                  );
                  const m=item.meeting,recLabel=recurLabel(m),isDelConf=confirmDel===m.id;
                  return(
                    <div key={item.key} className="cal-meeting" draggable={!isMobile} title={isMobile?undefined:'Drag onto another day to move it'}
                      onDragStart={e=>{e.dataTransfer.setData('text/x-meeting',`${m.id}|${selDate}|0`);e.dataTransfer.effectAllowed='move';}}
                      style={{display:'flex',alignItems:'flex-start',gap:10,marginBottom:12,position:'relative'}}>
                      <div style={{width:22,height:22,borderRadius:'50%',background:recLabel?'rgba(16,185,129,0.12)':'rgba(129,140,248,0.12)',border:`1.5px solid ${recLabel?'rgba(16,185,129,0.4)':'rgba(129,140,248,0.4)'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,marginTop:1,zIndex:1}}>
                        <div style={{width:6,height:6,borderRadius:'50%',background:recLabel?'var(--success)':'var(--accent)'}}/>
                      </div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
                          <div style={{minWidth:0,flex:1}}>
                            <div style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap'}}>
                              <span style={{fontSize:11,fontWeight:700,color:'var(--text-secondary)',fontFamily:'"JetBrains Mono",monospace'}}>{m.time}</span>
                              <span style={{fontSize:13,fontWeight:600,color:'var(--text-primary)',wordBreak:'break-word'}}>{m.title}</span>
                            </div>
                            <div style={{fontSize:11,color:'var(--text-secondary)',marginTop:1}}>{m.duration} min{m.attendees?` · ${m.attendees}`:''}</div>
                            {recLabel&&<div style={{display:'flex',alignItems:'center',gap:4,marginTop:3}}><span style={{fontSize:10,color:'var(--success)',fontWeight:700}}>↻</span><span style={{fontSize:11,color:'var(--success)'}}>{recLabel}{m.recurrenceEnd?` · until ${m.recurrenceEnd}`:''}</span></div>}
                            {m.exceptionDate&&<div style={{fontSize:10,color:'var(--warning)',marginTop:2}}>Edited occurrence</div>}
                          </div>
                          <div style={{display:'flex',gap:4,marginLeft:8,flexShrink:0,alignItems:'center'}}>
                            <button onClick={()=>openEditMeeting(m)} title="Edit meeting"
                              style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'2px',display:'flex',alignItems:'center',transition:'color 120ms'}}
                              onMouseEnter={e=>e.currentTarget.style.color='var(--accent)'}
                              onMouseLeave={e=>e.currentTarget.style.color='var(--text-muted)'}>
                              <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </button>
                            <button onClick={()=>handleDeleteClick(m)} title="Delete meeting"
                              style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'2px',display:'flex',alignItems:'center',transition:'color 120ms'}}
                              onMouseEnter={e=>e.currentTarget.style.color='var(--danger)'}
                              onMouseLeave={e=>e.currentTarget.style.color='var(--text-muted)'}>
                              <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                            </button>
                          </div>
                        </div>
                        {isDelConf&&(
                          <div style={{marginTop:8,padding:'8px 10px',background:'#0f0f13',borderRadius:7,border:'1px solid var(--border-strong)'}}>
                            <div style={{fontSize:11,color:'var(--text-secondary)',marginBottom:6}}>Delete recurring meeting:</div>
                            <div style={{display:'flex',gap:5}}>
                              <button onClick={()=>doDeleteOne(m)} style={{flex:1,background:'rgba(245,158,11,.1)',border:'1px solid rgba(245,158,11,.3)',borderRadius:6,color:'var(--warning)',fontSize:11,padding:'5px 4px',cursor:'pointer',fontFamily:'Manrope,sans-serif',fontWeight:600}}>This occurrence</button>
                              <button onClick={()=>doDeleteAll(m)} style={{flex:1,background:'rgba(244,63,94,.1)',border:'1px solid rgba(244,63,94,.3)',borderRadius:6,color:'var(--danger)',fontSize:11,padding:'5px 4px',cursor:'pointer',fontFamily:'Manrope,sans-serif',fontWeight:600}}>All occurrences</button>
                              <button onClick={()=>setConfirmDel(null)} style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-secondary)',fontSize:11,padding:'5px 8px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Cancel</button>
                            </div>
                          </div>
                        )}
                        <button onClick={()=>openMeetingNote(m)}
                          style={{marginTop:6,background:'none',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--accent)',fontSize:11.5,padding:'4px 10px',cursor:'pointer',width:'100%'}}>
                          {m.noteId?'Open meeting note':'Create meeting note'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
      )}

      {showPeople && <PeopleModal state={state} update={update} onClose={() => setShowPeople(false)}/>}

      {/* ── add meeting modal ── */}
      {showModal&&(
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget)setShowModal(false)}}>
          <div className="modal fadeUp" style={{maxHeight:'90vh',overflowY:'auto'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'var(--modal-bg)',zIndex:1}}>
              <span style={{fontFamily:'Fraunces,serif',fontSize:17,fontWeight:600}}>New meeting</span>
              <button onClick={()=>setShowModal(false)} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',fontSize:20}}>×</button>
            </div>
            <form onSubmit={addMeeting} style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:16}}>

              {/* title */}
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Title</label>
                <input className="input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Meeting title" autoFocus required/>
              </div>

              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Day</label>
                <DateField value={form.date||selDate} onChange={k=>k&&setForm({...form,date:k,recurrenceDays:form.recurrence==='weekly'?form.recurrenceDays:[parseKey(k).getDay()]})} allowClear={false} ariaLabel="Meeting day"/>
              </div>

              {/* time + duration */}
              <div style={{display:'flex',gap:12}}>
                <div style={{flex:1}}>
                  <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Time</label>
                  <input type="time" className="input" value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/>
                </div>
                <div style={{flex:1}}>
                  <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Duration (min)</label>
                  <input type="number" className="input" value={form.duration} min={5} max={480} onChange={e=>setForm({...form,duration:+e.target.value})}/>
                </div>
              </div>

              {/* attendees */}
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Attendees</label>
                <AttendeesInput value={form.attendees} onChange={v=>setForm(f=>({...f,attendees:v}))} state={state} onLearn={holdPerson}/>
              </div>

              {/* recurrence type */}
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Recurrence</label>
                <div style={{display:'flex',gap:6}}>
                  {['none','daily','weekly','monthly'].map(r=>(
                    <button type="button" key={r} onClick={()=>{
                      const days = r==='weekly' ? [parseKey(form.date||selDate).getDay()] : [];
                      setForm({...form, recurrence:r, recurrenceDays:days});
                    }} style={tog(form.recurrence===r)}>
                      {r==='none'?'None':r[0].toUpperCase()+r.slice(1)}
                    </button>
                  ))}
                </div>

                {/* weekly day picker */}
                {form.recurrence==='weekly' && (
                  <div style={{marginTop:10}}>
                    <div style={{fontSize:11,color:'var(--text-secondary)',marginBottom:6}}>Repeats on</div>
                    <div style={{display:'flex',gap:5}}>
                      {WEEK_ORDER.map(i=>{const day=DAY_SHORT[i];
                        const on = (form.recurrenceDays||[]).includes(i);
                        return (
                          <button type="button" key={i} onClick={()=>{
                            const days = on
                              ? form.recurrenceDays.filter(d=>d!==i)
                              : [...(form.recurrenceDays||[]),i];
                            setForm({...form,recurrenceDays:days});
                          }} style={{...tog(on),flex:1,padding:'5px 0',fontSize:11}}>
                            {day[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* end date */}
                {form.recurrence!=='none' && (
                  <div style={{marginTop:12}}>
                    <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>
                      End date <span style={{color:'var(--text-muted)'}}>(optional)</span>
                    </label>
                    <DateField value={form.recurrenceEnd||''} onChange={k=>setForm({...form,recurrenceEnd:k})} min={form.date||selDate} placeholder="No end date" ariaLabel="End date"/>
                  </div>
                )}
              </div>

              <div style={{display:'flex',gap:8,justifyContent:'flex-end',paddingTop:4}}>
                <button type="button" className="btn-ghost" onClick={()=>setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Add meeting</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── edit meeting modal ── */}
      {editModal&&(
        <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget){setEditModal(null);setConfirmDel(null);}}}>
          <div className="modal fadeUp" style={{maxHeight:'90vh',overflowY:'auto'}}>
            <div style={{padding:'20px 24px',borderBottom:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'var(--modal-bg)',zIndex:1}}>
              <span style={{fontFamily:'Fraunces,serif',fontSize:17,fontWeight:600}}>Edit meeting</span>
              <button onClick={()=>setEditModal(null)} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',fontSize:20}}>×</button>
            </div>

            {/* scope selector for recurring meetings */}
            {editModal.recurrence && editModal.recurrence!=='none' && !editModal.exceptionDate && (
              <div style={{padding:'12px 24px',borderBottom:'1px solid var(--border)',background:'#0f0f13'}}>
                <div style={{fontSize:11,color:'var(--text-secondary)',marginBottom:8}}>Recurring meeting — save changes for:</div>
                <div style={{display:'flex',gap:6}}>
                  {[['all','All occurrences'],['one','This occurrence only']].map(([v,l])=>(
                    <button type="button" key={v} onClick={()=>setEditScope(v)} style={tog(editScope===v)}>{l}</button>
                  ))}
                </div>
                {editScope==='one'&&<div style={{fontSize:10,color:'var(--text-secondary)',marginTop:6}}>Creates a separate entry for {editDay||selDate} only.</div>}
              </div>
            )}

            <form onSubmit={submitEditMeeting} style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:16}}>
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Title</label>
                <input className="input" value={editForm.title} onChange={e=>setEditForm({...editForm,title:e.target.value})} autoFocus required/>
              </div>
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Day</label>
                <DateField value={editForm.day||''} onChange={k=>k&&setEditForm({...editForm,day:k})} allowClear={false}/>
                {(() => {
                  const isRec = editModal.recurrence && editModal.recurrence!=='none' && !editModal.exceptionDate;
                  const from = editModal.exceptionDate || (isRec ? (editDay||selDate) : editModal.date);
                  if (!editForm.day || editForm.day === from) return null;
                  const n = Math.round((parseKey(editForm.day) - parseKey(from)) / 86400000);
                  const when = parseKey(editForm.day).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'});
                  return <div style={{fontSize:11.5,color:'var(--accent)',marginTop:6}}>
                    {isRec && editScope==='all'
                      ? `Moves every occurrence ${Math.abs(n)} day${Math.abs(n)!==1?'s':''} ${n>0?'later':'earlier'}.`
                      : `Moves to ${when}.`}
                  </div>;
                })()}
              </div>
              <div style={{display:'flex',gap:12}}>
                <div style={{flex:1}}>
                  <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Time</label>
                  <input type="time" className="input" value={editForm.time} onChange={e=>setEditForm({...editForm,time:e.target.value})}/>
                </div>
                <div style={{flex:1}}>
                  <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Duration (min)</label>
                  <input type="number" className="input" value={editForm.duration} min={5} max={480} onChange={e=>setEditForm({...editForm,duration:+e.target.value})}/>
                </div>
              </div>
              <div>
                <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>Attendees</label>
                <AttendeesInput value={editForm.attendees} onChange={v=>setEditForm(f=>({...f,attendees:v}))} state={state} onLearn={holdPerson}/>
                {(() => { const ppl = peopleIndex(state), mails = splitAttendees(editForm.attendees).map(c => ppl.find(p => personLabel(p).toLowerCase() === c.toLowerCase())?.email).filter(Boolean);
                  return mails.length > 0 && <button type="button" className="cafe-shelf-link att-copy" onClick={() => { const list = mails.join('; ');
                    Promise.resolve().then(() => navigator.clipboard.writeText(list))
                      .then(() => folioNotice(`Copied ${mails.length} email${mails.length !== 1 ? 's' : ''}.`))
                      .catch(() => folioNotice(`Couldn't copy — ${list}`)); }}>Copy {mails.length} email{mails.length !== 1 ? 's' : ''}</button>; })()}
              </div>
              {editScope==='all' && (
                <div>
                  <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Recurrence</label>
                  <div style={{display:'flex',gap:6}}>
                    {['none','daily','weekly','monthly'].map(r=>(
                      <button type="button" key={r} onClick={()=>{
                        const days=r==='weekly'?(editForm.recurrenceDays.length?editForm.recurrenceDays:[parseKey(selDate).getDay()]):[];
                        setEditForm({...editForm,recurrence:r,recurrenceDays:days});
                      }} style={tog(editForm.recurrence===r)}>
                        {r==='none'?'None':r[0].toUpperCase()+r.slice(1)}
                      </button>
                    ))}
                  </div>
                  {editForm.recurrence==='weekly'&&(
                    <div style={{marginTop:10}}>
                      <div style={{fontSize:11,color:'var(--text-secondary)',marginBottom:6}}>Repeats on</div>
                      <div style={{display:'flex',gap:5}}>
                        {WEEK_ORDER.map(i=>{const day=DAY_SHORT[i];
                          const on=(editForm.recurrenceDays||[]).includes(i);
                          return <button type="button" key={i} onClick={()=>{const ds=on?editForm.recurrenceDays.filter(d=>d!==i):[...(editForm.recurrenceDays||[]),i];setEditForm({...editForm,recurrenceDays:ds});}} style={{...tog(on),flex:1,padding:'5px 0',fontSize:11}}>{day[0]}</button>;
                        })}
                      </div>
                    </div>
                  )}
                  {editForm.recurrence!=='none'&&(
                    <div style={{marginTop:12}}>
                      <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:5}}>End date <span style={{color:'var(--text-muted)'}}>(optional)</span></label>
                      <DateField value={editForm.recurrenceEnd||''} onChange={k=>setEditForm({...editForm,recurrenceEnd:k})} placeholder="No end date" ariaLabel="End date"/>
                    </div>
                  )}
                </div>
              )}
              <div className="cal-edit-extra">
                <button type="button" className="cafe-icon-btn" onClick={()=>{ const m=editModal; setEditModal(null); openMeetingNote(m, editDay||selDate); }}>
                  {editModal.noteId ? 'Open meeting note' : 'Create meeting note'}
                </button>
                {confirmDel===editModal.id ? (
                  <span className="cal-del-confirm">
                    <span>Delete</span>
                    <button type="button" onClick={()=>{ doDeleteOne(editModal, editDay||selDate); setEditModal(null); }}>This occurrence</button>
                    <button type="button" className="all" onClick={()=>{ doDeleteAll(editModal); setEditModal(null); }}>All occurrences</button>
                    <button type="button" className="cancel" onClick={()=>setConfirmDel(null)}>Cancel</button>
                  </span>
                ) : (
                  <button type="button" className="cafe-icon-btn cal-del-btn" onClick={()=>{
                    const m=editModal, rec=(m.recurrence&&m.recurrence!=='none')||m.exceptionDate;
                    if (rec) { setConfirmDel(m.id); return; }
                    if (confirm(`Delete "${m.title}"?`)) { update('meetings', state.meetings.filter(x=>x.id!==m.id)); tombstoneMeetings([m.id]); setEditModal(null); }
                  }}>Delete</button>
                )}
              </div>
              <div style={{display:'flex',gap:8,justifyContent:'flex-end',paddingTop:4}}>
                <button type="button" className="btn-ghost" onClick={()=>setEditModal(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── TodayView ── */
function TodayView({ state, update, isMobile, pom, setPom }) {
  const today = todayKey();
  const todayMeetings = state.meetings.filter(m=>occursOnDay(m,new Date())).sort((a,b)=>a.time.localeCompare(b.time));
  const todayTasks   = state.tasks.filter(t=>!t.done&&t.due===today);
  const overdueTasks = state.tasks.filter(t=>!t.done&&t.due&&t.due<today).sort((a,b)=>a.due.localeCompare(b.due));
  const recent = [...state.notes].sort((a,b)=>b.updated-a.updated).slice(0,4);
  const pinned = [...state.notes].filter(n=>n.pinned).sort((a,b)=>b.updated-a.updated);
  const focusedSecs = (state.studyLog || {})[today]?.secs || 0;
  const revNow = revisionDue(state);
  const revisionToday = revNow.courses.length + revNow.lessons.length + plannedLessons(state, today).length > 0;

  const toggleTask = id => {
    const cur = state.tasks.find(t=>t.id===id);
    if (taskLocked(cur)) { folioNotice(lockedNotice(cur)); return; }
    update('tasks',state.tasks.map(t=>t.id===id?{...t,done:!t.done,completedAt:t.done?null:Date.now(),updated:Date.now()}:t));
    if (cur && !cur.done) announceTaskDone(cur.id);
  };
  const { times: todaySalahTimes, status: todaySalahStatus, retry: retrySalah } = useSalahTimes(todayKey(), state.salah);
  const go = (view, extra) => update('ui', { ...state.ui, view, ...extra });
  const openNote = id => go('notes', { noteId:id });
  const pad = isMobile ? '20px 16px' : '32px 36px';
  const nowHM = `${String(new Date().getHours()).padStart(2,'0')}:${String(new Date().getMinutes()).padStart(2,'0')}`;

  /* Today's menu: meetings in time order, then anything overdue, then tasks due today. */
  const menu = [
    ...todayMeetings.map(m => ({ kind:'meeting', key:`m-${m.id}`, m })),
    ...overdueTasks.map(t => ({ kind:'task', key:`t-${t.id}`, t, over:true })),
    ...todayTasks.map(t => ({ kind:'task', key:`t-${t.id}`, t })),
  ];

  const stats = [
    { n:todayTasks.length,    label:'Due today' },
    { n:todayMeetings.length, label:todayMeetings.length === 1 ? 'Meeting' : 'Meetings' },
    { n:focusedSecs ? fmtStudy(focusedSecs) : '0m', label:'Focused today' },
  ];

  const prayer = (() => {
    if (!state.salah?.enabled || state.salah?.lat === null) return null;
    const pt = todaySalahTimes;
    const shown = PRAYER_NAMES.filter(p=>state.salah.prayers?.[p]!==false);
    if (!shown.length) return null;
    const st = todaySalahStatus?.state;
    const next = pt ? shown.find(p => String(pt[p]).slice(0,5) > nowHM) : null;
    return (
      <div className="card" style={{ padding:'14px 18px', marginBottom:30 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8, marginBottom:10 }}>
          <div style={{ fontFamily:'Fraunces,serif', fontSize:16, fontWeight:600, color:'var(--text-primary)' }}>Prayer times</div>
          {(st==='stale'||st==='error') && (
            <button onClick={retrySalah} title={todaySalahStatus?.message||''}
              style={{background:'none',border:'none',padding:0,cursor:'pointer',fontSize:10.5,color:st==='error'?'var(--danger)':'var(--warning)'}}>
              {st==='error' ? 'unavailable · retry' : 'offline · retry'}
            </button>
          )}
        </div>
        {/* Nothing cached and nothing fetched yet — say so rather than silently rendering no times. */}
        {!pt && st !== 'error' && <div style={{fontSize:12,color:'var(--text-muted)'}}>Loading timetable…</div>}
        {!pt && st === 'error' && <div style={{fontSize:12,color:'var(--text-muted)'}}>No timetable available offline yet.</div>}
        {pt && (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(92px,1fr))', gap:8 }}>
            {shown.map(p => (
              <div key={p} className={`cafe-prayer${p === next ? ' next' : ''}`}>
                <span style={{ fontSize:11, fontWeight:600, letterSpacing:'.04em' }}>{PRAYER_LABELS[p]}</span>
                <span style={{ fontSize:15, fontWeight:600, fontFamily:'"JetBrains Mono",monospace' }}>{pt[p]}</span>
                {p === next && <span style={{ fontSize:9.5, fontWeight:700, letterSpacing:'.1em', textTransform:'uppercase' }}>Next</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  })();

  return (
    <div className="scrollbar cafe-scroll" style={{ flex:1, overflowY:'auto', overflowX:'hidden', padding:pad }}>
      <div style={{ maxWidth:1120, margin:'0 auto' }}>
        <CafeHero isMobile={isMobile}
          eyebrow={<GreetingEyebrow state={state} update={update} isMobile={isMobile}/>}
          title="Today"
          subtitle="Your day at a glance — one cup at a time."
          actions={<AmbienceButton/>}/>

        <div className="cafe-top">
          <div className="cafe-stats">
            {stats.map(s => (
              <div key={s.label} className="card cafe-stat">
                <span style={{ fontFamily:'Fraunces,serif', fontSize:22, fontWeight:600, color:'var(--text-primary)', lineHeight:1.1 }}>{s.n}</span>
                <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)' }}>{s.label}</span>
              </div>
            ))}
          </div>

          <div className="cafe-board">
            <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:8, marginBottom:6 }}>
              <div style={{ fontFamily:'Fraunces,serif', fontSize:18, fontWeight:600 }}>Up next</div>
              <div style={{ fontSize:10, letterSpacing:'.14em', textTransform:'uppercase', opacity:.6 }}>Today's menu</div>
            </div>
            {menu.length === 0 && !revisionToday && <div style={{ fontSize:13, opacity:.75, padding:'8px 0 4px' }}>All clear — enjoy your coffee ☕</div>}
            {menu.map(item => item.kind === 'meeting' ? (
              <div key={item.key} className="cafe-board-row" onClick={() => go('calendar', { calDate:today })} title="Open calendar">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink:0, opacity:.8, alignSelf:'center' }} aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                  {item.m.title}{item.m.attendees ? <span style={{ opacity:.6 }}> · {item.m.attendees}</span> : null}
                </span>
                <span className="cafe-board-leader"/>
                <span style={{ flexShrink:0, fontSize:12, fontFamily:'"JetBrains Mono",monospace', color:item.m.time < nowHM ? 'rgba(243,239,230,.5)' : '#f3cf7a' }}>{item.m.time}</span>
              </div>
            ) : (
              <div key={item.key} className="cafe-board-row" onClick={() => go('tasks')} title="Open tasks">
                <button type="button" className="cafe-chalk-tick" aria-label={`Mark "${item.t.title}" done`}
                  aria-disabled={taskLocked(item.t) || undefined}
                  title={taskLocked(item.t) ? `${openSubCount(item.t)} subtask${openSubCount(item.t)!==1?'s':''} to finish first` : undefined}
                  style={taskLocked(item.t) ? { opacity:.35, cursor:'not-allowed' } : undefined}
                  onClick={e => { e.stopPropagation(); toggleTask(item.t.id); }}/>
                <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.t.title}</span>
                <span className="cafe-board-leader"/>
                <span style={{ width:6, height:6, borderRadius:99, background:PRIO[item.t.priority || 'none'], flexShrink:0, alignSelf:'center' }}/>
                <span style={{ flexShrink:0, fontSize:12, color:item.over ? '#f4a28c' : 'rgba(243,239,230,.8)' }}>{item.over ? 'Overdue' : 'Today'}</span>
              </div>
            ))}
            <RevisionBoardRows state={state} update={update} max={4}
              onStudyCourse={id => goRevise(update, state, id)}
              onOpenCourse={(id, lid) => goRevise(update, state, id, lid || null, false)}/>
            <div style={{ display:'flex', gap:16, marginTop:10, fontSize:12 }}>
              <button type="button" className="cafe-chalk-link" onClick={() => go('tasks')}>All tasks →</button>
              <button type="button" className="cafe-chalk-link" onClick={() => go('calendar', { calDate:today })}>Calendar →</button>
            </div>
          </div>

          <StudyTimerCard state={state} update={update} pom={pom} setPom={setPom} focus/>
        </div>

        {prayer}

        <ShelfLabel action={<button type="button" className="cafe-shelf-link" onClick={() => go('notes')}>All notes →</button>}>Recent notes</ShelfLabel>
        {recent.length === 0 ? (
          <div className="card" style={{ padding:'22px 20px', marginBottom:30, fontSize:13, color:'var(--text-secondary)' }}>No notes yet — start one from Notes.</div>
        ) : (
          <div className="cafe-libgrid" style={{ marginBottom:30 }}>
            {recent.map(n => <LibNoteCard key={n.id} note={n} onOpen={() => openNote(n.id)}/>)}
          </div>
        )}

        {pinned.length > 0 && (
          <>
            <ShelfLabel>Pinned</ShelfLabel>
            <div className="cafe-libgrid" style={{ marginBottom:30 }}>
              {pinned.map(n => <LibNoteCard key={n.id} note={n} stamp="Pinned" onOpen={() => openNote(n.id)}/>)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ── TagsView ── */
const TAG_SOURCES = [
  { id:'all',     label:'All',     key:null,      noun:'use'   },
  { id:'notes',   label:'Notes',   key:'notes',   noun:'note'  },
  { id:'tasks',   label:'Tasks',   key:'tasks',   noun:'task'  },
  { id:'journal', label:'Journal', key:'journal', noun:'entry' },
];
const plural = (n, noun) => n === 1 ? noun : noun === 'entry' ? 'entries' : noun + 's';

/* ── FoldersView — full-page folder management ── */
/* ── Move a folder ──
   Pick where it goes: the top level, or any folder that isn't itself or one
   of its own subfolders (that would make a loop). Or make a new folder where
   it is now and move it in — the usual "group into a new folder". */
function MoveFolderModal({ folder, folders, onMove, onCreateAndMove, onClose }) {
  const [q, setQ] = useState('');
  const [newName, setNewName] = useState('');
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const blocked = new Set(getFolderDescIds(folder.id, folders));
  const pathOf = f => { const p = []; let cur = f; while (cur) { p.unshift(cur.name); cur = cur.parentId ? folders.find(x => x.id === cur.parentId) : null; } return p.join(' / '); };
  const options = flattenFolderTree(buildFolderTree(folders))
    .filter(o => !blocked.has(o.id))
    .filter(o => !q.trim() || pathOf(folders.find(f => f.id === o.id)).toLowerCase().includes(q.trim().toLowerCase()));
  const here = folder.parentId || null;
  const row = (id, label, depth, color, icon) => (
    <button key={id || 'top'} type="button" className={`move-dest${here === id ? ' here' : ''}`} disabled={here === id}
      style={{ paddingLeft:12 + (q.trim() ? 0 : depth * 18) }} onClick={() => onMove(id)}>
      {id ? <FolderIconSvg color={color || 'slate'} iconId={icon} size={20}/> : <span className="move-top-ico" aria-hidden="true">⌂</span>}
      <span className="move-dest-name">{label}</span>
      {here === id && <span className="move-dest-here">Here now</span>}
    </button>
  );
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp" role="dialog" aria-label={`Move ${folder.name}`} style={{ width:460 }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600 }}>Move “{folder.name}”</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>Its notes and subfolders move with it.</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:22, lineHeight:1 }}>×</button>
        </div>
        <div style={{ padding:'14px 20px 18px', display:'flex', flexDirection:'column', gap:10 }}>
          <form className="move-new" onSubmit={e => { e.preventDefault(); const n = newName.trim(); if (n) onCreateAndMove(n); }}>
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New folder name" aria-label="New folder name"/>
            <button type="submit" className="btn-primary" disabled={!newName.trim()} style={{ opacity:newName.trim() ? 1 : .5, padding:'7px 14px', fontSize:12.5 }}>New folder &amp; move in</button>
          </form>
          <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:-4 }}>The new folder is made where “{folder.name}” is now.</div>
          {folders.length > 8 && (
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a folder…" aria-label="Find a folder" className="lesson-search" style={{ marginBottom:0 }}/>
          )}
          <div className="move-list" role="list">
            {!q.trim() && row(null, 'Top level', 0)}
            {options.map(o => row(o.id, q.trim() ? pathOf(folders.find(f => f.id === o.id)) : o.name, o.depth, o.color, o.icon))}
            {options.length === 0 && q.trim() && <div style={{ fontSize:12.5, color:'var(--text-muted)', padding:'8px 4px' }}>No folders match.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function FoldersView({ state, update, isMobile }) {
  const cafeUI = useContext(CafeCtx);
  const folders = state.folders || [];
  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [addingRootFolder, setAddingRootFolder] = useState(false);
  const [addingSubId, setAddingSubId] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [pickerOpenId, setPickerOpenId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [notesOpenIds, setNotesOpenIds] = useState(() => new Set());
  const [collapsedGroupKeys, setCollapsedGroupKeys] = useState(() => new Set());
  const [movingId, setMovingId] = useState(null);
  const dragFolder = useRef(null);            /* id being dragged (desktop) */
  const [dragging, setDragging] = useState(false);

  const folderTree = useMemo(() => buildFolderTree(folders), [folders]);

  /* Move a folder under another (or to the top level with null). Refuses loops,
     and opens the destination's chain so the folder stays in view. */
  const moveFolder = (fid, parentId) => {
    if (!fid || fid === parentId) return;
    if (parentId && getFolderDescIds(fid, folders).includes(parentId)) return;
    const cur = folders.find(f => f.id === fid);
    if (!cur || (cur.parentId || null) === (parentId || null)) return;
    update('folders', folders.map(f => f.id === fid ? { ...f, parentId:parentId || null } : f));
    if (parentId) {
      const open = new Set(expandedFolders);
      let p = folders.find(f => f.id === parentId);
      while (p) { open.add(p.id); p = p.parentId ? folders.find(f => f.id === p.parentId) : null; }
      setExpandedFolders(open);
    }
    const dest = parentId ? folders.find(f => f.id === parentId)?.name : 'the top level';
    folioNotice(`Moved “${cur.name}” to ${parentId ? `“${dest}”` : dest}.`);
  };
  const createAndMove = (fid, name) => {
    const cur = folders.find(f => f.id === fid);
    if (!cur) return;
    const nf = { id:uid(), name, parentId:cur.parentId || null };
    update('folders', [...folders.map(f => f.id === fid ? { ...f, parentId:nf.id } : f), nf]);
    setExpandedFolders(prev => new Set([...prev, nf.id]));
    folioNotice(`Made “${name}” and moved “${cur.name}” into it.`);
  };

  const noteCounts = useMemo(() => {
    const c = {};
    state.notes.forEach(n => { if (n.folderId) c[n.folderId] = (c[n.folderId]||0)+1; });
    return c;
  }, [state.notes]);

  const countWithDesc = fid =>
    getFolderDescIds(fid, folders).reduce((s, id) => s + (noteCounts[id]||0), 0);

  const toggleExpand = fid =>
    setExpandedFolders(prev => {
      const n = new Set(prev); n.has(fid) ? n.delete(fid) : n.add(fid); return n;
    });

  const toggleNotesOpen = fid =>
    setNotesOpenIds(prev => {
      const n = new Set(prev); n.has(fid) ? n.delete(fid) : n.add(fid); return n;
    });

  const updateFolderMeta = (fid, meta) =>
    update('folders', folders.map(f => f.id===fid ? {...f,...meta} : f));

  const createFolder = (e, parentId = null) => {
    e.preventDefault();
    const val = e.target.elements[0].value.trim();
    if (!val) return;
    const nf = {id:uid(), name:val, parentId};
    update('folders', [...folders, nf]);
    setNewFolderName(''); setAddingRootFolder(false); setAddingSubId(null);
    if (parentId) setExpandedFolders(prev => new Set([...prev, parentId]));
  };

  const saveRename = e => {
    e.preventDefault();
    const val = e.target.elements[0].value.trim();
    if (!val) return;
    update('folders', folders.map(f => f.id===renamingId ? {...f, name:val} : f));
    setRenamingId(null);
  };

  const deleteFolderFv = fid => {
    const allIds = getFolderDescIds(fid, folders);
    update('folders', folders.filter(f => !allIds.includes(f.id)));
    update('notes', state.notes.map(n => allIds.includes(n.folderId) ? {...n, folderId:null} : n));
    if (allIds.includes(state.ui.folderId)) update('ui', {...state.ui, folderId:null});
    setConfirmDeleteId(null);
  };

  const totalNotes = folders.reduce((s, f) => s + (noteCounts[f.id]||0), 0);
  const allExpandable = folders.filter(f => folders.some(c => c.parentId === f.id)).map(f => f.id);
  const allExpanded = allExpandable.length > 0 && allExpandable.every(id => expandedFolders.has(id));

  const inputStyle = {
    flex:1, background:'var(--bg-surface)', border:'1px solid var(--accent-ring)',
    borderRadius:6, color:'var(--text-primary)', fontSize:13, padding:'6px 10px',
    outline:'none', fontFamily:'Manrope,sans-serif', minWidth:0,
  };
  const btnSm = (extra={}) => ({
    border:'1px solid var(--border)', background:'none', color:'var(--text-secondary)',
    fontSize:11, padding:'4px 9px', borderRadius:6, cursor:'pointer',
    fontFamily:'Manrope,sans-serif', flexShrink:0, ...extra,
  });

  const FolderCard = ({node, depth}) => {
    const isExpanded   = expandedFolders.has(node.id);
    const hasChildren  = node.children.length > 0;
    const isRenaming   = renamingId === node.id;
    const isAddingSub  = addingSubId === node.id;
    const isPickerOpen = pickerOpenId === node.id;
    const isConfirmDel = confirmDeleteId === node.id;
    const isNotesOpen  = notesOpenIds.has(node.id);
    const count        = countWithDesc(node.id);
    /* All notes in this folder AND every descendant subfolder, grouped by their
       immediate parent folder so the user can see which subfolder each note is in. */
    const allDescFolderIds = isNotesOpen ? getFolderDescIds(node.id, folders) : [];
    const allDescNotes = isNotesOpen
      ? [...state.notes].filter(n => allDescFolderIds.includes(n.folderId)).sort((a,b) => b.updated - a.updated)
      : [];
    /* Build groups: first group = notes directly here, then one group per subfolder that has notes */
    const noteGroups = isNotesOpen ? (() => {
      const groups = [];
      const direct = allDescNotes.filter(n => n.folderId === node.id);
      if (direct.length) groups.push({folder:null, notes:direct});
      const subFolderIds = allDescFolderIds.filter(id => id !== node.id);
      subFolderIds.forEach(fid => {
        const fNotes = allDescNotes.filter(n => n.folderId === fid);
        if (fNotes.length) {
          const f = folders.find(ff => ff.id === fid);
          groups.push({folder:f||null, notes:fNotes});
        }
      });
      return groups;
    })() : [];
    const fColor       = node.color || 'slate';
    const indent       = depth * 20;

    return (
      <div>
        {/* main row */}
        <div className="folder-row-card" data-folder={node.id}
          draggable={!isMobile && !isRenaming}
          onDragStart={e=>{ dragFolder.current=node.id; e.dataTransfer.setData('text/x-folder',node.id); e.dataTransfer.effectAllowed='move'; setTimeout(()=>setDragging(true),0); }}
          onDragEnd={()=>{ dragFolder.current=null; setDragging(false); }}
          onDragOver={e=>{ const id=dragFolder.current; if(!id||id===node.id||getFolderDescIds(id,folders).includes(node.id)) return; e.preventDefault(); e.currentTarget.classList.add('drop-into'); }}
          onDragLeave={e=>e.currentTarget.classList.remove('drop-into')}
          onDrop={e=>{ e.currentTarget.classList.remove('drop-into'); const id=dragFolder.current; if(!id) return; e.preventDefault(); moveFolder(id,node.id); setDragging(false); }}
          style={{display:'flex',alignItems:'center',gap:8,padding:'9px 12px',
          paddingLeft:12+indent,borderRadius:10,background:'var(--bg-surface-2)',color:'var(--text-primary)',
          border:'1px solid var(--border)',marginBottom:4,minHeight:50,flexWrap:'wrap',boxShadow:'var(--shadow-1)'}}>
          {/* chevron */}
          {hasChildren ? (
            <button onClick={()=>toggleExpand(node.id)} style={{background:'none',border:'none',cursor:'pointer',
              padding:3,color:'var(--text-muted)',display:'flex',flexShrink:0,
              transform:isExpanded?'rotate(90deg)':'none',transition:'transform 150ms'}}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:12,height:12}}><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          ) : <span style={{width:18,flexShrink:0}}/>}
          {/* folder icon */}
          <button onClick={()=>setPickerOpenId(isPickerOpen?null:node.id)} title="Customise"
            style={{background:'none',border:'none',padding:2,cursor:'pointer',display:'flex',flexShrink:0,borderRadius:6}}>
            <FolderIconSvg color={fColor} iconId={node.icon} size={30}/>
          </button>
          {/* name / rename form */}
          {isRenaming ? (
            <form onSubmit={saveRename} style={{flex:1,display:'flex',gap:6,alignItems:'center',minWidth:160}}>
              <input autoFocus defaultValue={node.name} style={inputStyle}/>
              <button type="submit" style={btnSm({background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',color:'var(--accent)',fontWeight:600})}>Save</button>
              <button type="button" onClick={()=>setRenamingId(null)} style={btnSm()}>Cancel</button>
            </form>
          ) : (
            <span style={{flex:1,fontWeight:500,fontSize:14,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {node.name}
            </span>
          )}
          {/* note count — click to toggle inline notes */}
          {count > 0 && (
            <button onClick={()=>toggleNotesOpen(node.id)}
              style={{fontSize:11,background:isNotesOpen?'var(--accent-soft)':'var(--fill)',
                color:isNotesOpen?'var(--accent)':'var(--text-muted)',
                border:isNotesOpen?'1px solid var(--accent-ring)':'1px solid transparent',
                borderRadius:99,padding:'2px 8px',flexShrink:0,cursor:'pointer',
                fontFamily:'Manrope,sans-serif'}}>
              {count} note{count!==1?'s':''}
            </button>
          )}
          {/* actions */}
          {!isRenaming && !isConfirmDel && (
            <div style={{display:'flex',gap:4,flexShrink:0}}>
              <button onClick={()=>update('ui',{...state.ui,view:'notes',folderId:node.id})} style={btnSm()}>View</button>
              <button onClick={()=>{setAddingSubId(node.id);setNewFolderName('');setAddingRootFolder(false);setPickerOpenId(null);setExpandedFolders(prev=>new Set([...prev,node.id]));}}
                style={btnSm({padding:'4px 7px'})} title="Add subfolder">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:10,height:10,display:'block'}}>
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </button>
              <button type="button" onClick={()=>{setMovingId(node.id);setPickerOpenId(null);}} style={btnSm()} aria-label={`Move ${node.name}`} title="Move to another folder">Move</button>
              <button onClick={()=>{setRenamingId(node.id);setPickerOpenId(null);}} style={btnSm({fontSize:14,padding:'1px 7px'})}>&#9998;</button>
              <button onClick={()=>setConfirmDeleteId(node.id)} style={btnSm({color:'var(--danger)',opacity:0.8})}>&#10005;</button>
            </div>
          )}
          {/* delete confirm */}
          {isConfirmDel && (
            <div style={{display:'flex',gap:6,alignItems:'center',flexShrink:0,flexWrap:'wrap'}}>
              <span style={{fontSize:11,color:'var(--text-secondary)'}}>
                {node.children.length > 0 ? 'Delete folder and subfolders?' : 'Delete this folder?'}
              </span>
              <button onClick={()=>deleteFolderFv(node.id)}
                style={{background:'var(--danger)',border:'none',color:'#fff',fontSize:11,fontWeight:600,padding:'3px 10px',borderRadius:6,cursor:'pointer'}}>
                Delete
              </button>
              <button onClick={()=>setConfirmDeleteId(null)} style={btnSm()}>Cancel</button>
            </div>
          )}
        </div>
        {/* style picker */}
        {isPickerOpen && (
          <div onClick={e=>e.stopPropagation()}
            style={{marginLeft:12+indent,marginBottom:6,background:'var(--bg-surface-2)',
              border:'1px solid var(--border-strong)',borderRadius:10,padding:'12px',
              overflow:'hidden',boxShadow:'var(--shadow-3)'}}>
            <div style={{fontSize:10,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:'var(--text-muted)',marginBottom:8}}>Color</div>
            <div style={{display:'flex',gap:6,marginBottom:12,flexWrap:'wrap'}}>
              {FOLDER_COLORS.map(c=>(
                <button key={c.id} title={c.id} onClick={()=>updateFolderMeta(node.id,{color:c.id})}
                  style={{width:24,height:24,borderRadius:'50%',background:c.hex,
                    border:fColor===c.id?'2.5px solid #fff':'2.5px solid transparent',
                    boxShadow:fColor===c.id?`0 0 0 2.5px ${c.hex}`:'none',
                    cursor:'pointer',padding:0,outline:'none',flexShrink:0}}/>
              ))}
            </div>
            <div style={{fontSize:10,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:'var(--text-muted)',marginBottom:8}}>Icon</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:4}}>
              {FOLDER_ICON_OPTS.map(ic=>{
                const isSel = ic.id==='none' ? !node.icon : node.icon===ic.id;
                return (
                  <button key={ic.id} title={ic.id}
                    onClick={()=>updateFolderMeta(node.id,{icon:ic.id==='none'?null:ic.id})}
                    style={{aspectRatio:'1',display:'flex',alignItems:'center',justifyContent:'center',
                      borderRadius:8,cursor:'pointer',padding:0,border:'none',outline:'none',
                      background:isSel?'var(--accent-soft)':'transparent',transition:'background 100ms'}}>
                    {ic.id==='none'
                      ? <svg viewBox="0 0 24 24" width="24" height="24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="var(--text-muted)" opacity="0.35"/></svg>
                      : <FolderIconSvg color={fColor} iconId={ic.id} size={28}/>
                    }
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {/* inline notes panel */}
        {isNotesOpen && (
          <div style={{marginLeft:12+indent,marginBottom:6,background:'var(--bg-surface-2)',
            border:'1px solid var(--border)',borderRadius:10,overflow:'hidden'}}>
            {allDescNotes.length === 0 ? (
              <div style={{padding:'14px 16px',fontSize:12,color:'var(--text-muted)',textAlign:'center'}}>
                No notes in this folder or its subfolders
              </div>
            ) : (
              noteGroups.map((group, gi) => {
                const gk = noteGroups.length > 1 ? `${node.id}::${group.folder ? group.folder.id : 'direct'}` : null;
                const isGCollapsed = gk ? collapsedGroupKeys.has(gk) : false;
                const toggleG = () => {
                  if (!gk) return;
                  setCollapsedGroupKeys(prev => { const next = new Set(prev); next.has(gk) ? next.delete(gk) : next.add(gk); return next; });
                };
                return (
                  <div key={gi}>
                    {/* subfolder section header — collapsible when multiple groups */}
                    {noteGroups.length > 1 && (
                      <button onClick={toggleG} style={{display:'flex',alignItems:'center',gap:6,padding:'6px 14px',
                        background:'var(--bg-surface-3)',borderTop:gi>0?'1px solid var(--border)':'none',
                        width:'100%',border:'none',cursor:'pointer',textAlign:'left'}}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                          style={{width:10,height:10,flexShrink:0,color:'var(--text-muted)',
                            transform:isGCollapsed?'none':'rotate(90deg)',transition:'transform 150ms'}}>
                          <polyline points="9 18 15 12 9 6"/>
                        </svg>
                        {group.folder
                          ? <><FolderIconSvg color={group.folder.color||'slate'} iconId={group.folder.icon} size={13}/>
                              <span style={{fontSize:10,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',
                                color:'var(--text-muted)'}}>{group.folder.name}</span></>
                          : <span style={{fontSize:10,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',
                              color:'var(--text-muted)'}}>This folder</span>
                        }
                      </button>
                    )}
                    {!isGCollapsed && group.notes.map((n, i) => {
                      const preview = notePreview(n.body, 90);
                      return (
                        <div key={n.id}
                          style={{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',
                            borderBottom:i<group.notes.length-1?'1px solid var(--border)':'none'}}>
                          <span style={{fontSize:16,flexShrink:0}}>{n.emoji||'📝'}</span>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontSize:13,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',
                              whiteSpace:'nowrap',color:'var(--text-primary)',marginBottom:2}}>
                              {n.title||'Untitled'}
                            </div>
                            {preview&&<div style={{fontSize:11,color:'var(--text-muted)',overflow:'hidden',
                              textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{preview}</div>}
                          </div>
                          {n.tags&&n.tags.length>0&&(
                            <span style={{fontSize:10,color:tagColor(n.tags[0]),flexShrink:0,maxWidth:54,
                              overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                              {n.tags[0]}
                            </span>
                          )}
                          <span style={{fontSize:11,color:'var(--text-muted)',flexShrink:0,whiteSpace:'nowrap'}}>
                            {new Date(n.updated).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
                          </span>
                          <button
                            onClick={()=>update('ui',{...state.ui,view:'notes',folderId:n.folderId,noteId:n.id})}
                            style={{background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',
                              color:'var(--accent)',fontSize:11,fontWeight:600,padding:'4px 10px',
                              borderRadius:6,cursor:'pointer',flexShrink:0,display:'flex',
                              alignItems:'center',gap:4,fontFamily:'Manrope,sans-serif'}}>
                            Open
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:9,height:9}}>
                              <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                            </svg>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
            <div style={{padding:'7px 14px',borderTop:'1px solid var(--border)',display:'flex',justifyContent:'flex-end'}}>
              <button onClick={()=>update('ui',{...state.ui,view:'notes',folderId:node.id})}
                style={{background:'none',border:'none',color:'var(--accent)',fontSize:11,
                  cursor:'pointer',fontFamily:'Manrope,sans-serif',fontWeight:600}}>
                Open in Notes &#8594;
              </button>
            </div>
          </div>
        )}
        {/* add subfolder form */}
        {isAddingSub && (
          <form onSubmit={e=>createFolder(e,node.id)}
            style={{display:'flex',gap:6,alignItems:'center',marginLeft:12+indent+18+8,marginBottom:6}}>
            <FolderIconSvg color="slate" iconId={null} size={20}/>
            <input autoFocus defaultValue="" placeholder="Subfolder name" style={inputStyle}/>
            <button type="submit" style={btnSm({background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',color:'var(--accent)',fontWeight:600})}>Add</button>
            <button type="button" onClick={()=>setAddingSubId(null)} style={btnSm()}>&#10005;</button>
          </form>
        )}
        {/* children */}
        {isExpanded && node.children.length > 0 && (
          <div style={{marginLeft:20,paddingLeft:8,borderLeft:'2px solid var(--border)',marginBottom:2}}>
            {node.children.map(child => <FolderCard key={child.id} node={child} depth={depth+1}/>)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="scrollbar cafe-scroll" style={{flex:1,overflow:'auto',padding:isMobile?'20px 16px 80px':'32px 36px'}}>
      <div style={{maxWidth:1120,margin:'0 auto'}}>
      <CafeHero isMobile={isMobile}
        eyebrow={<><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>{folders.length} folder{folders.length!==1?'s':''}{totalNotes > 0 ? ' · ' + totalNotes + ' note' + (totalNotes!==1?'s':'') : ''}</span></>}
        title="Folders"
        subtitle="Your notes, shelved by subject."
        actions={<>
          {allExpandable.length > 0 && (
            <button type="button" onClick={()=>setExpandedFolders(allExpanded ? new Set() : new Set(allExpandable))} className={cafeSecondaryCls(cafeUI)}>
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          )}
          <AmbienceButton/>
          <button type="button" onClick={()=>{setAddingRootFolder(true);setNewFolderName('');setAddingSubId(null);setPickerOpenId(null);}}
            className="btn-primary" style={{display:'inline-flex',alignItems:'center',gap:6}}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:13,height:13}}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New folder
          </button>
        </>}/>
      {/* empty state */}
      {folders.length === 0 && !addingRootFolder && (
        <div style={{textAlign:'center',padding:'60px 20px',color:'var(--text-muted)'}}>
          <div style={{marginBottom:14}}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" style={{width:52,height:52,opacity:0.3,display:'inline-block'}}>
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <div style={{fontSize:15,fontWeight:600,marginBottom:6,color:'var(--text-secondary)'}}>No folders yet</div>
          <div style={{fontSize:13,marginBottom:20}}>Organise your notes into folders and subfolders</div>
          <button onClick={()=>{setAddingRootFolder(true);setNewFolderName('');}}
            style={{background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',color:'var(--accent)',
              fontSize:13,fontWeight:600,padding:'8px 18px',borderRadius:8,cursor:'pointer'}}>
            Create your first folder
          </button>
        </div>
      )}

      {movingId && folders.find(f => f.id === movingId) && (
        <MoveFolderModal folder={folders.find(f => f.id === movingId)} folders={folders} onClose={() => setMovingId(null)}
          onMove={pid => { moveFolder(movingId, pid); setMovingId(null); }}
          onCreateAndMove={name => { createAndMove(movingId, name); setMovingId(null); }}/>
      )}
      {/* folder tree */}
      {(folders.length > 0 || addingRootFolder) && (
        <div style={{display:'flex',flexDirection:'column',position:'relative'}}>
          {/* floats over the space above the list, so starting a drag doesn't shift the folders */}
          {dragging && (
            <div className="folder-top-drop" onDragOver={e=>{ if(dragFolder.current){ e.preventDefault(); e.currentTarget.classList.add('drop-into'); } }}
              onDragLeave={e=>e.currentTarget.classList.remove('drop-into')}
              onDrop={e=>{ e.currentTarget.classList.remove('drop-into'); const id=dragFolder.current; if(!id) return; e.preventDefault(); moveFolder(id,null); setDragging(false); }}>
              Drop here to move to the top level
            </div>
          )}
          {folderTree.map(node => <FolderCard key={node.id} node={node} depth={0}/>)}
          {/* root create form */}
          {addingRootFolder && (
            <form onSubmit={e=>createFolder(e,null)}
              style={{display:'flex',gap:8,alignItems:'center',padding:'10px 12px',
                background:'var(--bg-surface-2)',border:'1px dashed var(--accent-ring)',
                borderRadius:10,marginTop:4}}>
              <FolderIconSvg color="slate" iconId={null} size={26}/>
              <input autoFocus value={newFolderName} onChange={e=>setNewFolderName(e.target.value)}
                placeholder="Folder name" style={inputStyle}/>
              <button type="submit" style={btnSm({background:'var(--accent-soft)',border:'1px solid var(--accent-ring)',color:'var(--accent)',fontWeight:600,fontSize:12,padding:'6px 14px'})}>Create</button>
              <button type="button" onClick={()=>setAddingRootFolder(false)} style={btnSm({fontSize:12,padding:'6px 10px'})}>Cancel</button>
            </form>
          )}
          {!addingRootFolder && (
            <button onClick={()=>{setAddingRootFolder(true);setNewFolderName('');}}
              style={{display:'flex',alignItems:'center',gap:6,marginTop:6,padding:'8px 12px',
                background:'none',border:'1px dashed var(--border)',borderRadius:10,
                color:'var(--text-muted)',fontSize:13,cursor:'pointer',
                fontFamily:'Manrope,sans-serif',width:'100%',justifyContent:'flex-start'}}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{width:14,height:14}}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Add root folder
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

function TagsView({ state, update, isMobile }) {
  const cafeUI = useContext(CafeCtx);
  const [query, setQuery]   = useState('');
  const [sort, setSort]     = useState('used'); /* 'used' | 'az' */
  const [source, setSource] = useState('all');  /* see TAG_SOURCES */
  const [confirmDeleteTag, setConfirmDeleteTag] = useState(null);
  const [renaming, setRenaming] = useState(null); /* { from, value } */

  /* Tags live on notes, tasks and journal entries. All tags in state.tags are
     always shown (with 0 counts when unused) so deleting all items that use a
     tag does not silently remove it from the list. */
  const ranked = useMemo(() => {
    const counts = new Map();
    (state.tags||[]).forEach(t => counts.set(t, { tag:t, notes:0, tasks:0, journal:0, total:0 }));
    const bump = (t, kind) => {
      const c = counts.get(t) || { tag:t, notes:0, tasks:0, journal:0, total:0 };
      c[kind]++; c.total++; counts.set(t, c);
    };
    state.notes.forEach(n => (n.tags||[]).forEach(t => bump(t,'notes')));
    state.tasks.forEach(t2 => (t2.tags||[]).forEach(t => bump(t,'tasks')));
    (state.journal||[]).forEach(j => (j.tags||[]).forEach(t => bump(t,'journal')));
    return [...counts.values()];
  }, [state.notes, state.tasks, state.journal, state.tags]);

  const deleteGlobalTag = tag => {
    retagEverywhere(state, update, tag, null);
    setConfirmDeleteTag(null);
  };
  const renameTo   = renaming ? normTag(renaming.value) : null;
  const renameInfo = renaming ? ranked.find(c => c.tag === renaming.from) : null;
  const renameInto = renameTo && renameTo !== renaming?.from ? ranked.find(c => c.tag === renameTo) : null;
  const saveRename = () => {
    if (!renaming || !renameTo || renameTo === renaming.from) { setRenaming(null); return; }
    retagEverywhere(state, update, renaming.from, renameTo);
    setRenaming(null);
  };
  const renameBtn = (tag, style) => (
    <button type="button" onClick={e => { e.stopPropagation(); setRenaming({ from:tag, value:tag.replace(/^#/, '') }); }}
      className="icon-btn" title="Rename tag" aria-label={`Rename ${tag}`} style={style}>
      <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
    </button>
  );

  /* Which count the screen is ranking and showing. Filtering by source is not
     the same as filtering the list: a tag used on ten notes and one task is a
     different thing under Notes than under Tasks, so the count switches with
     the source and the ordering follows it. */
  const src   = TAG_SOURCES.find(s => s.id === source) || TAG_SOURCES[0];
  const countOf = c => src.key ? c[src.key] : c.total;

  const inSource = useMemo(
    () => src.key ? ranked.filter(c => c[src.key] > 0) : ranked,
    [ranked, src.key],
  );

  const visible = useMemo(() => {
    const q = query.trim().replace(/^#/, '').toLowerCase();
    const list = q ? inSource.filter(c => c.tag.toLowerCase().includes(q)) : inSource;
    return [...list].sort(sort === 'az'
      ? (a,b) => a.tag.localeCompare(b.tag)
      : (a,b) => countOf(b) - countOf(a) || a.tag.localeCompare(b.tag));
  }, [inSource, query, sort, src.key]);

  const openTag = t => update('ui', { ...state.ui, view:'notes', filterTag:t, noteId:null });

  /* The most-used handful get a real card with a breakdown; everything else
     becomes a dense capsule. A tag used once doesn't need the same footprint
     as one used twenty times, and giving it that footprint is exactly what
     made this screen a wall to scan. Suppressed while searching or sorting
     A–Z, where a single uniform list is what you actually want. */
  const featured = (sort === 'used' && !query.trim()) ? visible.slice(0, 6) : [];
  const rest     = featured.length ? visible.slice(featured.length) : visible;

  const totalUses = inSource.reduce((n,c) => n + countOf(c), 0);
  /* Where a tag click should land. Following the source you're browsing is the
     only behaviour that isn't a surprise — clicking a tag under Tasks used to
     drop you into filtered Notes. */
  const openTagIn = t => source === 'tasks'
    ? update('ui', { ...state.ui, view:'tasks', filterTag:t })
    : source === 'journal'
      ? update('ui', { ...state.ui, view:'journal', filterTag:t })
      : openTag(t);

  return (
    <div className="scrollbar cafe-scroll" style={{flex:1,overflow:'auto',padding:isMobile?'20px 16px':'32px 36px'}}>
      <div style={{maxWidth:1120,margin:'0 auto'}}>
      <CafeHero isMobile={isMobile}
        eyebrow={<><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg><span>{inSource.length} tag{inSource.length!==1?'s':''} · {totalUses} {plural(totalUses, src.noun)}</span></>}
        title="Tags"
        subtitle="Everything you've labelled, in one place."
        actions={<AmbienceButton/>}/>

      {ranked.length === 0 ? (
        <div className="card" style={{color:'var(--text-secondary)',fontSize:13,padding:'18px 20px'}}>No tags yet. Add tags to your notes.</div>
      ) : (<>
        {/* Where a tag is used is usually the question — a task tag and a note
            tag do different jobs even when they share a name. Sources, sort and
            the filter share one card so they read on any scene. */}
        <div className="card" style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'10px 12px',marginBottom:22}}>
        <div className="no-scrollbar" style={{display:'flex',gap:6,overflowX:'auto',paddingBottom:2,flex:'1 1 auto',minWidth:0}}>
          {TAG_SOURCES.map(o => {
            const n = o.key ? ranked.filter(c => c[o.key] > 0).length : ranked.length;
            const on = source === o.id;
            return (
              <button key={o.id} onClick={()=>setSource(o.id)} aria-pressed={on}
                className={`pill${on ? ' on' : ''}`} disabled={n === 0 && !on}
                style={n === 0 && !on ? {opacity:.4,cursor:'default'} : undefined}>
                {o.label}<span className="pill-count">{n}</span>
              </button>
            );
          })}
        </div>
        {ranked.length > 1 && (
          <div className="seg" role="group" aria-label="Sort tags" style={{flexShrink:0}}>
            <button aria-pressed={sort==='used'} onClick={()=>setSort('used')}>Most used</button>
            <button aria-pressed={sort==='az'}   onClick={()=>setSort('az')}>A–Z</button>
          </div>
        )}
        {inSource.length > 8 && (
          <div style={{position:'relative',flex:'1 1 220px',maxWidth:340}}>
            <svg style={{position:'absolute',left:11,top:'50%',transform:'translateY(-50%)',width:13,height:13,color:'var(--text-muted)',pointerEvents:'none'}}
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input className="input" value={query} onChange={e=>setQuery(e.target.value)}
              placeholder="Filter tags…" style={{paddingLeft:32,borderRadius:'var(--r-pill)'}}/>
            {query && (
              <button onClick={()=>setQuery('')} className="icon-btn"
                style={{position:'absolute',right:4,top:'50%',transform:'translateY(-50%)',width:24,height:24}} title="Clear">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            )}
          </div>
        )}
        </div>

        {featured.length > 0 && (
          <div style={{marginBottom:26}}>
            <div className={cafeUI?.onScene?'cafe-on-scene':undefined} style={{fontSize:10.5,fontWeight:700,letterSpacing:'.09em',color:cafeUI?.onScene?undefined:'var(--text-muted)',opacity:.85,textTransform:'uppercase',marginBottom:10}}>Most used</div>
            <div style={{display:'grid',gridTemplateColumns:isMobile?'1fr 1fr':'repeat(auto-fill,minmax(190px,1fr))',gap:10}}>
              {featured.map(c => (
                <div key={c.tag} style={{position:'relative'}}>
                  <button onClick={()=>openTagIn(c.tag)} className="card"
                    style={{padding:'14px 15px',cursor:'pointer',textAlign:'left',border:'1px solid var(--border)',
                            fontFamily:'Manrope,sans-serif',width:'100%',transition:'transform var(--dur) var(--ease),border-color var(--dur) var(--ease),box-shadow var(--dur) var(--ease)'}}
                    onMouseEnter={e=>{e.currentTarget.style.borderColor=`${tagColor(c.tag)}66`;e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.boxShadow='var(--shadow-2)';}}
                    onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border)';e.currentTarget.style.transform='none';e.currentTarget.style.boxShadow='var(--shadow-1)';}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:9,paddingRight:40}}>
                      <span style={{width:26,height:26,borderRadius:'var(--r-sm)',background:`${tagColor(c.tag)}24`,color:tagColor(c.tag),
                                    display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:13,fontWeight:700}}>#</span>
                      <span style={{fontSize:13.5,fontWeight:600,color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0,flex:1}}>
                        {c.tag.replace(/^#/,'')}
                      </span>
                      <span style={{fontSize:15,fontWeight:700,color:tagColor(c.tag),fontFamily:'"JetBrains Mono",monospace'}}>{countOf(c)}</span>
                    </div>
                    {/* Under All, the breakdown is the interesting part; under a
                        single source there is nothing to break down. */}
                    <div style={{display:'flex',gap:8,fontSize:11,color:'var(--text-secondary)',flexWrap:'wrap'}}>
                      {src.key
                        ? <span>{countOf(c)} {plural(countOf(c), src.noun)}</span>
                        : <>
                            {c.notes>0   && <span>{c.notes} {plural(c.notes,'note')}</span>}
                            {c.tasks>0   && <span>{c.tasks} {plural(c.tasks,'task')}</span>}
                            {c.journal>0 && <span>{c.journal} {plural(c.journal,'entry')}</span>}
                          </>}
                    </div>
                  </button>
                  {renameBtn(c.tag, {position:'absolute',top:7,right:31,padding:'3px 4px',zIndex:1,width:24,height:24})}
                  <button onClick={()=>setConfirmDeleteTag(c.tag)} className="icon-btn danger"
                    title="Delete tag" aria-label={`Delete ${c.tag}`}
                    style={{position:'absolute',top:7,right:7,padding:'3px 4px',zIndex:1,width:24,height:24}}>
                    <svg style={{width:11,height:11}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {rest.length > 0 && (
          <div>
            {featured.length > 0 && (
              <div className={cafeUI?.onScene?'cafe-on-scene':undefined} style={{fontSize:10.5,fontWeight:700,letterSpacing:'.09em',color:cafeUI?.onScene?undefined:'var(--text-muted)',opacity:.85,textTransform:'uppercase',marginBottom:10}}>
                Everything else
              </div>
            )}
            {/* A capsule cloud, not a card grid: one line each, so thirty tags
                read as one block you can scan rather than thirty objects. */}
            <div style={{display:'flex',flexWrap:'wrap',gap:7}}>
              {rest.map(c => (
                <span key={c.tag} className="pill"
                  style={{display:'inline-flex',alignItems:'center',gap:0,color:tagColor(c.tag),background:`${tagColor(c.tag)}14`,padding:0}}>
                  <span onClick={()=>openTagIn(c.tag)} style={{cursor:'pointer',padding:'5px 4px 5px 10px'}}
                    title={`${c.notes} notes · ${c.tasks} tasks · ${c.journal} journal`}>
                    {c.tag}<span className="pill-count" style={{marginLeft:4}}>{countOf(c)}</span>
                  </span>
                  {renameBtn(c.tag, {width:20,height:20,color:'inherit',opacity:.6})}
                  <span onClick={()=>setConfirmDeleteTag(c.tag)}
                    style={{cursor:'pointer',padding:'5px 8px 5px 4px',opacity:.55,fontSize:13,lineHeight:1,transition:'opacity 120ms'}}
                    title="Delete tag"
                    onMouseEnter={e=>e.currentTarget.style.opacity=1}
                    onMouseLeave={e=>e.currentTarget.style.opacity=.55}>×</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {visible.length === 0 && (
          <div style={{color:'var(--text-muted)',fontSize:13}}>
            {query.trim() ? `No tags match "${query}".` : (state.tags||[]).length === 0 ? 'No tags yet. Add tags to your notes or tasks.' : `No tags used on ${src.label.toLowerCase()} yet.`}
          </div>
        )}
      </>)}

      {renaming && (
        <div className="modal-bg" onClick={()=>setRenaming(null)}>
          <form className="modal fadeUp" style={{padding:'22px 26px',maxWidth:380,width:'92%'}}
            onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();saveRename();}}>
            <div style={{fontFamily:'Fraunces,serif',fontSize:17,fontWeight:600,marginBottom:4}}>Rename tag</div>
            <div style={{fontSize:12.5,color:'var(--text-secondary)',marginBottom:14,lineHeight:1.5}}>
              Changes <span style={{color:tagColor(renaming.from),fontWeight:600}}>{renaming.from}</span> on {renameInfo?.total || 0} {plural(renameInfo?.total || 0, 'item')}, on every device.
            </div>
            <div style={{display:'flex',alignItems:'center',gap:6}}>
              <span style={{fontSize:16,fontWeight:700,color:'var(--text-secondary)'}}>#</span>
              <input autoFocus className="input" value={renaming.value} aria-label="New tag name"
                onChange={e=>setRenaming(r=>({...r,value:e.target.value}))}
                onKeyDown={e=>{ if (e.key==='Escape') setRenaming(null); }}/>
            </div>
            <div style={{fontSize:12,minHeight:18,marginTop:8,color:renameInto?'var(--warning)':'var(--text-secondary)',lineHeight:1.5}}>
              {!renameTo ? 'Type a name.'
                : renameTo === renaming.from ? 'That’s the current name.'
                : renameInto ? `${renameTo} already exists — they’ll be merged into one tag.`
                : `Will become ${renameTo}`}
            </div>
            <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:14}}>
              <button type="button" className="btn-ghost" onClick={()=>setRenaming(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={!renameTo || renameTo === renaming.from}
                style={!renameTo || renameTo === renaming.from ? {opacity:.5,cursor:'default'} : undefined}>
                {renameInto ? 'Merge' : 'Rename'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDeleteTag && (
        <div className="modal-bg" onClick={()=>setConfirmDeleteTag(null)}>
          <div className="modal fadeUp" style={{padding:'22px 26px',maxWidth:340,width:'90%'}}
            onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:15,fontWeight:700,marginBottom:8}}>Delete tag?</div>
            <div style={{fontSize:13,color:'var(--text-secondary)',marginBottom:18,lineHeight:1.5}}>
              Remove <span style={{color:tagColor(confirmDeleteTag),fontWeight:600}}>{confirmDeleteTag}</span> from all notes, tasks, and journal entries? This cannot be undone.
            </div>
            <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
              <button onClick={()=>setConfirmDeleteTag(null)}
                style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:7,color:'var(--text-secondary)',padding:'7px 16px',cursor:'pointer',fontSize:13,fontFamily:'Manrope,sans-serif'}}>
                Cancel
              </button>
              <button onClick={()=>deleteGlobalTag(confirmDeleteTag)}
                style={{background:'rgba(244,63,94,.1)',border:'1px solid rgba(244,63,94,.3)',borderRadius:7,color:'var(--danger)',padding:'7px 16px',cursor:'pointer',fontSize:13,fontWeight:600,fontFamily:'Manrope,sans-serif'}}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

/* ── JournalView ── */
/* `allTags` is every tag used across journal history (most-used first — see
   JournalView), so a previously-typed tag like #gratitude becomes a one-click
   pick instead of retyping it on every entry. Suggestions show as soon as the
   input is focused, even before typing anything, same as the note-tag picker. */
function JournalEntryTags({ tags, onChange, allTags=[] }) {
  const [input, setInput]     = useState('');
  const [focused, setFocused] = useState(false);
  const boxRef = useRef(null);
  const add = raw => {
    const clean = (raw ?? input).trim().replace(/^#*/,'#');
    if (clean.length > 1 && !tags.includes(clean)) onChange([...tags, clean]);
    setInput('');
  };
  const suggestions = allTags.filter(t =>
    !tags.includes(t) &&
    (!input || t.toLowerCase().includes(input.replace(/^#/,'').toLowerCase()))
  ).slice(0,8);
  return (
    <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
      {tags.map(t=>(
        <span key={t} className="tag" style={{background:`${tagColor(t)}18`,color:tagColor(t)}}>
          {t}<span onClick={()=>onChange(tags.filter(x=>x!==t))} style={{cursor:'pointer',opacity:.7,marginLeft:2}}>×</span>
        </span>
      ))}
      <div style={{position:'relative'}}>
        <input ref={boxRef} value={input} onChange={e=>setInput(e.target.value)} aria-label="Add a tag"
          onFocus={()=>setFocused(true)}
          onBlur={()=>setTimeout(()=>setFocused(false),150)}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add();}}}
          placeholder="#tag"
          style={{background:'var(--bg-surface)',border:'1px solid var(--border-strong)',borderRadius:6,padding:'2px 8px',color:'var(--text-primary)',fontSize:12,width:80,outline:'none'}}/>
        {focused && suggestions.length>0 && <TagSuggest anchorRef={boxRef} tags={suggestions} onPick={t=>add(t)}/>}
      </div>
    </div>
  );
}

function MoodPicker({ value, onChange }) {
  return (
    <div style={{display:'flex',gap:6}}>
      {MOODS.map(m=>(
        <button key={m.id} type="button" title={m.label} onClick={()=>onChange(value===m.id?null:m.id)}
          style={{background:value===m.id?`${m.color}22`:'var(--bg-surface)',border:`1.5px solid ${value===m.id?m.color:'var(--border-strong)'}`,borderRadius:8,width:32,height:32,fontSize:16,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all 120ms'}}>
          {m.emoji}
        </button>
      ))}
    </div>
  );
}

/* ── Work log ──
   A daily log just for work, separate from the personal Journal: one entry
   per day with what got done, what happened, who said what, decisions,
   blockers and follow-ups (which can become real tasks). Synced as its own
   collection `worklog` (+ worklogDeleted tombstones), merged per entry.

   entry: { id, date, done:[{id,text,taskId?}], happened, convos:[{id,who,said}],
            decisions, blockers, followups:[{id,text,taskId?}], tags, created, updated } */
const WORK_LIST_FIELDS = ['done', 'convos', 'followups'];
const workEntryEmpty = e => !e || (!(e.done || []).length && !(e.convos || []).length && !(e.followups || []).length
  && !(e.happened || '').trim() && !(e.decisions || '').trim() && !(e.blockers || '').trim() && !(e.tags || []).length);
/* Tasks finished on a day: completedAt when we have it; older tasks only have
   `updated`, which is the best guess for when they were ticked. */
/* a day whose items were all moved into notes still counts — it links to them */
const workDayLogged = e => !workEntryEmpty(e) || !!(e?.noteIds || []).length;
const tasksDoneOn = (tasks, key) => (tasks || []).filter(t => t.done && !t.archived && fmtKey(new Date(t.completedAt || t.updated || 0)) === key);
const workSnippet = e => [
  ...(e.done || []).map(x => x.text), e.happened, ...(e.convos || []).map(c => `${c.who}: ${c.said}`), e.decisions, e.blockers,
].filter(Boolean).join(' · ');

/* Personal | Work switch at the top of both views (the phone tab bar has no
   room for another tab). */
function JournalSwitch({ state, update, current }) {
  return (
    <div className="journal-switch" role="tablist" aria-label="Journal">
      {[['journal', 'Personal'], ['work', 'Work']].map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={current === v} className={current === v ? 'on' : undefined}
          onClick={() => { if (current === v) return; rememberNav(v); update('ui', { ...state.ui, view:v }); }}>{label}</button>
      ))}
    </div>
  );
}

/* A list of short items (done / follow-ups) with an add box. */
function WorkList({ items, onChange, placeholder, renderExtra, addLabel = 'Add' }) {
  const [text, setText] = useState('');
  const add = raw => {
    const lines = String(raw).split(/\r?\n/).map(s => s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    onChange([...(items || []), ...lines.map(t => ({ id:uid(), text:t }))]);
    setText('');
  };
  return (
    <div className="work-list">
      {(items || []).map(it => (
        <div key={it.id} className="work-item">
          <span className="work-bullet" aria-hidden="true"/>
          <input value={it.text} aria-label="Item" onChange={e => onChange(items.map(x => x.id === it.id ? { ...x, text:e.target.value } : x))}
            onBlur={e => { if (!e.target.value.trim()) onChange(items.filter(x => x.id !== it.id)); }}/>
          {renderExtra?.(it)}
          <button type="button" className="work-x" aria-label={`Remove ${it.text}`} onClick={() => onChange(items.filter(x => x.id !== it.id))}>×</button>
        </div>
      ))}
      <div className="work-add">
        <input value={text} placeholder={placeholder} aria-label={placeholder}
          onChange={e => setText(e.target.value)}
          onPaste={e => { const t = e.clipboardData?.getData('text') || ''; if (/\n/.test(t.trim())) { e.preventDefault(); add(t); } }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(text); } }}/>
        <button type="button" className="fc-mini" onClick={() => add(text)} disabled={!text.trim()}>{addLabel}</button>
      </div>
    </div>
  );
}

/* ── Work log → notes / knowledge base ──
   Turn a logged day (or that whole week) into a note: pick which parts go in
   — what happened, done, each conversation, decisions, blockers, follow-ups —
   then make a new note (in a folder, or a new folder) or add it to the end of
   an existing note, so a running knowledge-base page grows day by day. The
   day remembers the notes made from it (entry.noteIds). */
const WORK_NOTE_FOLDER_KEY = 'folio_worklog_note_folder';
const WORK_NOTE_PARTS = [
  ['happened',  'What happened'],
  ['done',      'Done'],
  ['convos',    'Conversations'],
  ['decisions', 'Decisions'],
  ['blockers',  'Blockers'],
  ['followups', 'Follow-ups'],
];
const workDayLong  = k => parseKey(k).toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
const workDayShort = k => parseKey(k).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' });
const workPartHas = (e, k) => Array.isArray(e?.[k]) ? e[k].some(x => (x.text || x.who || x.said || '').trim()) : !!(e?.[k] || '').trim();
/* free text → bullet list, one per line (existing bullets kept, not doubled) */
const mdList = text => String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  .map(l => '- ' + l.replace(/^(?:[-*•]|\d+[.)])\s+/, '')).join('\n');
/* Markdown for one day. `h` is the heading level for its sections. */
function workEntryMarkdown(e, { parts, convoIds, tasks, h = '##' }) {
  const out = [];
  const sec = (title, body) => { if (body && body.trim()) out.push(`${h} ${title}\n\n${body.trim()}`); };
  for (const [k, label] of WORK_NOTE_PARTS) {
    if (!parts[k] || !workPartHas(e, k)) continue;
    if (k === 'happened') sec(label, e.happened);
    if (k === 'done') sec(label, (e.done || []).filter(x => x.text.trim()).map(x => `- ${x.text.trim()}`).join('\n'));
    if (k === 'convos') sec(label, (e.convos || []).filter(c => (c.who || c.said || '').trim() && (!convoIds || convoIds.has(c.id)))
      .map(c => [`**${(c.who || '').trim() || 'Someone'}**`, ...String(c.said || '').split(/\r?\n/).filter(l => l.trim()).map(l => `> ${l.trim()}`)].join('\n'))
      .join('\n\n'));
    if (k === 'decisions' || k === 'blockers') sec(label, mdList(e[k]));
    if (k === 'followups') sec(label, (e.followups || []).filter(x => x.text.trim()).map(x => {
      const t = x.taskId ? (tasks || []).find(t => t.id === x.taskId) : null;
      return `- [${t?.done ? 'x' : ' '}] ${x.text.trim()}${x.taskId ? ' _(in Tasks)_' : ''}`;
    }).join('\n'));
  }
  return out.join('\n\n');
}

function WorkNoteModal({ state, update, date, onClose }) {
  const entries = (state.worklog || []).filter(e => !workEntryEmpty(e));
  const entry = entries.find(e => e.date === date) || null;
  const weekStart = (() => { const d = parseKey(date); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return fmtKey(d); })();
  const weekEnd   = (() => { const d = parseKey(weekStart); d.setDate(d.getDate() + 6); return fmtKey(d); })();
  const weekDays  = entries.filter(e => e.date >= weekStart && e.date <= weekEnd).sort((a, b) => a.date.localeCompare(b.date));
  const [scope, setScope] = useState('day');
  const days = scope === 'week' ? weekDays : (entry ? [entry] : []);
  const has = k => days.some(e => workPartHas(e, k));
  const [parts, setParts] = useState(() => Object.fromEntries(WORK_NOTE_PARTS.map(([k]) => [k, true])));
  const [convoIds, setConvoIds] = useState(() => new Set((entry?.convos || []).map(c => c.id)));
  const [target, setTarget] = useState('new');
  const weekTitle = `Work week · ${parseKey(weekStart).toLocaleDateString('en-GB', { day:'numeric', month:'short' })} – ${parseKey(weekEnd).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}`;
  const autoTitle = scope === 'week' ? weekTitle : `Work log · ${workDayShort(date)}`;
  const [title, setTitle] = useState('');
  const folders = state.folders || [];
  const folderOpts = flattenFolderTree(buildFolderTree(folders));
  const [folderId, setFolderId] = useState(() => { try { const f = localStorage.getItem(WORK_NOTE_FOLDER_KEY); return f && folders.some(x => x.id === f) ? f : ''; } catch { return ''; } });
  const [newFolder, setNewFolder] = useState('');
  const [noteQ, setNoteQ] = useState('');
  const [noteId, setNoteId] = useState('');
  const [keepTags, setKeepTags] = useState(true);
  const [clearAfter, setClearAfter] = useState(true);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const tags = [...new Set(days.flatMap(e => e.tags || []))];
  const body = (() => {
    if (scope === 'week') return days.map(e => {
      const md = workEntryMarkdown(e, { parts, tasks:state.tasks, h:'###' });
      return md ? `## ${workDayShort(e.date)}\n\n${md}` : '';
    }).filter(Boolean).join('\n\n');
    return entry ? workEntryMarkdown(entry, { parts, convoIds, tasks:state.tasks }) : '';
  })();
  const source = scope === 'week' ? `_From the work log · week of ${workDayLong(weekStart)}_` : `_From the work log · ${workDayLong(date)}_`;
  const notesSorted = [...(state.notes || [])].sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const q = noteQ.trim().toLowerCase();
  const noteMatches = notesSorted.filter(n => !q || (n.title || '').toLowerCase().includes(q)).slice(0, 40);
  const targetNote = (state.notes || []).find(n => n.id === noteId) || null;
  const canMake = !!body && (target === 'new' || !!targetNote) && (folderId !== '__new' || target !== 'new' || !!newFolder.trim());

  const make = open => {
    if (!canMake) return;
    const now = Date.now();
    let made;
    if (target === 'new') {
      let fid = folderId || null;
      if (folderId === '__new') {
        const nf = { id:uid(), name:newFolder.trim(), parentId:null };
        update('folders', prev => [...(prev || []), nf]);
        fid = nf.id;
      }
      try { localStorage.setItem(WORK_NOTE_FOLDER_KEY, fid || ''); } catch {}
      made = { id:uid(), emoji:'💼', title:title.trim() || autoTitle, body:`${source}\n\n${body}`, tags:keepTags ? tags : [], links:[], images:[], files:[], folderId:fid, created:now, updated:now };
      update('notes', prev => [made, ...(prev || [])]);
    } else {
      const head = scope === 'week' ? `## ${weekTitle}` : `## ${workDayShort(date)}`;
      const add = `${head}\n\n${source}\n\n${scope === 'week' ? body.replace(/^### (.+)$/gm, '**$1**').replace(/^## /gm, '### ') : body}`;
      made = { ...targetNote, body:`${(targetNote.body || '').replace(/\s+$/, '')}${(targetNote.body || '').trim() ? '\n\n---\n\n' : ''}${add}`,
        tags:keepTags ? [...new Set([...(targetNote.tags || []), ...tags])] : (targetNote.tags || []), updated:now };
      update('notes', prev => (prev || []).map(n => n.id === made.id ? made : n));
    }
    if (keepTags && tags.length) update('tags', prev => [...new Set([...(prev || []), ...tags])]);
    /* each day remembers which notes came from it — and, by default, what went
       into the note is cleared from the day so it's ready for new items */
    const dayKeys = new Set(days.map(e => e.date));
    const on = k => parts[k] && has(k);
    update('worklog', prev => (prev || []).map(e => {
      if (!dayKeys.has(e.date)) return e;
      let next = { ...e, noteIds:[...new Set([...(e.noteIds || []), made.id])], updated:now };
      if (clearAfter) {
        if (on('happened'))  next.happened = '';
        if (on('decisions')) next.decisions = '';
        if (on('blockers'))  next.blockers = '';
        if (on('followups')) next.followups = [];
        if (on('done')) {
          next.notedTaskIds = [...new Set([...(e.notedTaskIds || []), ...(e.done || []).map(d => d.taskId).filter(Boolean)])];
          next.done = [];
        }
        if (on('convos')) next.convos = scope === 'week' ? [] : (e.convos || []).filter(c => !convoIds.has(c.id) && (c.who || c.said || '').trim());
      }
      return next;
    }));
    folioNotice(`${target === 'new' ? `Note made: “${made.title}”` : `Added to “${made.title || 'Untitled'}”`}${clearAfter ? ' · cleared from the log, linked on the day' : ''}`);
    onClose();
    if (open) update('ui', { ...state.ui, view:'notes', noteId:made.id, folderId:null });
  };

  const convos = (entry?.convos || []).filter(c => (c.who || c.said || '').trim());
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp wn-modal" role="dialog" aria-label="Make a note from the work log">
        <div className="wn-head">
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600 }}>Make a note</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>From what happened, what was said and what was decided.</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="wn-close">×</button>
        </div>
        <div className="wn-body scrollbar">
          <div className="wn-row" role="radiogroup" aria-label="Which days">
            <button type="button" role="radio" aria-checked={scope === 'day'} className={`cafe-chip${scope === 'day' ? ' sel' : ''}`} onClick={() => setScope('day')} disabled={!entry}>
              {workDayShort(date)}
            </button>
            <button type="button" role="radio" aria-checked={scope === 'week'} className={`cafe-chip${scope === 'week' ? ' sel' : ''}`} onClick={() => setScope('week')} disabled={weekDays.length < 1}>
              That week · {weekDays.length} day{weekDays.length !== 1 ? 's' : ''}
            </button>
          </div>

          <div className="wn-label">Include</div>
          <div className="wn-parts">
            {WORK_NOTE_PARTS.map(([k, label]) => (
              <label key={k} className={`wn-check${!has(k) ? ' off' : ''}`}>
                <input type="checkbox" checked={parts[k] && has(k)} disabled={!has(k)} onChange={e => setParts(p => ({ ...p, [k]:e.target.checked }))}/>
                <span>{label}</span>
              </label>
            ))}
          </div>
          {scope === 'day' && parts.convos && convos.length > 1 && (
            <div className="wn-convos">
              {convos.map(c => (
                <label key={c.id} className="wn-check">
                  <input type="checkbox" checked={convoIds.has(c.id)} onChange={e => setConvoIds(prev => { const n = new Set(prev); e.target.checked ? n.add(c.id) : n.delete(c.id); return n; })}/>
                  <span><b>{c.who || 'Someone'}</b>{c.said ? ` — ${c.said.split('\n')[0]}` : ''}</span>
                </label>
              ))}
            </div>
          )}

          <div className="wn-label">Where</div>
          <div className="wn-row" role="radiogroup" aria-label="Where it goes">
            <button type="button" role="radio" aria-checked={target === 'new'} className={`cafe-chip${target === 'new' ? ' sel' : ''}`} onClick={() => setTarget('new')}>New note</button>
            <button type="button" role="radio" aria-checked={target === 'append'} className={`cafe-chip${target === 'append' ? ' sel' : ''}`} onClick={() => setTarget('append')} disabled={!(state.notes || []).length}>Add to an existing note</button>
          </div>
          {target === 'new' ? (
            <div className="wn-fields">
              <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder={autoTitle} aria-label="Note title"/>
              <select className="input" value={folderId} onChange={e => setFolderId(e.target.value)} aria-label="Folder">
                <option value="">No folder</option>
                {folderOpts.map(f => <option key={f.id} value={f.id}>{'  '.repeat(f.depth)}{f.name}</option>)}
                <option value="__new">＋ New folder…</option>
              </select>
              {folderId === '__new' && <input className="input" value={newFolder} onChange={e => setNewFolder(e.target.value)} placeholder="Folder name, e.g. Knowledge base" aria-label="New folder name" autoFocus/>}
            </div>
          ) : (
            <div className="wn-fields">
              <input type="search" className="input" value={noteQ} onChange={e => setNoteQ(e.target.value)} placeholder="Find a note…" aria-label="Find a note"/>
              <div className="wn-notes" role="listbox" aria-label="Notes">
                {noteMatches.map(n => (
                  <button key={n.id} type="button" role="option" aria-selected={n.id === noteId} className={`wn-note${n.id === noteId ? ' sel' : ''}`} onClick={() => setNoteId(n.id)}>
                    <span>{n.emoji || '📝'}</span><span className="wn-note-t">{n.title || 'Untitled'}</span>
                    <span className="wn-note-d">{n.updated ? new Date(n.updated).toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : ''}</span>
                  </button>
                ))}
                {noteMatches.length === 0 && <div style={{ fontSize:12.5, color:'var(--text-muted)', padding:'8px 4px' }}>No notes match.</div>}
              </div>
              <div style={{ fontSize:11, color:'var(--text-muted)' }}>Added to the end, under the date — keep one note per topic and it builds up into a knowledge base.</div>
            </div>
          )}
          {tags.length > 0 && (
            <label className="wn-check" style={{ marginTop:2 }}>
              <input type="checkbox" checked={keepTags} onChange={e => setKeepTags(e.target.checked)}/>
              <span>Keep the tags {tags.join(' ')}</span>
            </label>
          )}

          <label className="wn-check">
            <input type="checkbox" checked={clearAfter} onChange={e => setClearAfter(e.target.checked)}/>
            <span>Clear {scope === 'week' ? 'these days' : 'the day'} afterwards — ready for new items, with a link to the note</span>
          </label>

          <div className="wn-label">Preview</div>
          <div className="wn-preview">{body ? <MarkdownView content={`${source}\n\n${body}`}/> : <span style={{ color:'var(--text-muted)', fontSize:12.5 }}>Nothing picked to go in.</span>}</div>
        </div>
        <div className="wn-foot">
          <button type="button" className="cafe-icon-btn" onClick={onClose}>Cancel</button>
          <span style={{ flex:1 }}/>
          <button type="button" className="cafe-icon-btn" onClick={() => make(false)} disabled={!canMake}>{target === 'new' ? 'Make note' : 'Add'}</button>
          <button type="button" className="btn-primary" onClick={() => make(true)} disabled={!canMake} style={{ opacity:canMake ? 1 : .5 }}>{target === 'new' ? 'Make & open' : 'Add & open'}</button>
        </div>
      </div>
    </div>
  );
}

/* Work log "Who": free text (a person, a meeting, "Standup (Sam, Priya)"),
   with suggestions from People for the name being typed — after a comma or an
   opening bracket too. Picking one fills that name in. */
function WhoInput({ value, onChange, state, label, placeholder }) {
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(0);
  const people = useMemo(() => peopleIndex(state), [state.people, state.meetings]);
  const m = String(value || '').match(/^(.*[,(;&]\s*|)([^,(;&]*)$/);
  const head = m ? m[1] : '', tail = (m ? m[2] : String(value || '')).trimStart();
  const q = tail.trim().toLowerCase();
  const sugg = focus && q ? people.filter(p => ((p.name || '').toLowerCase().includes(q) || (p.email || '').includes(q)) && personLabel(p).toLowerCase() !== q)
    .sort((a, b) => b.meetings - a.meetings || personLabel(a).localeCompare(personLabel(b))).slice(0, 5) : [];
  const pick = p => { onChange(head + personLabel(p)); setHi(0); };
  return (
    <div className="who-input">
      <input value={value} aria-label={label} placeholder={placeholder} autoComplete="off"
        onChange={e => { onChange(e.target.value); setHi(0); }}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onKeyDown={e => {
          if (!sugg.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(sugg.length - 1, h + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
          else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(sugg[hi]); }
          else if (e.key === 'Escape') setFocus(false);
        }}/>
      {sugg.length > 0 && (
        <div className="att-sugg who-sugg" role="listbox" aria-label="People">
          {sugg.map((p, i) => (
            <button key={p.id} type="button" role="option" aria-selected={i === hi} className={i === hi ? 'on' : undefined}
              onMouseDown={e => { e.preventDefault(); pick(p); }}>
              <span className="att-av">{(personLabel(p)[0] || '?').toUpperCase()}</span>
              <span className="att-name">{p.name || p.email}</span>
              {p.name && p.email && <span className="att-mail">{p.email}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* A task at a glance — opened from the Work log's Done list: when it was done,
   the focus it took, its notes (debriefs included) and subtasks. */
function TaskPeek({ task, onClose, onOpen }) {
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  if (!task) return null;
  const subs = task.subtasks || [], subsDone = subs.filter(x => x.done).length;
  const focus = task.focusAtDone ?? task.timeSpent ?? 0;
  const when = task.completedAt ? new Date(task.completedAt).toLocaleString('en-GB', { weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : null;
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp task-peek" role="dialog" aria-label={`Task: ${task.title}`}>
        <div className="wn-head">
          <div style={{ flex:1, minWidth:0 }}>
            <div className="task-peek-title">{task.done ? '✓ ' : ''}{task.title}</div>
            <div className="task-peek-meta">
              {task.done ? (when ? `Done ${when}` : 'Done') : 'Not done yet'}
              {task.archived ? ' · in the Archive' : ''}
              {focus > 0 ? ` · ${fmtStudy(focus)} focus` : ''}
              {task.pomDone ? ` · ${task.pomDone} session${task.pomDone !== 1 ? 's' : ''}` : ''}
              {task.priority && task.priority !== 'none' ? ` · ${task.priority} priority` : ''}
            </div>
            {(task.tags || []).length > 0 && (
              <div style={{ display:'flex', gap:4, flexWrap:'wrap', marginTop:6 }}>
                {task.tags.map(t => <span key={t} className="tag" style={{ background:`${tagColor(t)}18`, color:tagColor(t) }}>{t}</span>)}
              </div>
            )}
          </div>
          <button type="button" className="wn-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="wn-body scrollbar">
          {subs.length > 0 && (
            <>
              <div className="wn-label">Subtasks · {subsDone}/{subs.length}</div>
              <ul className="task-peek-subs">
                {subs.map(x => <li key={x.id} className={x.done ? 'done' : undefined}><span aria-hidden="true">{x.done ? '☑︎' : '☐'}</span>{x.title}</li>)}
              </ul>
            </>
          )}
          <div className="wn-label">Notes</div>
          {(task.taskNotes || '').trim()
            ? <div className="task-peek-notes"><MarkdownView content={task.taskNotes}/></div>
            : <div style={{ fontSize:13, color:'var(--text-muted)' }}>No notes on this task.</div>}
        </div>
        <div className="wn-foot">
          <span style={{ flex:1 }}/>
          <button type="button" className="cafe-icon-btn" onClick={onClose}>Close</button>
          {onOpen && <button type="button" className="btn-primary" onClick={onOpen}>Open in Tasks</button>}
        </div>
      </div>
    </div>
  );
}

function WorkLogView({ state, update, isMobile }) {
  const entries = state.worklog || [];
  const today = todayKey();
  const [date, setDate]     = useState(today);
  const [query, setQuery]   = useState('');
  const [tagFilter, setTag] = useState('');
  const [who, setWho]       = useState('');
  const [said, setSaid]     = useState('');
  const [noteFor, setNoteFor] = useState(null);
  const [peekTask, setPeekTask] = useState(null);   /* a ticked-off task opened from Done */
  const entry = entries.find(e => e.date === date) || null;
  const madeNotes = (entry?.noteIds || []).map(id => (state.notes || []).find(n => n.id === id)).filter(Boolean);
  const allTags = [...new Set([...(state.tags || []), ...entries.flatMap(e => e.tags || [])])];

  /* Edits create the day's entry on first change; a day emptied out again is removed. */
  const patch = p => update('worklog', prev => {
    const list = prev || [];
    const cur = list.find(e => e.date === date);
    const now = Date.now();
    if (!cur) return [{ id:uid() + uid(), date, done:[], happened:'', convos:[], decisions:'', blockers:'', followups:[], tags:[], created:now, updated:now, ...p }, ...list];
    return list.map(e => e === cur ? { ...e, ...p, updated:now } : e);
  });
  const set = key => val => patch({ [key]:val });
  const shiftDay = n => { const d = parseKey(date); d.setDate(d.getDate() + n); setDate(fmtKey(d)); };

  const doneToday = tasksDoneOn(state.tasks, date);
  const alreadyIn = new Set([...(entry?.done || []).map(d => d.taskId).filter(Boolean), ...(entry?.notedTaskIds || [])]);
  const pullable = doneToday.filter(t => !alreadyIn.has(t.id));
  const pullTasks = () => set('done')([...(entry?.done || []), ...pullable.map(t => ({ id:uid(), text:t.title, taskId:t.id }))]);
  const meetings = (state.meetings || []).filter(m => occursOnDay(m, parseKey(date))).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const addConvo = () => {
    if (!who.trim() && !said.trim()) return;
    set('convos')([...(entry?.convos || []), { id:uid(), who:who.trim(), said:said.trim() }]);
    setWho(''); setSaid('');
  };
  const makeTask = it => {
    const t = { id:uid(), title:it.text, done:false, priority:'medium', due:'', tags:['#work'], subtasks:[], created:Date.now(), updated:Date.now() };
    update('tasks', prev => [t, ...(prev || [])]);
    if (!(state.tags || []).includes('#work')) update('tags', prev => [...(prev || []), '#work']);
    set('followups')((entry?.followups || []).map(x => x.id === it.id ? { ...x, taskId:t.id } : x));
  };

  /* history */
  const q = query.trim().toLowerCase();
  const past = entries.filter(workDayLogged)
    .filter(e => !tagFilter || (e.tags || []).includes(tagFilter))
    .filter(e => !q || workSnippet(e).toLowerCase().includes(q) || (e.tags || []).some(t => t.toLowerCase().includes(q))
      || (e.noteIds || []).some(id => ((state.notes || []).find(n => n.id === id)?.title || '').toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const usedTags = [...new Set(entries.flatMap(e => e.tags || []))];
  const weekStart = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return fmtKey(d); })();
  const thisWeek = entries.filter(e => e.date >= weekStart && e.date <= today && workDayLogged(e));
  const stats = [
    { n:thisWeek.length, label:'Days logged this week' },
    { n:thisWeek.reduce((s, e) => s + (e.done || []).length, 0), label:'Things done this week' },
    { n:entries.reduce((s, e) => s + (e.followups || []).filter(f => !f.taskId).length, 0), label:'Open follow-ups' },
  ];
  const dayLabel = date === today ? 'Today' : date === fmtKey(new Date(Date.now() - 864e5)) ? 'Yesterday'
    : parseKey(date).toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' });
  const area = { width:'100%', boxSizing:'border-box', background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:10, color:'var(--text-primary)', fontFamily:'Manrope,sans-serif', fontSize:14, lineHeight:1.55, padding:'9px 12px', outline:'none', resize:'vertical' };

  const section = (title, hint, body) => (
    <div className="work-section">
      <div className="work-section-head"><span>{title}</span>{hint && <span className="work-hint">{hint}</span>}</div>
      {body}
    </div>
  );

  return (
    <div className="scrollbar cafe-scroll" style={{ flex:1, overflowY:'auto', overflowX:'hidden', padding:isMobile ? '20px 16px' : '32px 36px' }}>
      <div style={{ maxWidth:980, margin:'0 auto' }}>
        <JournalSwitch state={state} update={update} current="work"/>
        <CafeHero isMobile={isMobile}
          eyebrow={(() => { const n = entries.filter(workDayLogged).length; return <>{n} day{n !== 1 ? 's' : ''} logged</>; })()}
          title="Work log"
          subtitle="What you did, what happened, what was said."
          actions={<AmbienceButton/>}/>

        <div className="cafe-stats-row" style={{ gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))' }}>
          {stats.map(s => (
            <div key={s.label} className="card cafe-stat">
              <span style={{ fontFamily:'Fraunces,serif', fontSize:22, fontWeight:600, color:'var(--text-primary)', lineHeight:1.1 }}>{s.n}</span>
              <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)' }}>{s.label}</span>
            </div>
          ))}
        </div>

        <div className="card work-day">
          <div className="work-day-head">
            <button type="button" className="fc-mini" aria-label="Previous day" onClick={() => shiftDay(-1)}>‹</button>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontFamily:'Fraunces,serif', fontSize:20, fontWeight:600, color:'var(--text-primary)' }}>{dayLabel}</div>
              {entry?.updated && <div style={{ fontSize:11, color:'var(--text-muted)' }}>Saved · {new Date(entry.updated).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}</div>}
            </div>
            <DateField value={date} onChange={k => k && setDate(k)} allowClear={false}/>
            {date !== today && <button type="button" className="fc-mini" onClick={() => setDate(today)}>Today</button>}
            <button type="button" className="fc-mini" aria-label="Next day" onClick={() => shiftDay(1)} disabled={date >= today}>›</button>
            <button type="button" className="fc-mini wn-open" onClick={() => setNoteFor(date)} disabled={workEntryEmpty(entry)}
              title={workEntryEmpty(entry) ? 'Log something first' : 'Turn this day into a note, or add it to a knowledge-base note'}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6M9 15h6"/></svg>
              Make a note
            </button>
          </div>
          {madeNotes.length > 0 && (
            <div className="wn-made" aria-label="Notes from this day">
              <span className="work-section-head" style={{ width:'100%' }}><span>Notes from this day</span><span className="work-hint">What you moved into notes</span></span>
              {madeNotes.map(n => (
                <button key={n.id} type="button" className="wn-link" onClick={() => update('ui', { ...state.ui, view:'notes', noteId:n.id, folderId:null })}>
                  <span aria-hidden="true">{n.emoji || '📝'}</span>
                  <span className="wn-link-t">{n.title || 'Untitled'}</span>
                  <span className="wn-link-go" aria-hidden="true">Open →</span>
                </button>
              ))}
            </div>
          )}

          {section('Done', pullable.length ? null : (doneToday.length ? 'Tasks ticked off are in' : null), <>
            {pullable.length > 0 && (
              <button type="button" className="work-pull" onClick={pullTasks}>
                + Add {pullable.length} task{pullable.length !== 1 ? 's' : ''} you ticked off {date === today ? 'today' : 'that day'}
                <span>{pullable.slice(0, 3).map(t => t.title).join(' · ')}{pullable.length > 3 ? ' …' : ''}</span>
              </button>
            )}
            <WorkList items={entry?.done} onChange={set('done')} placeholder="Something you did — or paste a list"
              renderExtra={it => it.taskId && (state.tasks || []).some(t => t.id === it.taskId) && (
                <button type="button" className="fc-mini work-open-task" onClick={() => setPeekTask(it.taskId)} aria-label={`Open the task “${it.text}”`} title="See the task — notes, subtasks, focus time">
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
                  Task
                </button>
              )}/>
          </>)}

          {section('What happened', null,
            <textarea aria-label="What happened" rows={3} style={area} value={entry?.happened || ''} onChange={e => set('happened')(e.target.value)}
              placeholder="How the day went, what came up, anything worth remembering."/>)}

          {section('Conversations', 'Who said what', <>
            {meetings.length > 0 && (
              <div className="work-meetings">
                <span className="work-hint">Meetings {date === today ? 'today' : 'that day'}:</span>
                {meetings.map(m => (
                  <button key={m.id} type="button" className="fc-mini" onClick={() => { setWho(m.title + (m.attendees ? ` (${m.attendees})` : '')); }}>
                    {m.time} {m.title}
                  </button>
                ))}
              </div>
            )}
            {(entry?.convos || []).map(c => (
              <div key={c.id} className="work-convo">
                <WhoInput value={c.who} label="Who" placeholder="Who" state={state} onChange={v => set('convos')(entry.convos.map(x => x.id === c.id ? { ...x, who:v } : x))}/>
                <textarea value={c.said} aria-label="What was said" placeholder="What was said" rows={Math.min(6, Math.max(1, (c.said || '').split('\n').length))}
                  onChange={e => set('convos')(entry.convos.map(x => x.id === c.id ? { ...x, said:e.target.value } : x))}/>
                <button type="button" className="work-x" aria-label="Remove conversation" onClick={() => set('convos')(entry.convos.filter(x => x.id !== c.id))}>×</button>
              </div>
            ))}
            <div className="work-convo new">
              <WhoInput value={who} label="New conversation: who" placeholder="Who (person, meeting)" state={state} onChange={setWho}/>
              <textarea value={said} aria-label="New conversation: what was said" placeholder="What was said" rows={1}
                onChange={e => setSaid(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); addConvo(); } }}/>
              <button type="button" className="fc-mini" onClick={addConvo} disabled={!who.trim() && !said.trim()}>Add</button>
            </div>
          </>)}

          <div className="work-two">
            {section('Decisions', null,
              <textarea aria-label="Decisions" rows={2} style={area} value={entry?.decisions || ''} onChange={e => set('decisions')(e.target.value)} placeholder="What was agreed or decided."/>)}
            {section('Blockers', null,
              <textarea aria-label="Blockers" rows={2} style={area} value={entry?.blockers || ''} onChange={e => set('blockers')(e.target.value)} placeholder="What's in the way."/>)}
          </div>

          {section('Follow-ups', 'Turn any into a task', (
            <WorkList items={entry?.followups} onChange={set('followups')} placeholder="Something to follow up on"
              renderExtra={it => it.taskId
                ? <span className="work-task-made">In Tasks ✓</span>
                : <button type="button" className="fc-mini" onClick={() => makeTask(it)} disabled={!it.text.trim()}>Make task</button>}/>
          ))}

          {section('Tags', null, <JournalEntryTags tags={entry?.tags || []} onChange={set('tags')} allTags={allTags}/>)}
        </div>
        {noteFor && <WorkNoteModal state={state} update={update} date={noteFor} onClose={() => setNoteFor(null)}/>}
        {peekTask && <TaskPeek task={(state.tasks || []).find(t => t.id === peekTask)} onClose={() => setPeekTask(null)}
          onOpen={() => { setPeekTask(null); update('ui', { ...state.ui, view:'tasks', taskFocus:peekTask }); }}/>}

        <ShelfLabel action={past.length ? <span style={{ fontSize:11, opacity:.75 }}>{past.length} day{past.length !== 1 ? 's' : ''}</span> : null}>Earlier days</ShelfLabel>
        <div className="card" style={{ padding:'12px 14px', marginBottom:14, display:'flex', flexDirection:'column', gap:10 }}>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the work log…" aria-label="Search the work log" className="lesson-search" style={{ marginBottom:0 }}/>
          {usedTags.length > 0 && (
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              <button type="button" className={`pill${!tagFilter ? ' active' : ''}`} onClick={() => setTag('')}>All</button>
              {usedTags.map(t => (
                <button key={t} type="button" className="pill" style={{ color:tagColor(t), ...(tagFilter === t ? { background:`${tagColor(t)}22` } : {}) }} onClick={() => setTag(tagFilter === t ? '' : t)}>{t}</button>
              ))}
            </div>
          )}
        </div>
        {past.length === 0 ? (
          <div className="card" style={{ padding:'20px', fontSize:13, color:'var(--text-secondary)', marginBottom:30 }}>
            {entries.some(workDayLogged) ? 'Nothing matches.' : 'Your logged days will show here.'}
          </div>
        ) : (
          <div className="work-history">
            {past.map(e => (
              <button key={e.id} type="button" className={`card work-past${e.date === date ? ' sel' : ''}`} onClick={() => { setDate(e.date); try { document.querySelector('.work-day')?.scrollIntoView({ behavior:'smooth', block:'start' }); } catch {} }}>
                <div style={{ display:'flex', justifyContent:'space-between', gap:8, alignItems:'baseline' }}>
                  <span style={{ fontFamily:'Fraunces,serif', fontWeight:600, fontSize:15, color:'var(--text-primary)' }}>
                    {parseKey(e.date).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:e.date.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined })}
                  </span>
                  <span style={{ fontSize:11, color:'var(--text-secondary)', whiteSpace:'nowrap' }}>
                    {[(e.done || []).length || !(e.noteIds || []).length ? `${(e.done || []).length} done` : '',
                      (e.convos || []).length ? `${e.convos.length} convo${e.convos.length !== 1 ? 's' : ''}` : '',
                      (e.noteIds || []).length ? `${e.noteIds.length} note${e.noteIds.length !== 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}
                  </span>
                </div>
                {(workSnippet(e) || !(e.noteIds || []).length) && <div className="work-past-text">{workSnippet(e) || '—'}</div>}
                {(() => { const ns = (e.noteIds || []).map(id => (state.notes || []).find(n => n.id === id)).filter(Boolean); return ns.length > 0 && (
                  <div className="work-past-notes">{ns.map(n => <span key={n.id}>{n.emoji || '📝'} {n.title || 'Untitled'}</span>)}</div>
                ); })()}
                {(e.tags || []).length > 0 && (
                  <div style={{ display:'flex', gap:4, flexWrap:'wrap', marginTop:6 }}>
                    {e.tags.map(t => <span key={t} className="tag" style={{ background:`${tagColor(t)}18`, color:tagColor(t) }}>{t}</span>)}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function JournalView({ state, update, isMobile }) {
  const entries = state.journal || [];
  const [composerText, setComposerText]   = useState('');
  const [composerMood, setComposerMood]   = useState(null);
  const [composerTags, setComposerTags]   = useState([]);
  const [composerInk, setComposerInk]     = useState(null);   /* handwriting for the entry being written */
  const [posting, setPosting]             = useState(false);
  const [usePrompt, setUsePrompt]         = useState(false);
  /* Today's running entry: check-ins and the end-of-day wrap-up go into one
     entry per day. Each adds its section and opens the entry, cursor ready. */
  const dayEntry = entries.find(e => e.date === todayKey() && e.day) || null;
  const [focusEnd, setFocusEnd] = useState(0);
  const addToToday = (section, tags = []) => {
    const now = Date.now();
    if (dayEntry && editingId === dayEntry.id) {   /* already open: add below what's being written */
      const text = `${editText.trimEnd()}\n\n${section}`, tg = [...new Set([...editTags, ...tags])];
      setEditText(text); setEditTags(tg);
      update('journal', prev => (prev || []).map(x => x.id === dayEntry.id ? { ...x, body:text, tags:tg, updated:now } : x));
    } else {
      const target = dayEntry
        ? { ...dayEntry, body:`${(dayEntry.body || '').trimEnd()}\n\n${section}`, tags:[...new Set([...(dayEntry.tags || []), ...tags])], updated:now }
        : { id:uid(), date:todayKey(), created:now, updated:now, body:section, prompt:null, mood:null, tags:['#day', ...tags], day:true };
      update('journal', prev => dayEntry ? (prev || []).map(x => x.id === target.id ? target : x) : [target, ...(prev || [])]);
      setViewDate(todayKey()); setSearch(''); setTagFilter('');
      startEdit(target);
    }
    setFocusEnd(n => n + 1);
  };
  const checkIn = () => addToToday(checkInTemplate());
  const insertEndOfDay = () => addToToday(`**End of day · ${hhmmNow()}**\n${endOfDayTemplate(state)}`, ['#endofday']);
  const checkIns = dayEntry ? ((dayEntry.body || '').match(CHECKIN_RE) || []).length : 0;
  const [editingId, setEditingId]         = useState(null);
  const [editText, setEditText]           = useState('');
  const [editMood, setEditMood]           = useState(null);
  const [editTags, setEditTags]           = useState([]);
  const [search, setSearch]               = useState(() => state.ui.filterTag || '');
  const [tagFilter, setTagFilter]         = useState('');
  const [timeRange, setTimeRange]         = useState('all');
  /* Handed over from the Tags view — journal search already matches tags, so
     the tag becomes the query. Cleared once consumed. */
  useEffect(() => {
    if (!state.ui.filterTag) return;
    setSearch(state.ui.filterTag);
    update('ui', { ...state.ui, filterTag:'' });
  }, [state.ui.filterTag]);
  /* Which Monday–Sunday week the feed shows. Defaults to the week containing
     today, so a fresh week starts empty and fills in day by day — browsing
     history via JournalWeekNav moves this without touching "today" itself. */
  const [viewDate, setViewDate]           = useState(todayKey());

  const streak   = useMemo(() => computeStreak(entries), [entries]);
  const prompt   = useMemo(() => dailyPrompt(), []);
  const usedPromptToday = useMemo(() => entries.some(e => e.date === todayKey() && e.prompt != null), [entries]);
  const onThisDay = useMemo(() => entriesOnThisDay(entries), [entries]);
  /* Every tag ever used on a journal entry, most-used first, so a tag you
     reach for constantly (#gratitude…) sits at the top of the suggestion list
     — see JournalEntryTags. Built from the whole history, not the currently
     viewed week, so it doesn't thin out to nothing right after a new week starts. */
  const { allJournalTags, journalTagCounts } = useMemo(() => {
    const counts = {};
    entries.forEach(e => (e.tags||[]).forEach(t => { counts[t] = (counts[t]||0) + 1; }));
    const sorted = Object.keys(counts).sort((a,b) => counts[b]-counts[a] || a.localeCompare(b));
    return { allJournalTags: sorted, journalTagCounts: new Map(sorted.map(t=>[t, counts[t]])) };
  }, [entries]);

  const getTimeCutoff = range => {
    const now = new Date();
    if (range === 'week') {
      const d = new Date(now);
      const day = d.getDay();
      d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
      return fmtKey(d);
    }
    if (range === 'month') return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
    if (range === '3months') { const d = new Date(now); d.setMonth(d.getMonth()-3); return fmtKey(d); }
    return null;
  };
  const { startKey: weekStart, endKey: weekEnd } = useMemo(() => weekRangeKeys(viewDate), [viewDate]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const isFiltering = q || tagFilter;
    let visible = isFiltering
      ? entries.filter(e => {
          const textMatch = !q || (e.body||'').toLowerCase().includes(q) || (e.prompt||'').toLowerCase().includes(q)
            || (e.inks||[]).some(k => (k.text||'').toLowerCase().includes(q));
          const tagMatch  = !tagFilter || (e.tags||[]).includes(tagFilter);
          return textMatch && tagMatch;
        })
      : entries.filter(e => e.date >= weekStart && e.date <= weekEnd);
    /* Time range only applies when filtering by text */
    if (q && timeRange !== 'all') {
      const cutoff = getTimeCutoff(timeRange);
      if (cutoff) visible = visible.filter(e => (e.date||'') >= cutoff);
    }
    const today = todayKey();
    const yesterday = fmtKey(new Date(Date.now() - 86400000));
    const byKey = {};
    [...visible].sort((a,b)=>(b.created||0)-(a.created||0)).forEach(e => {
      const key = e.date || '0000-00-00';
      const label = key === today ? 'Today' : key === yesterday ? 'Yesterday' : parseKey(key).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',year:'numeric'});
      if (!byKey[key]) byKey[key] = { label, items: [] };
      byKey[key].items.push(e);
    });
    return Object.entries(byKey).sort(([a],[b])=>b.localeCompare(a)).map(([,v])=>v);
  }, [entries, search, tagFilter, timeRange, weekStart, weekEnd]);

  const inkHasContent = k => !!k && ((k.strokes || []).length > 0 || !!(k.text || '').trim());
  const canPost = !!composerText.trim() || inkHasContent(composerInk);
  const addEntry = async () => {
    if (!canPost || posting) return;
    let inks = [];
    if (inkHasContent(composerInk)) {
      setPosting(true);
      const stored = await storeInkStrokes(composerInk.strokes || []);
      setPosting(false);
      inks = [{ ...composerInk, ...stored, updated:Date.now() }];
    }
    const entry = { id:uid(), date:todayKey(), created:Date.now(), updated:Date.now(), body:composerText.trim(), prompt:usePrompt?prompt:null, mood:composerMood, tags:composerTags, ...(inks.length ? { inks } : {}) };
    update('journal', prev => [entry, ...(prev || [])]);
    setComposerText(''); setComposerMood(null); setUsePrompt(false); setComposerInk(null);
    /* A new entry is always dated today — jump the view back to this week so
       it's actually visible, rather than landing silently in a week you're
       not looking at because you were browsing old entries when you wrote it. */
    setViewDate(todayKey());
  };
  const startEdit = e => { setEditingId(e.id); setEditText(e.body); setEditMood(e.mood); setEditTags(e.tags||[]); };
  /* after a check-in: the open entry's box, cursor at the end, in view */
  useEffect(() => {
    if (!focusEnd) return;
    const el = document.querySelector('textarea.je-edit'); if (!el) return;
    /* start typing where the new section begins: after its "Thinking: ", or
       under End of day's first question */
    const v = el.value, ti = v.lastIndexOf('\nThinking: '), ei = v.lastIndexOf('**End of day · ');
    const fi = v.lastIndexOf('**How did today feel?**\n');
    const pos = ti > ei ? ti + '\nThinking: '.length : fi > ei && ei >= 0 ? fi + '**How did today feel?**\n'.length : v.length;
    el.focus(); el.selectionStart = el.selectionEnd = pos;
    el.scrollIntoView({ block:'center' });
  }, [focusEnd]);
  /* mood on the day entry: each pick is logged with its time (a change within
     10 minutes corrects the last one), and an empty "Feeling:" in the current
     check-in is filled in */
  const setDayMood = id => {
    if (!dayEntry || editingId !== dayEntry.id) { setEditMood(id); return; }
    /* clicking the current mood again is "still feeling this" — logged too */
    if (!id) id = editMood; if (!id) return;
    setEditMood(id);
    const now = Date.now(), m = moodById(id);
    const v = editText, fi = v.lastIndexOf('\nFeeling: ');
    let text = v;
    if (fi >= 0) { const lineEnd = v.indexOf('\n', fi + 1); const rest = (lineEnd < 0 ? v.slice(fi + 10) : v.slice(fi + 10, lineEnd)).trim();
      if (!rest) text = v.slice(0, fi + 10) + `${m.label} ${m.emoji}` + (lineEnd < 0 ? '' : v.slice(lineEnd)); }
    if (text !== v) setEditText(text);
    update('journal', prev => (prev || []).map(x => {
      if (x.id !== dayEntry.id) return x;
      const moods = [...(x.moods || [])], last = moods[moods.length - 1];
      if (last && now - last.at < 10 * 60000) moods[moods.length - 1] = { at:last.at, mood:id };
      else moods.push({ at:now, mood:id });
      return { ...x, mood:id, moods, body:text, updated:now };
    }));
  };
  /* the day's entry saves as you type — it's filled in a bit at a time */
  const editDayText = v => {
    setEditText(v);
    if (dayEntry && editingId === dayEntry.id) update('journal', prev => (prev || []).map(x => x.id === dayEntry.id ? { ...x, body:v, updated:Date.now() } : x));
  };
  const saveEdit = () => {
    update('journal', entries.map(e=>e.id===editingId?{...e,body:editText.trim(),mood:editMood,tags:editTags,updated:Date.now()}:e));
    setEditingId(null);
  };
  const deleteEntry = id => {
    for (const k of entries.find(e => e.id === id)?.inks || []) if (k.key) Files.remove(k.key);
    update('journal', entries.filter(e=>e.id!==id));
    update('journalDeleted', [...(state.journalDeleted||[]), { id, deletedAt: Date.now() }]);
  };

  const cardLabel = { fontSize:11,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',marginBottom:10 };

  return (
    <div className="scrollbar cafe-scroll" style={{flex:1,overflowY:'auto',overflowX:'hidden',padding:isMobile?'20px 16px':'32px 36px'}}>
      <div style={{maxWidth:900,margin:'0 auto'}}>
      <JournalSwitch state={state} update={update} current="journal"/>
      <CafeHero isMobile={isMobile}
        eyebrow={<><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span>{entries.length} {entries.length===1?'entry':'entries'}{streak?` · ${streak}-day streak`:''}</span></>}
        title="Journal"
        subtitle="A quiet page for your thoughts."
        actions={<AmbienceButton/>}/>

      {/* insight cards */}
      <div style={{display:'grid',gridTemplateColumns:isMobile?'1fr':'repeat(3,1fr)',gap:14,maxWidth:900,marginBottom:22}}>
        <div className="card" style={{padding:'16px 18px'}}>
          <div style={{...cardLabel,color:'var(--warning)'}}>Streak</div>
          <div style={{fontSize:26,fontWeight:700,fontFamily:'Fraunces,serif'}}>{streak} {streak===1?'day':'days'}</div>
        </div>
        <div className="card" style={{padding:'16px 18px',gridColumn:isMobile?'auto':'span 2'}}>
          <div style={{...cardLabel,color:'var(--accent)'}}>Today's prompt</div>
          <div style={{fontSize:13.5,color:'var(--text-tertiary)',lineHeight:1.5}}>{prompt}</div>
        </div>
      </div>

      {onThisDay.length > 0 && (
        <div className="card" style={{padding:'16px 18px',maxWidth:900,marginBottom:22}}>
          <div style={{...cardLabel,color:'var(--success)'}}>On this day</div>
          {onThisDay.map(e=>(
            <div key={e.id} style={{padding:'8px 0',borderBottom:'1px solid var(--border)'}}>
              <div style={{fontSize:11.5,color:'var(--text-secondary)',marginBottom:3}}>{e.yearsAgo} year{e.yearsAgo!==1?'s':''} ago</div>
              <div style={{fontSize:13,color:'var(--text-quaternary)',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{e.body}</div>
            </div>
          ))}
        </div>
      )}

      {/* composer */}
      <div className="card" style={{padding:'16px 18px',maxWidth:900,marginBottom:26,display:'flex',flexDirection:'column',gap:12}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
          <span style={{fontSize:11.5,color:'var(--text-muted)'}}>{usePrompt ? "Replying to today's prompt" : 'Writing freely'}</span>
          {!usedPromptToday && (
            <span onClick={()=>setUsePrompt(v=>!v)} style={{fontSize:11.5,color:'var(--accent)',cursor:'pointer',userSelect:'none'}}>
              {usePrompt ? 'Skip prompt' : "Use today's prompt"}
            </span>
          )}
        </div>
        {/* End of day — today at a glance from Folio, then the reflection; lit up from 5pm until it's written */}
        {(() => {
          const evening = new Date().getHours() >= 17 && !entries.some(e => e.date === todayKey() && (e.tags || []).includes('#endofday'));
          return (
            <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
              <span style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginRight:2}}>Today</span>
              <button type="button" className="eod-btn checkin" onClick={checkIn}
                title="Add a check-in to today's entry: what you're thinking, doing and feeling right now">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
                {dayPart()} check-in
              </button>
              <button type="button" className={`eod-btn${evening ? ' lit' : ''}`} onClick={insertEndOfDay}
                title="Write about your day: what you got done (filled in), how it felt, what went well and what was hard, gratitude and tomorrow's top 3">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
                End of day
              </button>
              <span style={{fontSize:11.5,color:'var(--text-secondary)'}}>
                {evening ? 'How did today go? · ' : ''}{dayEntry ? `Adds to today's entry · ${checkIns} check-in${checkIns !== 1 ? 's' : ''} so far` : 'Starts one entry for today that you keep adding to'}
              </span>
            </div>
          );
        })()}
        <textarea value={composerText} onChange={e=>setComposerText(e.target.value)}
          placeholder={usePrompt ? prompt : "Write whatever's on your mind…"} rows={Math.min(14, Math.max(3, composerText.split('\n').length + 1))}
          style={{background:'transparent',border:'none',outline:'none',resize:'vertical',fontFamily:'Manrope,sans-serif',fontSize:14,color:'var(--text-primary)',lineHeight:1.6,width:'100%'}}/>
        {composerInk && (
          <InkBlock key={composerInk.id} ink={composerInk} draft startEditing
            onChange={patch => setComposerInk(k => k ? { ...k, ...patch } : k)}
            onRemove={() => { if (!(composerInk.strokes || []).length || confirm('Remove this handwriting?')) setComposerInk(null); }}/>
        )}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:10}}>
          <div style={{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>
            <MoodPicker value={composerMood} onChange={setComposerMood}/>
            <JournalEntryTags tags={composerTags} onChange={setComposerTags} allTags={allJournalTags}/>
            {!composerInk && (
              <button type="button" className="cafe-chip" onClick={() => setComposerInk(newInk())} aria-label="Add handwriting"
                title="Write with your Apple Pencil and keep it as handwriting (Scribble only converts in text boxes)">✍︎ Handwrite</button>
            )}
          </div>
          <button className="btn-primary" onClick={addEntry} disabled={!canPost || posting}
            style={{opacity:canPost?1:.5}}>{posting ? 'Saving…' : 'Save entry'}</button>
        </div>
      </div>

      {/* tag filter + search + time range, on one card */}
      <div className="card" style={{maxWidth:900,marginBottom:18,display:'flex',flexDirection:'column',gap:10,padding:'12px 14px'}}>
        {allJournalTags.length > 0 && (
          <TagFilterBar tags={allJournalTags} counts={journalTagCounts} value={tagFilter} onChange={setTagFilter}/>
        )}
        <input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search entries by text…"/>
        {search.trim() && (
          <div style={{display:'flex',gap:5,flexWrap:'wrap'}}>
            {[['all','All time'],['week','This week'],['month','This month'],['3months','3 months']].map(([val,label])=>(
              <button key={val} onClick={()=>setTimeRange(val)}
                style={{fontSize:11,padding:'4px 11px',borderRadius:99,border:`1px solid ${timeRange===val?'var(--accent)':'var(--border-strong)'}`,background:timeRange===val?'var(--accent)':'transparent',color:timeRange===val?'#fff':'var(--text-secondary)',cursor:'pointer',fontFamily:'Manrope,sans-serif',transition:'all 100ms'}}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* week navigator */}
      {!search.trim() && !tagFilter && <JournalWeekNav viewDate={viewDate} onChange={setViewDate}/>}

      {/* entries feed */}
      {grouped.map(({label,items})=>(
        <div key={label} style={{marginBottom:22,maxWidth:900}}>
          <ShelfLabel>{label}</ShelfLabel>
          {items.map(e=>{
            const mood = moodById(e.mood);
            const isEditing = editingId===e.id;
            return (
              <div key={e.id} className="card" style={{padding:'16px 18px',marginBottom:10,position:'relative'}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  {e.day && <span className="day-entry-badge">Day entry</span>}
                  {e.day && (e.moods || []).length > 1 && !isEditing ? <MoodTrail moods={e.moods} compact/>
                    : mood && <span title={mood.label} style={{fontSize:16}}>{mood.emoji}</span>}
                  <span style={{fontSize:11.5,color:'var(--text-muted)'}}>{new Date(e.created).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</span>
                  <div style={{flex:1}}/>
                  {!isEditing && (<>
                    <button className="del-btn" onClick={()=>startEdit(e)} title="Edit">
                      <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button className="del-btn" onClick={()=>deleteEntry(e.id)} title="Delete">
                      <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    </button>
                  </>)}
                </div>
                {e.prompt && !isEditing && (
                  <div style={{fontSize:13.5,fontFamily:'Fraunces,serif',fontStyle:'italic',color:'var(--text-secondary)',marginBottom:8}}>{e.prompt}</div>
                )}
                {isEditing ? (
                  <div style={{display:'flex',flexDirection:'column',gap:10}}>
                    <textarea className="je-edit" value={editText} onChange={ev=>editDayText(ev.target.value)} rows={Math.min(28, Math.max(5, editText.split('\n').length + 1))}
                      style={{background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:8,padding:10,outline:'none',fontFamily:'Manrope,sans-serif',fontSize:14,color:'var(--text-primary)',lineHeight:1.6,width:'100%',resize:'vertical'}}/>
                    <div style={{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>
                      {e.day && <span className="mood-now">How are you feeling now?</span>}
                      <MoodPicker value={editMood} onChange={setDayMood}/>
                      <JournalEntryTags tags={editTags} onChange={setEditTags} allTags={allJournalTags}/>
                    </div>
                    {e.day && <MoodTrail moods={e.moods}/>}
                    <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
                      {!e.day && <button className="btn-ghost" onClick={()=>setEditingId(null)}>Cancel</button>}
                      <button className="btn-primary" onClick={saveEdit}>{e.day ? 'Done' : 'Save'}</button>
                    </div>
                  </div>
                ) : (<>
                  {e.body && <MarkdownView content={e.body}/>}
                  {(e.inks||[]).map(ink => (
                    <InkBlock key={ink.id} ink={ink}
                      onChange={patch => update('journal', prev => (prev||[]).map(x => x.id !== e.id ? x
                        : { ...x, inks:(x.inks||[]).map(k => k.id === ink.id ? { ...k, ...patch } : k), updated:Date.now() }))}
                      onRemove={() => {
                        if (!confirm('Remove this handwriting?')) return;
                        if (ink.key) Files.remove(ink.key);
                        update('journal', prev => (prev||[]).map(x => x.id !== e.id ? x : { ...x, inks:(x.inks||[]).filter(k => k.id !== ink.id), updated:Date.now() }));
                      }}/>
                  ))}
                  {e.tags?.length>0 && (
                    <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
                      {e.tags.map(t=>(
                        <span key={t} className="tag" onClick={()=>setTagFilter(tagFilter===t?'':t)}
                          style={{background:`${tagColor(t)}18`,color:tagColor(t),cursor:'pointer',outline:tagFilter===t?`1px solid ${tagColor(t)}`:'none'}}>
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </>)}
              </div>
            );
          })}
        </div>
      ))}
      {entries.length===0 && (
        <div className="card" style={{color:'var(--text-secondary)',fontSize:13,padding:'18px 20px'}}>No entries yet — write your first one above.</div>
      )}
      {entries.length>0 && grouped.length===0 && (search.trim()||tagFilter) && (
        <div className="card" style={{color:'var(--text-secondary)',fontSize:13,padding:'18px 20px'}}>
          No entries match{search.trim()?` "${search}"`:''}
          {tagFilter ? ` tagged ${tagFilter}` : ''}
          {search.trim() && timeRange!=='all' ? ` in this time range` : ''}.
        </div>
      )}
      {/* Week has entries elsewhere but none in the currently viewed range —
          this is the expected state right after a new week starts, not an
          error, so it reads as a plain status rather than a dead end. */}
      {entries.length>0 && grouped.length===0 && !search.trim() && (
        <div className="card" style={{color:'var(--text-secondary)',fontSize:13,padding:'18px 20px'}}>
          {weekLabel(weekStart,weekEnd)==='This week' ? 'No entries yet this week.' : `No entries for ${weekLabel(weekStart,weekEnd)}.`}
        </div>
      )}
      </div>
    </div>
  );
}

/* ── SyncIconBtn ── */
function SyncIconBtn({ onClick, syncStatus }) {
  const dotColor =
    syncStatus==='synced'  ? 'var(--success)' :
    syncStatus==='saving'  ? 'var(--warning)' :
    syncStatus==='syncing' ? 'var(--accent)' :
    syncStatus==='offline' ? 'var(--danger)' :
    syncStatus==='unauth'  ? 'var(--warning)' : null;
  const spinning = syncStatus==='syncing' || syncStatus==='saving';
  const label =
    syncStatus==='synced'  ? 'Synced — click to pull latest' :
    syncStatus==='syncing' ? 'Syncing…' :
    syncStatus==='saving'  ? 'Saving…' :
    syncStatus==='offline' ? 'Offline — click to retry' :
    syncStatus==='unauth'  ? 'Auth error — click to reconnect' : 'Set up sync';
  return (
    <button onClick={onClick} title={label}
      style={{background:'linear-gradient(135deg,var(--accent),var(--accent-strong))',border:'none',borderRadius:7,cursor:'pointer',width:28,height:28,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,position:'relative',boxShadow:'0 4px 10px rgba(99,102,241,.35)',transition:'box-shadow 120ms'}}
      onMouseEnter={e=>e.currentTarget.style.boxShadow='0 4px 16px rgba(99,102,241,.6)'}
      onMouseLeave={e=>e.currentTarget.style.boxShadow='0 4px 10px rgba(99,102,241,.35)'}>
      <svg style={{width:13,height:13,animation:spinning?'spin 0.8s linear infinite':'none'}} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
        <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
      </svg>
      {dotColor && <span style={{position:'absolute',top:-3,right:-3,width:8,height:8,borderRadius:99,background:dotColor,border:'2px solid var(--bg-sidebar)'}}/>}
    </button>
  );
}
/* ── InstallBanner ── */
function InstallBanner() {
  const [prompt, setPrompt] = useState(window._installPrompt || null);

  useEffect(() => {
    const onReady = () => setPrompt(window._installPrompt);
    const onDone  = () => setPrompt(null);
    window.addEventListener('installpromptready', onReady);
    window.addEventListener('appinstalled_done', onDone);
    return () => {
      window.removeEventListener('installpromptready', onReady);
      window.removeEventListener('appinstalled_done', onDone);
    };
  }, []);

  if (!prompt) return null;

  const install = async () => {
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setPrompt(null);
  };

  return (
    <div style={{
      position:'fixed',top:0,left:0,right:0,zIndex:110,
      background:'var(--bg-sidebar)',borderBottom:'1px solid var(--border)',
      padding:'10px 16px',
      display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,
      boxShadow:'var(--shadow-3)',
    }}>
      <div style={{display:'flex',alignItems:'center',gap:10,minWidth:0}}>
        <img src="/folio-icon.svg" alt="" style={{width:28,height:28,borderRadius:7,flexShrink:0}}/>
        <div style={{minWidth:0}}>
          <div style={{fontSize:12,fontWeight:600,color:'var(--text-primary)'}}>Add to Home Screen</div>
          <div style={{fontSize:10,color:'var(--text-secondary)'}}>Install Folio for offline access</div>
        </div>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
        <button onClick={()=>setPrompt(null)} className="btn-ghost" style={{fontSize:10,padding:'5px 10px'}}>Not now</button>
        <button onClick={install} className="btn-primary" style={{fontSize:11,padding:'6px 14px'}}>Install</button>
      </div>
    </div>
  );
}

/* ── Sidebar ── */
/* ── Navigation: six sections, the rest inside them ──
   Today holds Tags (they span notes, tasks and the journal); Notes holds Folders; Journal holds Personal and the Work log; Study
   holds the Handwriting lab. Settings sits at the foot. Journal reopens on the
   side you were last on, Personal or Work log (per device). */
const NAV_SECTIONS = [
  { id:'today',    label:'Today',    icon:'today',   views:['today', 'tags'], subs:[['today', 'Today'], ['tags', 'Tags']] },
  { id:'tasks',    label:'Tasks',    icon:'tasks',   views:['tasks'] },
  { id:'calendar', label:'Calendar', icon:'cal',     views:['calendar'] },
  { id:'notes',    label:'Notes',    icon:'notes',   views:['notes', 'folders'], subs:[['notes', 'All notes'], ['folders', 'Folders']] },
  { id:'journal',  label:'Journal',  icon:'journal', views:['journal', 'work'], subs:[['journal', 'Personal'], ['work', 'Work log']], remember:true },
  { id:'student',  label:'Study',    icon:'student', views:['student', 'ink'], subs:[['student', 'Courses'], ['ink', 'Handwriting lab']] },
];
const NAV_LAST_KEY = 'folio_nav_last';
const sectionOf = view => NAV_SECTIONS.find(s => s.views.includes(view)) || null;
const navLast = () => { try { return JSON.parse(localStorage.getItem(NAV_LAST_KEY) || '{}') || {}; } catch { return {}; } };
const rememberNav = view => { const s = sectionOf(view); if (!s || !s.remember) return; try { localStorage.setItem(NAV_LAST_KEY, JSON.stringify({ ...navLast(), [s.id]:view })); } catch {} };
/* where tapping a section goes: the page you were last on in it */
const sectionTarget = (sec, current) => sec.views.includes(current) ? sec.views[0] : (sec.remember && sec.views.includes(navLast()[sec.id]) ? navLast()[sec.id] : sec.views[0]);

function Sidebar({ state, update, syncStatus, onSync, collapsed, onToggle }) {
  const { view } = state.ui;
  const recent = [...state.notes].sort((a,b)=>b.updated-a.updated).slice(0,5);
  const folders = state.folders || [];
  const [addingRootFolder, setAddingRootFolder] = useState(false);
  const [addingSubId, setAddingSubId] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameVal, setRenameVal] = useState('');
  const [hoveredFolder, setHoveredFolder] = useState(null);
  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [pickerOpenId, setPickerOpenId] = useState(null);

  const folderTree = useMemo(() => buildFolderTree(folders), [folders]);

  /* Note counts per folder ID (direct only; descendants accumulated at render) */
  const noteCounts = useMemo(() => {
    const c = {};
    state.notes.forEach(n => { if (n.folderId) c[n.folderId] = (c[n.folderId]||0)+1; });
    return c;
  }, [state.notes]);

  const countWithDesc = fid => getFolderDescIds(fid, folders).reduce((s,id)=>s+(noteCounts[id]||0),0);

  /* Auto-expand ancestors when navigating to a nested folder */
  useEffect(() => {
    if (!state.ui.folderId) return;
    const ancestors = new Set();
    let cur = folders.find(f=>f.id===state.ui.folderId);
    while (cur?.parentId) { ancestors.add(cur.parentId); cur = folders.find(f=>f.id===cur.parentId); }
    if (ancestors.size) setExpandedFolders(prev => new Set([...prev,...ancestors]));
  }, [state.ui.folderId]);

  const toggleExpand = (fid, e) => {
    e.stopPropagation();
    setExpandedFolders(prev => { const n=new Set(prev); n.has(fid)?n.delete(fid):n.add(fid); return n; });
  };

  const nav = v => { rememberNav(v); update('ui',{...state.ui,view:v,folderId:null,...(v==='calendar'?{calDate:todayKey()}:{})}); };
  const curSection = sectionOf(view);
  const navFolder = fid => update('ui',{...state.ui,view:'notes',folderId:fid});

  const newNote = () => {
    const n={id:uid(),emoji:'📝',title:'',body:'',tags:[],links:[],images:[],folderId:state.ui.folderId||null,created:Date.now(),updated:Date.now()};
    update('notes',[n,...state.notes]);
    update('ui',{...state.ui,view:'notes',noteId:n.id});
  };

  const createFolder = (e, parentId = null) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const nf = {id:uid(), name:newFolderName.trim(), parentId};
    update('folders',[...folders, nf]);
    setNewFolderName(''); setAddingRootFolder(false); setAddingSubId(null);
    if (parentId) setExpandedFolders(prev => new Set([...prev, parentId]));
  };

  const deleteFolder = fid => {
    const allIds = getFolderDescIds(fid, folders);
    update('folders', folders.filter(f=>!allIds.includes(f.id)));
    update('notes', state.notes.map(n=>allIds.includes(n.folderId)?{...n,folderId:null}:n));
    if (allIds.includes(state.ui.folderId)) update('ui',{...state.ui,folderId:null});
  };

  const saveRename = e => {
    e.preventDefault();
    if (!renameVal.trim()) return;
    update('folders', folders.map(f=>f.id===renamingId?{...f,name:renameVal.trim()}:f));
    setRenamingId(null);
  };

  const updateFolderMeta = (fid, meta) =>
    update('folders', folders.map(f => f.id===fid ? {...f,...meta} : f));


  /* Shared inline-input style for folder name inputs */
  const folderInputStyle = {
    flex:1, background:'var(--bg-surface-2)', border:'1px solid var(--accent-ring)',
    borderRadius:6, color:'var(--text-primary)', fontSize:12, padding:'3px 7px',
    outline:'none', minWidth:0, fontFamily:'Manrope,sans-serif',
  };

  /* Recursive folder tree node */
  const FolderNode = ({node, depth}) => {
    const isActive   = state.ui.folderId === node.id;
    const isExpanded = expandedFolders.has(node.id);
    const hasChildren = node.children.length > 0;
    const isRenaming  = renamingId === node.id;
    const isAddingSub = addingSubId === node.id;
    const isPickerOpen = pickerOpenId === node.id;
    const count  = countWithDesc(node.id);
    const indent = depth * 14;
    const fColor = node.color || 'slate';

    return (
      <div>
        {isRenaming ? (
          <form onSubmit={saveRename}
            style={{display:'flex',gap:4,padding:'3px 8px',paddingLeft:8+indent}}>
            <FolderIconSvg color={fColor} iconId={node.icon} size={18}/>
            <input autoFocus value={renameVal} onChange={e=>setRenameVal(e.target.value)}
              style={folderInputStyle}/>
            <button type="submit" style={{background:'none',border:'none',color:'var(--accent)',fontSize:11,cursor:'pointer',flexShrink:0}}>ok</button>
            <button type="button" onClick={()=>setRenamingId(null)} style={{background:'none',border:'none',color:'var(--text-secondary)',fontSize:11,cursor:'pointer',flexShrink:0}}>×</button>
          </form>
        ) : (
          <div
            className={`folder-row${isActive?' active':''}`}
            style={{paddingLeft:8+indent}}
            onClick={()=>{navFolder(node.id);setPickerOpenId(null);}}
            onMouseEnter={()=>setHoveredFolder(node.id)}
            onMouseLeave={()=>setHoveredFolder(null)}>
            {/* chevron */}
            {hasChildren ? (
              <span className={`folder-chevron${isExpanded?' open':''}`}
                onClick={e=>toggleExpand(node.id,e)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:9,height:9}}>
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </span>
            ) : (
              <span style={{width:12,flexShrink:0}}/>
            )}
            {/* folder icon — click to open style picker */}
            <span title="Change color & icon"
              onClick={e=>{e.stopPropagation();setPickerOpenId(isPickerOpen?null:node.id);}}
              style={{display:'flex',borderRadius:4,padding:1,cursor:'pointer',flexShrink:0,
                      transition:'opacity 120ms',opacity:isActive?1:0.82}}>
              <FolderIconSvg color={fColor} iconId={node.icon} size={20}/>
            </span>
            {/* name */}
            <span style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{node.name}</span>
            {/* note count — hidden on hover */}
            {count > 0 && <span className="folder-count">{count}</span>}
            {/* action buttons */}
            <span className="folder-actions" onClick={e=>e.stopPropagation()}>
              <button className="folder-action add-sub" title="Add subfolder"
                onClick={()=>{setAddingSubId(node.id);setNewFolderName('');setAddingRootFolder(false);setPickerOpenId(null);}}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{width:9,height:9,pointerEvents:'none'}}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
              <button className="folder-action rename" title="Rename"
                onClick={()=>{setRenamingId(node.id);setRenameVal(node.name);setPickerOpenId(null);}}>✎</button>
              <button className="folder-action del" title="Delete"
                onClick={()=>deleteFolder(node.id)}>✕</button>
            </span>
          </div>
        )}
        {/* style picker */}
        {isPickerOpen && (
          <div onClick={e=>e.stopPropagation()}
            style={{margin:'2px 6px 6px',background:'var(--bg-surface-2)',
                    border:'1px solid var(--border-strong)',borderRadius:8,
                    padding:'10px 10px 8px',overflow:'hidden',
                    boxShadow:'var(--shadow-3)'}}>
            <div style={{fontSize:9.5,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:'var(--text-muted)',marginBottom:7}}>Color</div>
            <div style={{display:'flex',gap:4,marginBottom:10,flexWrap:'wrap'}}>
              {FOLDER_COLORS.map(c=>(
                <button key={c.id} title={c.id} onClick={()=>updateFolderMeta(node.id,{color:c.id})}
                  style={{width:18,height:18,borderRadius:'50%',background:c.hex,border:fColor===c.id?'2px solid #fff':'2px solid transparent',
                          boxShadow:fColor===c.id?`0 0 0 2px ${c.hex}`:'none',
                          cursor:'pointer',padding:0,outline:'none',flexShrink:0,transition:'transform 100ms'}}/>
              ))}
            </div>
            <div style={{fontSize:9.5,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:'var(--text-muted)',marginBottom:6}}>Icon</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:4}}>
              {FOLDER_ICON_OPTS.map(ic=>{
                const isSel = ic.id==='none' ? !node.icon : node.icon===ic.id;
                return (
                  <button key={ic.id} title={ic.id}
                    onClick={()=>updateFolderMeta(node.id,{icon:ic.id==='none'?null:ic.id})}
                    style={{aspectRatio:'1',display:'flex',alignItems:'center',justifyContent:'center',
                            borderRadius:7,cursor:'pointer',padding:0,border:'none',outline:'none',
                            background:isSel?'var(--accent-soft)':'transparent',
                            transition:'background 100ms'}}>
                    {ic.id==='none'
                      ? <svg viewBox="0 0 24 24" width="22" height="22"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="var(--text-muted)" opacity="0.35"/></svg>
                      : <FolderIconSvg color={fColor} iconId={ic.id} size={26}/>
                    }
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {/* inline subfolder add form */}
        {isAddingSub && (
          <form onSubmit={e=>createFolder(e,node.id)}
            style={{display:'flex',gap:4,padding:'3px 8px 4px',paddingLeft:8+indent+14}}>
            <FolderIconSvg color={fColor} iconId={node.icon} size={16}/>
            <input autoFocus value={newFolderName} onChange={e=>setNewFolderName(e.target.value)}
              placeholder="Subfolder name…" style={folderInputStyle}/>
            <button type="submit" style={{background:'none',border:'none',color:'var(--accent)',fontSize:11,cursor:'pointer',flexShrink:0}}>add</button>
            <button type="button" onClick={()=>setAddingSubId(null)} style={{background:'none',border:'none',color:'var(--text-secondary)',fontSize:11,cursor:'pointer',flexShrink:0}}>×</button>
          </form>
        )}
        {/* children */}
        {hasChildren && isExpanded && (
          <div style={{borderLeft:'1px solid var(--border)',marginLeft:20+indent}}>
            {node.children.map(child=>(
              <FolderNode key={child.id} node={child} depth={depth+1}/>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (collapsed) {
    return (
      <div className="sidebar sidebar-collapsed" style={{alignItems:'center'}}>
        <div style={{padding:'14px 0 12px',borderBottom:'1px solid var(--border)',width:'100%',display:'flex',justifyContent:'center',flexShrink:0}}>
          <img src="/folio-icon.svg" alt="" onClick={onToggle} title="Expand sidebar"
            style={{width:28,height:28,borderRadius:7,flexShrink:0,cursor:'pointer',boxShadow:'0 4px 12px rgba(0,0,0,.45)'}}/>
        </div>
        <div style={{padding:'8px 0',width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:2,flexShrink:0}}>
          {NAV_SECTIONS.map(sec=>(
            <div key={sec.id} data-nav={sec.id} className={`nav-item${curSection?.id===sec.id?' active':''}`} onClick={()=>nav(sectionTarget(sec, view))} title={sec.label}
              style={{width:'calc(100% - 12px)',justifyContent:'center',padding:'8px 0'}}>
              <span style={{width:15,height:15,display:'flex',alignItems:'center',justifyContent:'center'}}>{Ic[sec.icon]}</span>
            </div>
          ))}
        </div>
        <div style={{padding:'4px 0',width:'100%',display:'flex',justifyContent:'center',flexShrink:0}}>
          <button onClick={newNote} title="New note"
            style={{background:'none',border:'1px dashed var(--border-strong)',borderRadius:8,color:'var(--text-muted)',width:32,height:32,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all 120ms'}}
            onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--accent)';e.currentTarget.style.color='var(--accent)'}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border-strong)';e.currentTarget.style.color='var(--text-muted)'}}>
            <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
        </div>
        <div style={{flex:1}}/>
        <div style={{padding:'10px 0',borderTop:'1px solid var(--border)',width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:6,flexShrink:0}}>
          <button type="button" data-nav="admin" className={`nav-settings${view==='admin'?' active':''}`} onClick={()=>nav('admin')} title="Settings" aria-label="Settings">{Ic.admin}</button>
          <SyncIconBtn onClick={onSync} syncStatus={syncStatus}/>
        </div>
      </div>
    );
  }

  return (
    <div className="sidebar">
      {/* logo + collapse */}
      <div style={{padding:'18px 14px 12px',borderBottom:'1px solid var(--border)',flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:9}}>
          <img src="/folio-icon.svg" alt="" style={{width:30,height:30,borderRadius:7,flexShrink:0}}/>
          <span style={{fontFamily:'Fraunces,serif',fontSize:17,fontWeight:600,color:'var(--text-primary)',flex:1}}>Folio</span>
          <button onClick={onToggle} title="Collapse sidebar"
            style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'2px 5px',borderRadius:5,fontSize:15,lineHeight:1,flexShrink:0,transition:'color 110ms'}}
            onMouseEnter={e=>e.currentTarget.style.color='var(--text-primary)'}
            onMouseLeave={e=>e.currentTarget.style.color='var(--text-muted)'}>‹</button>
        </div>
      </div>

      {/* nav */}
      <div style={{padding:'10px 8px',flexShrink:0}}>
        {NAV_SECTIONS.map(sec=>{
          const on = curSection?.id===sec.id;
          return (
            <React.Fragment key={sec.id}>
              <div data-nav={sec.id} className={`nav-item${on&&(!sec.subs||view===sec.views[0])&&!state.ui.folderId?' active':''}${on&&sec.subs?' open':''}`} onClick={()=>nav(sectionTarget(sec, view))}>
                <span style={{width:15,height:15,display:'flex',alignItems:'center',justifyContent:'center'}}>{Ic[sec.icon]}</span>
                {sec.label}
              </div>
              {on && sec.subs && (
                <div className="nav-subs">
                  {sec.subs.filter(([v])=>v!==sec.views[0]).map(([v,l])=>(
                    <div key={v} data-nav={v} className={`nav-item nav-sub${view===v?' active':''}`} onClick={()=>nav(v)}>{l}</div>
                  ))}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="divider" style={{margin:'4px 8px'}}/>

      {/* motivational quote — rotates every 2 hours */}
      {(()=>{
        const QQ = [
          {t:'An investment in knowledge pays the best interest.',a:'Benjamin Franklin'},
          {t:'The secret of getting ahead is getting started.',a:'Mark Twain'},
          {t:'Learning never exhausts the mind.',a:'Leonardo da Vinci'},
          {t:'Your brain is for having ideas, not holding them.',a:'David Allen'},
          {t:'Done is better than perfect.',a:'Sheryl Sandberg'},
          {t:'Focus on being productive instead of busy.',a:'Tim Ferriss'},
          {t:'It always seems impossible until it is done.',a:'Nelson Mandela'},
          {t:'Every expert was once a beginner.',a:'Helen Hayes'},
          {t:'Simplicity is the ultimate sophistication.',a:'Leonardo da Vinci'},
          {t:'The best time to plant a tree was 20 years ago. The second best time is now.',a:'Chinese Proverb'},
          {t:'One day or day one. You decide.',a:''},
          {t:'Small steps consistently taken lead to extraordinary outcomes.',a:''},
          {t:'Clarity about what matters provides clarity about what does not.',a:'Cal Newport'},
          {t:'The only way to do great work is to love what you do.',a:'Steve Jobs'},
          {t:'Excellence is not a destination but a continuous journey.',a:''},
          {t:'A goal without a plan is just a wish.',a:'Antoine de Saint-Exupéry'},
          {t:'You are what you repeatedly do.',a:'Aristotle'},
          {t:'The quality of your life depends on the quality of your thoughts.',a:'Marcus Aurelius'},
          {t:'Ideas are worthless without execution.',a:''},
          {t:'Build momentum — action creates clarity, not the other way around.',a:''},
          {t:'The secret of change is to focus not on fighting the old, but on building the new.',a:'Socrates'},
          {t:'What gets measured gets managed.',a:'Peter Drucker'},
          {t:'Absorb what is useful, discard what is not.',a:'Bruce Lee'},
          {t:'Write it down. Written goals have a way of transforming wishes into wants.',a:''},
          {t:'The mind is not a vessel to be filled, but a fire to be kindled.',a:'Plutarch'},
          {t:'You do not rise to the level of your goals. You fall to the level of your systems.',a:'James Clear'},
          {t:'Motivation gets you started. Habit keeps you going.',a:'Jim Ryun'},
          {t:'In the middle of every difficulty lies opportunity.',a:'Albert Einstein'},
          {t:'Strive not to be a success, but rather to be of value.',a:'Albert Einstein'},
          {t:'The beautiful thing about learning is that no one can take it away from you.',a:'B.B. King'},
          {t:'Live as if you were to die tomorrow. Learn as if you were to live forever.',a:'Mahatma Gandhi'},
          {t:'Knowing is not enough; we must apply. Wishing is not enough; we must do.',a:'Goethe'},
          {t:'Deep work produces rare and valuable results.',a:'Cal Newport'},
          {t:'Wherever you are, be all there.',a:'Jim Elliot'},
          {t:'The future depends on what you do today.',a:'Mahatma Gandhi'},
          {t:'A year from now you will wish you had started today.',a:'Karen Lamb'},
          {t:'It is not enough to be busy. What are we busy about?',a:'Henry David Thoreau'},
          {t:'Focus is the art of knowing what to ignore.',a:''},
          {t:'Perseverance is not a long race; it is many short races one after another.',a:'Walter Elliot'},
          {t:'Knowledge without action is wasted.',a:'Abu Bakr'},
          {t:'The key is not to prioritise what is on your schedule, but to schedule your priorities.',a:'Stephen Covey'},
          {t:'Either write something worth reading or do something worth writing.',a:'Benjamin Franklin'},
          {t:'The true measure of intelligence is the ability to change.',a:'Albert Einstein'},
          {t:'Reading is to the mind what exercise is to the body.',a:'Joseph Addison'},
          {t:'Act as if what you do makes a difference. It does.',a:'William James'},
          {t:'Success is the sum of small efforts repeated day in and day out.',a:'Robert Collier'},
          {t:'Great things are not done by impulse, but by a series of small things brought together.',a:'Van Gogh'},
          {t:'Energy and persistence conquer all things.',a:'Benjamin Franklin'},
          {t:'The beginning is the most important part of the work.',a:'Plato'},
          {t:'Do what you can, with what you have, where you are.',a:'Theodore Roosevelt'},
          {t:'First, solve the problem. Then, write the code.',a:'John Johnson'},
          {t:'Any fool can write code a computer understands. Good programmers write code humans understand.',a:'Martin Fowler'},
          {t:'The most dangerous phrase in the language is: we have always done it this way.',a:'Grace Hopper'},
          {t:'Move fast and learn things.',a:''},
          {t:'The best error message is the one that never shows up.',a:'Thomas Fuchs'},
          {t:'Code is like humour. When you have to explain it, it is bad.',a:'Cory House'},
          {t:'Programs must be written for people to read, and only incidentally for machines to execute.',a:'Harold Abelson'},
          {t:'Make it work, make it right, make it fast.',a:'Kent Beck'},
          {t:'Premature optimisation is the root of all evil.',a:'Donald Knuth'},
          {t:'The best way to predict the future is to create it.',a:'Peter Drucker'},
          {t:'Innovation distinguishes between a leader and a follower.',a:'Steve Jobs'},
          {t:'Your work is going to fill a large part of your life. Be proud of it.',a:'Steve Jobs'},
          {t:'The only limit to our realisation of tomorrow is our doubts of today.',a:'Franklin D. Roosevelt'},
          {t:'We generate fears while we sit. We overcome them by action.',a:'Dr. Henry Link'},
          {t:'Whether you think you can or think you cannot, you are right.',a:'Henry Ford'},
          {t:'Start where you are. Use what you have. Do what you can.',a:'Arthur Ashe'},
          {t:'Be yourself; everyone else is already taken.',a:'Oscar Wilde'},
          {t:'Logic will get you from A to B. Imagination will take you everywhere.',a:'Albert Einstein'},
          {t:'You miss 100% of the shots you do not take.',a:'Wayne Gretzky'},
          {t:'When something is important enough, you do it even if the odds are not in your favour.',a:'Elon Musk'},
          {t:'Do one thing every day that scares you.',a:'Eleanor Roosevelt'},
          {t:'Well done is better than well said.',a:'Benjamin Franklin'},
        ];
        const q = QQ[Math.floor(Date.now()/(2*60*60*1000))%QQ.length];
        return (
          <div style={{padding:'6px 10px 4px',flexShrink:0}}>
            <div style={{padding:'10px 12px',background:'var(--fill)',borderRadius:10,
              borderLeft:'2px solid var(--accent-ring)',position:'relative'}}>
              <div style={{fontSize:22,color:'var(--accent)',opacity:0.35,lineHeight:1,
                fontFamily:'Fraunces,serif',fontWeight:600,marginBottom:3}}>&ldquo;</div>
              <p style={{fontSize:11,color:'var(--text-tertiary)',lineHeight:1.6,fontStyle:'italic',margin:0,
                marginBottom:q.a?5:0}}>
                {q.t}
              </p>
              {q.a&&(
                <div style={{fontSize:9.5,color:'var(--text-muted)',fontWeight:700,letterSpacing:'.03em'}}>
                  &mdash; {q.a}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <div className="divider" style={{margin:'4px 8px'}}/>

      {/* quick new note */}
      <div style={{padding:'8px 8px 4px',flexShrink:0}}>
        <button onClick={newNote} style={{width:'100%',background:'none',border:'1px dashed var(--border-strong)',borderRadius:8,color:'var(--text-muted)',padding:'7px 10px',fontSize:12.5,cursor:'pointer',display:'flex',alignItems:'center',gap:7,fontFamily:'Manrope,sans-serif',transition:'all 120ms'}}
          onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--accent)';e.currentTarget.style.color='var(--accent)'}}
          onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border-strong)';e.currentTarget.style.color='var(--text-muted)'}}>
          <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New note
        </button>
      </div>

      {/* recent notes */}
      <div style={{flex:1,overflow:'auto',padding:'8px 8px'}} className="scrollbar">
        <div style={{fontSize:10.5,fontWeight:700,letterSpacing:'.07em',color:'var(--text-secondary)',textTransform:'uppercase',opacity:.75,padding:'4px 4px 8px'}}>Recent</div>
        {recent.map(n=>(
          <div key={n.id} className={`nav-item${state.ui.noteId===n.id&&view==='notes'?' active':''}`}
            onClick={()=>update('ui',{...state.ui,view:'notes',noteId:n.id})}
            style={{fontSize:12.5}}>
            <span style={{fontSize:13,flexShrink:0}}>{n.emoji||'📝'}</span>
            <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{n.title||'Untitled'}</span>
          </div>
        ))}
      </div>

      {/* footer */}
      <div style={{padding:'10px 12px',borderTop:'1px solid var(--border)',flexShrink:0,display:'flex',justifyContent:'space-between',alignItems:'center',gap:6}}>
        <div style={{fontSize:12,color:'var(--text-secondary)',minWidth:0,flex:1}}>
          {(()=>{const due=state.tasks.filter(t=>!t.done&&t.due===todayKey()).length;return due>0&&(
            <span><span style={{color:'var(--accent)',fontWeight:700}}>{due}</span> task{due!==1?'s':''} due</span>
          );})()}
        </div>
        <div style={{display:'flex',alignItems:'center',gap:5}}>
          <button type="button" data-nav="admin" className={`nav-settings${view==='admin'?' active':''}`} onClick={()=>nav('admin')} title="Settings" aria-label="Settings">{Ic.admin}</button>
          <SyncIconBtn onClick={onSync} syncStatus={syncStatus}/>
        </div>
      </div>
    </div>
  );
}

/* ── MobileNav ──
   Four tabs and More — roomy enough to read on a phone. More opens a sheet with
   everything else (Journal, Work log, Study, Folders, Tags, Settings, sync);
   when you're on one of those, the More tab shows its name. */
const MOBILE_TABS = ['today', 'tasks', 'calendar', 'notes'];
function MobileNav({ state, update, syncStatus, onSync }) {
  const { view } = state.ui;
  const [more, setMore] = useState(false);
  const nav = v => { rememberNav(v); setMore(false); update('ui',{...state.ui,view:v,...(v==='calendar'?{calDate:todayKey()}:{})}); };
  const pending = state.tasks.filter(t=>!t.done&&t.due===todayKey()).length;
  const spinning = syncStatus==='syncing' || syncStatus==='saving';
  const dotColor =
    syncStatus==='synced'  ? 'var(--success)' :
    syncStatus==='saving'  ? 'var(--warning)' :
    syncStatus==='syncing' ? 'var(--accent)' :
    syncStatus==='offline' ? 'var(--danger)' :
    syncStatus==='unauth'  ? 'var(--warning)' : null;
  const sec = sectionOf(view);
  const inMore = !MOBILE_TABS.includes(view);   /* Folders and Tags live in More on a phone */
  const moreLabel = view === 'admin' ? 'Settings' : view === 'work' ? 'Work log' : view === 'folders' ? 'Folders' : view === 'tags' ? 'Tags' : view === 'ink' ? 'Handwriting' : sec && !MOBILE_TABS.includes(sec.id) ? sec.label : 'More';
  const moreIcon = view === 'admin' ? Ic.admin : view === 'work' ? Ic.work : view === 'folders' ? Ic.folders : view === 'tags' ? Ic.tags : sec && !MOBILE_TABS.includes(sec.id) ? Ic[sec.icon] : null;
  useEffect(() => { if (!more) return; const k = e => { if (e.key === 'Escape') setMore(false); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [more]);
  const tiles = [
    ['journal', 'Journal', Ic.journal], ['work', 'Work log', Ic.work], ['student', 'Study', Ic.student], ['ink', 'Handwriting', Ic.edit],
    ['folders', 'Folders', Ic.folders], ['tags', 'Tags', Ic.tags], ['admin', 'Settings', Ic.admin],
  ];
  const syncText = { synced:'Synced', saving:'Saving…', syncing:'Syncing…', offline:'Offline — will sync when back', unauth:'Sign in again to sync', local:'On this device only' }[syncStatus] || 'Sync';
  return (
    <>
      <div className="mobile-nav">
        {[['today', 'Today', Ic.today], ['tasks', 'Tasks', Ic.tasks], ['calendar', 'Calendar', Ic.cal], ['notes', 'Notes', Ic.notes]].map(([id, label, icon]) => {
          const active = id === 'notes' ? view === 'notes' : view === id;
          return (
            <button key={id} type="button" data-nav={id} className={`mnav-tab${active ? ' on' : ''}`} onClick={() => nav(id)} aria-current={active ? 'page' : undefined}>
              <span className="mnav-ico">{icon}</span>
              {label}
              {id === 'tasks' && pending > 0 && <span className="mnav-badge">{pending}</span>}
            </button>
          );
        })}
        <button type="button" data-nav="more" className={`mnav-tab${inMore || more ? ' on' : ''}`} onClick={() => setMore(v => !v)} aria-expanded={more} aria-haspopup="dialog">
          <span className="mnav-ico">{moreIcon || <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg>}</span>
          {inMore ? moreLabel : 'More'}
          {dotColor && syncStatus !== 'synced' && <span className="mnav-dot" style={{ background:dotColor }}/>}
        </button>
      </div>
      {more && (
        <div className="mnav-sheet-bg" onClick={e => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="mnav-sheet" role="dialog" aria-label="More">
            <div className="mnav-grid">
              {tiles.map(([v, label, icon]) => (
                <button key={v} type="button" data-nav={v} className={`mnav-tile${view === v ? ' on' : ''}`} onClick={() => nav(v)}>
                  <span className="mnav-ico">{icon}</span>{label}
                </button>
              ))}
            </div>
            <button type="button" className="mnav-sync" onClick={() => { onSync?.(); }}>
              <svg style={{ width:15, height:15, animation:spinning ? 'spin 0.8s linear infinite' : 'none' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
              <span>{syncText}</span>
              {dotColor && <span className="mnav-dot static" style={{ background:dotColor }}/>}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ── PrayerSettings (Admin → Prayer times tab) ── */
function PrayerSettings({ state, update }) {
  const s = state.salah || {};
  const [enabled,  setEnabled]  = useState(!!s.enabled);
  const [notify,   setNotify]   = useState(s.notify !== false);
  const [lat,      setLat]      = useState(s.lat !== null && s.lat !== undefined ? String(s.lat) : '');
  const [lng,      setLng]      = useState(s.lng !== null && s.lng !== undefined ? String(s.lng) : '');
  const [method,   setMethod]   = useState(s.method || 'mwl');
  const [asr,      setAsr]      = useState(s.asr || 'standard');
  const [prayers,  setPrayers]  = useState({fajr:true,sunrise:false,dhuhr:true,asr:true,maghrib:true,isha:true,...(s.prayers||{})});
  const [offsets,  setOffsets]  = useState(() => salahOffsets(s));
  const [locMsg,   setLocMsg]   = useState('');
  const [saveMsg,  setSaveMsg]  = useState('');
  const [preview,  setPreview]  = useState(null);
  const [previewState, setPreviewState] = useState('idle'); /* idle | loading | ok | stale | error */
  const previewSeq = useRef(0);

  /* Auto-preview whenever the inputs that affect the timetable change. This
     doubles as validation: it's what proves a coordinate actually resolves to
     prayer times before Save writes it to synced state (and to every other
     device). Offsets are applied locally, so they never trigger a refetch. */
  useEffect(()=>{
    const la=parseFloat(lat), lo=parseFloat(lng);
    if (isNaN(la) || isNaN(lo)) { setPreview(null); setPreviewState('idle'); return; }
    const seq = ++previewSeq.current;
    setPreviewState('loading');
    (async () => {
      try {
        const { days, source } = await loadSalahMonth(todayKey(), { lat:la, lng:lo, method, asr });
        if (seq !== previewSeq.current) return;
        setPreview(days);
        setPreviewState(source === 'stale' ? 'stale' : 'ok');
      } catch {
        if (seq !== previewSeq.current) return;
        setPreview(null); setPreviewState('error');
      }
    })();
  },[lat,lng,method,asr]);

  /* Re-derived rather than refetched, so nudging an offset is instant. */
  const previewTimes = useMemo(
    () => preview ? salahDayFrom(preview, todayKey(), { offsets }) : null,
    [preview, offsets],
  );

  const detectLocation = () => {
    if (!navigator.geolocation){setLocMsg('✗ Geolocation not supported');return;}
    setLocMsg('Detecting location…');
    navigator.geolocation.getCurrentPosition(
      pos=>{setLat(pos.coords.latitude.toFixed(6));setLng(pos.coords.longitude.toFixed(6));setLocMsg('✓ Location detected');},
      err=>{setLocMsg('✗ '+(err?.code===1?'Location blocked — enter coordinates manually':err.message));},
      {timeout:10000, maximumAge:5*60000}
    );
  };

  const setOffset = (p, v) => {
    const n = Number(v);
    setOffsets(o => ({ ...o, [p]: Number.isFinite(n) ? Math.max(-SALAH_OFFSET_LIMIT, Math.min(SALAH_OFFSET_LIMIT, Math.round(n))) : 0 }));
  };

  const save = () => {
    const la=parseFloat(lat), lo=parseFloat(lng);
    if (enabled) {
      if (isNaN(la)||isNaN(lo)) { setLocMsg('✗ Enter valid latitude and longitude first'); return; }
      if (Math.abs(la)>90 || Math.abs(lo)>180) { setLocMsg('✗ Coordinates out of range'); return; }
      /* Don't commit a location that hasn't produced a timetable — it would be
         pushed to every device and to the notification schedule before anyone
         knew whether it works. */
      if (previewState==='error') { setLocMsg('✗ No prayer times for those coordinates — check them and retry'); return; }
      if (previewState==='loading') { setLocMsg('Still checking those coordinates…'); return; }
    }
    update('salah',{enabled, notify, lat:isNaN(la)?null:la, lng:isNaN(lo)?null:lo, method, asr, prayers, offsets});
    setSaveMsg('✓ Saved');
    setTimeout(()=>setSaveMsg(''), 2000);
  };

  const togBtn = active => ({
    flex:1, padding:'7px 8px', borderRadius:7, fontSize:12, fontWeight:600,
    cursor:'pointer', border:'1px solid', transition:'all 110ms',
    background:active?'var(--accent)':'transparent',
    borderColor:active?'var(--accent)':'var(--border)',
    color:active?'#fff':'var(--text-secondary)',
  });

  return (
    <div style={{display:'flex',flexDirection:'column',gap:18,maxWidth:560}}>
      <div style={{fontSize:12,color:'var(--text-secondary)'}}>Automatic salah times in your calendar &amp; Today view.</div>

      {/* enable toggle */}
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
            <div>
              <div style={{fontSize:14,fontWeight:600,color:'var(--text-primary)'}}>Show prayer times</div>
              <div style={{fontSize:11,color:'var(--text-secondary)',marginTop:2}}>Displays salah times in the calendar day panel and Today view</div>
            </div>
            <button type="button" onClick={()=>setEnabled(v=>!v)}
              style={{width:42,height:24,borderRadius:12,border:'none',cursor:'pointer',transition:'background 150ms',background:enabled?'var(--success)':'var(--border-strong)',position:'relative',flexShrink:0}}>
              <span style={{position:'absolute',top:3,left:enabled?21:3,width:18,height:18,borderRadius:9,background:'#fff',transition:'left 150ms'}}/>
            </button>
          </div>

          {enabled && (<>
            {/* prayer-time notifications — saves at once, independent of the Save button */}
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
              <div>
                <div style={{fontSize:14,fontWeight:600,color:'var(--text-primary)'}}>Prayer-time notifications</div>
                <div style={{fontSize:11,color:'var(--text-secondary)',marginTop:2}}>{notify ? 'Alerts at each prayer time, and 15 and 5 minutes before' : 'Off — times still show in the calendar and Today view'}</div>
              </div>
              <button type="button" data-testid="salah-notify" aria-pressed={notify} onClick={()=>{ const v=!notify; setNotify(v); update('salah',{...(state.salah||{}), notify:v}); }}
                style={{width:42,height:24,borderRadius:12,border:'none',cursor:'pointer',transition:'background 150ms',background:notify?'var(--success)':'var(--border-strong)',position:'relative',flexShrink:0}}>
                <span style={{position:'absolute',top:3,left:notify?21:3,width:18,height:18,borderRadius:9,background:'#fff',transition:'left 150ms'}}/>
              </button>
            </div>

            {/* location */}
            <div>
              <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Location</label>
              <button type="button" onClick={detectLocation}
                style={{width:'100%',marginBottom:10,background:'rgba(99,91,255,.08)',border:'1px solid rgba(99,91,255,.25)',borderRadius:8,color:'#a09cf7',fontSize:12,fontWeight:600,padding:'8px 14px',cursor:'pointer',display:'flex',alignItems:'center',gap:8,justifyContent:'center',fontFamily:'Manrope,sans-serif',transition:'all 120ms'}}
                onMouseEnter={e=>{e.currentTarget.style.background='rgba(99,91,255,.15)';}}
                onMouseLeave={e=>{e.currentTarget.style.background='rgba(99,91,255,.08)';}}>
                <svg style={{width:13,height:13}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 1 8 8c0 5.25-8 13-8 13S4 15.25 4 10a8 8 0 0 1 8-8z"/>
                </svg>
                Use my current location
              </button>
              <div style={{display:'flex',gap:10}}>
                <div style={{flex:1}}>
                  <label style={{fontSize:11,color:'var(--text-muted)',display:'block',marginBottom:4}}>Latitude</label>
                  <input className="input" type="number" step="any" value={lat} onChange={e=>setLat(e.target.value)} placeholder="51.5074"/>
                </div>
                <div style={{flex:1}}>
                  <label style={{fontSize:11,color:'var(--text-muted)',display:'block',marginBottom:4}}>Longitude</label>
                  <input className="input" type="number" step="any" value={lng} onChange={e=>setLng(e.target.value)} placeholder="-0.1278"/>
                </div>
              </div>
              {locMsg && <div style={{fontSize:11,marginTop:6,color:locMsg.startsWith('✓')?'var(--success)':locMsg.startsWith('✗')?'var(--danger)':'var(--warning)'}}>{locMsg}</div>}
            </div>

            {/* calculation method */}
            <div>
              <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Calculation Method</label>
              <select value={method} onChange={e=>setMethod(e.target.value)}
                style={{width:'100%',background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:8,color:'var(--text-primary)',fontSize:13,padding:'8px 10px',fontFamily:'Manrope,sans-serif',cursor:'pointer',outline:'none'}}>
                {Object.entries(SALAH_METHODS).map(([k,v])=>(
                  <option key={k} value={k}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* asr juristic method */}
            <div>
              <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Asr Juristic Method</label>
              <div style={{display:'flex',gap:6}}>
                {[['standard','Standard (Shafi / Maliki / Hanbali)'],['hanafi','Hanafi']].map(([v,l])=>(
                  <button type="button" key={v} onClick={()=>setAsr(v)} style={togBtn(asr===v)}>{l}</button>
                ))}
              </div>
            </div>

            {/* which prayers to show */}
            <div>
              <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:8}}>Prayers to display</label>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                {PRAYER_NAMES.map(p=>(
                  <label key={p} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 10px',background:'var(--bg-surface)',borderRadius:7,cursor:'pointer',border:`1px solid ${prayers[p]?'rgba(129,140,248,.3)':'var(--border)'}`,transition:'border-color 120ms'}}>
                    <input type="checkbox" checked={!!prayers[p]} onChange={e=>setPrayers({...prayers,[p]:e.target.checked})}
                      style={{accentColor:'var(--accent)',width:13,height:13,flexShrink:0}}/>
                    <span style={{fontSize:12,color:prayers[p]?'var(--text-primary)':'var(--text-secondary)'}}>{PRAYER_LABELS[p]}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* per-prayer offsets — e.g. a jama'ah that starts a few minutes late */}
            <div>
              <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:4}}>Adjustments</label>
              <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:8}}>Minutes to shift each prayer — for a jama'ah that starts after the calculated time.</div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                {PRAYER_NAMES.filter(p=>prayers[p]).map(p=>(
                  <div key={p} style={{display:'flex',alignItems:'center',gap:8,padding:'5px 10px',background:'var(--bg-surface)',borderRadius:7,border:'1px solid var(--border)'}}>
                    <span style={{fontSize:12,color:'var(--text-tertiary)',flex:1,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{PRAYER_LABELS[p]}</span>
                    <input type="number" step="1" min={-SALAH_OFFSET_LIMIT} max={SALAH_OFFSET_LIMIT}
                      value={offsets[p] ?? 0} onChange={e=>setOffset(p, e.target.value)}
                      style={{width:52,background:'var(--bg-base)',border:'1px solid var(--border-strong)',borderRadius:6,color:'var(--text-primary)',fontSize:12,padding:'3px 6px',fontFamily:'"JetBrains Mono",monospace',outline:'none',textAlign:'right'}}/>
                  </div>
                ))}
              </div>
            </div>

            {/* live preview — also the check that these coordinates actually work */}
            <div style={{background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:10,padding:'14px 16px'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:10}}>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:'.08em',color:'var(--warning)',textTransform:'uppercase'}}>
                  Today's times (preview)
                </div>
                {previewState==='loading' && <span style={{fontSize:10,color:'var(--text-muted)'}}>checking…</span>}
                {previewState==='stale'   && <span style={{fontSize:10,color:'var(--warning)'}}>offline · cached</span>}
              </div>
              {previewState==='idle' && <div style={{fontSize:12,color:'var(--text-muted)'}}>Set a location to preview.</div>}
              {previewState==='error' && <div style={{fontSize:12,color:'var(--danger)'}}>Couldn't load prayer times for those coordinates.</div>}
              {previewTimes && PRAYER_NAMES.filter(p=>prayers[p]).map(p=>(
                <div key={p} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 0',borderBottom:'1px solid #1f1f2415'}}>
                  <span style={{fontSize:12,color:'var(--text-tertiary)'}}>
                    {PRAYER_LABELS[p]}
                    {offsets[p] ? <span style={{color:'var(--text-muted)',marginLeft:6}}>{offsets[p]>0?`+${offsets[p]}`:offsets[p]}m</span> : null}
                  </span>
                  <span style={{fontSize:12,fontWeight:600,color:'var(--text-primary)',fontFamily:'"JetBrains Mono",monospace'}}>{previewTimes[p]}</span>
                </div>
              ))}
            </div>
          </>)}

      <div style={{display:'flex',gap:10,alignItems:'center',justifyContent:'flex-end',paddingTop:4}}>
        {saveMsg && <span style={{fontSize:12,color:'var(--success)'}}>{saveMsg}</span>}
        <button type="button" className="btn-primary" onClick={save}>Save</button>
      </div>
    </div>
  );
}

/* ── Background image picker (Admin → Appearance tab) ── */
function UnsplashCredit({ attribution }) {
  if (!attribution?.name) return null;
  const utm = 'utm_source=folio&utm_medium=referral';
  const profile = safeHttpUrl(attribution.profileUrl);
  return (
    <div style={{position:'fixed',bottom:10,right:12,zIndex:40,fontSize:11,color:'rgba(255,255,255,.75)',textShadow:'0 1px 3px rgba(0,0,0,.6)',fontFamily:'Manrope,sans-serif'}}>
      Photo by{' '}
      {profile
        ? <a href={`${profile}?${utm}`} target="_blank" rel="noopener noreferrer" style={{color:'inherit',fontWeight:600}}>{attribution.name}</a>
        : <span style={{fontWeight:600}}>{attribution.name}</span>}
      {' '}on{' '}
      <a href={`https://unsplash.com/?${utm}`} target="_blank" rel="noopener noreferrer" style={{color:'inherit',fontWeight:600}}>Unsplash</a>
    </div>
  );
}

function BackgroundSection({ background, onChange }) {
  const [urlInput, setUrlInput] = useState(background?.source==='url' ? background.url : '');
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState(null);

  const applyUrl = () => {
    const url = urlInput.trim();
    if (!url) return;
    onChange({ url, source:'url', attribution:null });
  };
  const runSearch = async e => {
    e.preventDefault();
    if (!query.trim()) return;
    if (!Sync.configured()) { setSearchMsg('Set up sync first — the Unsplash proxy uses the same token.'); return; }
    setSearching(true); setSearchMsg(null);
    try {
      const r = await fetch(`/api/unsplash?q=${encodeURIComponent(query.trim())}`, {
        headers: { Authorization: `Bearer ${Sync.getToken()}` },
      });
      const data = await r.json();
      if (data.error === 'not_configured') { setSearchMsg('Add an Unsplash key to enable search — pasting a link still works.'); setResults([]); }
      else if (data.error) { setSearchMsg('Search failed — try again.'); setResults([]); }
      else { setResults(data.results || []); if (!data.results?.length) setSearchMsg('No results.'); }
    } catch { setSearchMsg('Search failed — try again.'); }
    setSearching(false);
  };
  const pickResult = r => {
    onChange({ url:r.fullUrl, source:'unsplash', attribution:r.photographer });
    if (r.downloadLocation && Sync.configured()) {
      fetch('/api/unsplash', {
        method:'POST',
        headers: { Authorization:`Bearer ${Sync.getToken()}`, 'Content-Type':'application/json' },
        body: JSON.stringify({ downloadLocation:r.downloadLocation }),
      }).catch(()=>{});
    }
  };

  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      {/* paste a link */}
      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:8}}>Paste a link</div>
        <div style={{display:'flex',gap:8}}>
          <input value={urlInput} onChange={e=>setUrlInput(e.target.value)} placeholder="https://images.unsplash.com/… or a .gif link"
            className="input" style={{flex:1}}/>
          <button className="btn-primary" onClick={applyUrl}>Apply</button>
        </div>
      </div>

      {/* unsplash search */}
      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:8}}>Search Unsplash</div>
        <form onSubmit={runSearch} style={{display:'flex',gap:8,marginBottom:10}}>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="cozy cafe, forest, rain…" className="input" style={{flex:1}}/>
          <button className="btn-ghost" type="submit" disabled={searching}>{searching?'Searching…':'Search'}</button>
        </form>
        {searchMsg && <div style={{fontSize:12,color:'var(--text-secondary)',marginBottom:10}}>{searchMsg}</div>}
        {results.length > 0 && (
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(90px,1fr))',gap:8,maxHeight:220,overflowY:'auto'}} className="scrollbar">
            {results.map(r=>(
              <div key={r.id} onClick={()=>pickResult(r)} title={r.photographer?.name}
                style={{cursor:'pointer',borderRadius:8,overflow:'hidden',border:'1.5px solid var(--border)',aspectRatio:'1',backgroundImage:cssUrl(r.thumbUrl)||'none',backgroundSize:'cover',backgroundPosition:'center',transition:'border-color 120ms'}}
                onMouseEnter={e=>e.currentTarget.style.borderColor='var(--accent)'}
                onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}/>
            ))}
          </div>
        )}
      </div>

      {background?.url && (
        <button className="btn-ghost" onClick={()=>onChange(null)} style={{alignSelf:'flex-start'}}>Remove background</button>
      )}
    </div>
  );
}

/* ── BannerPickerModal — cover picker for section banners, mirrors BackgroundSection ── */
function BannerPickerModal({ sectionId, banner, onChange, onClose }) {
  const [urlInput, setUrlInput]   = useState(banner?.type==='image' ? banner.url : '');
  const [query, setQuery]         = useState('');
  const [results, setResults]     = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState(null);

  const applyUrl = () => {
    const url = urlInput.trim();
    if (!url) return;
    onChange({ type:'image', url, source:'url', attribution:null, positionY:50 });
  };
  const runSearch = async e => {
    e.preventDefault();
    if (!query.trim()) return;
    if (!Sync.configured()) { setSearchMsg('Set up sync first — the Unsplash proxy uses the same token.'); return; }
    setSearching(true); setSearchMsg(null);
    try {
      const r = await fetch(`/api/unsplash?q=${encodeURIComponent(query.trim())}`, {
        headers: { Authorization: `Bearer ${Sync.getToken()}` },
      });
      const data = await r.json();
      if (data.error === 'not_configured') { setSearchMsg('Add an Unsplash key to enable search — pasting a link still works.'); setResults([]); }
      else if (data.error) { setSearchMsg('Search failed — try again.'); setResults([]); }
      else { setResults(data.results || []); if (!data.results?.length) setSearchMsg('No results.'); }
    } catch { setSearchMsg('Search failed — try again.'); }
    setSearching(false);
  };
  const pickResult = r => {
    onChange({ type:'image', url:r.fullUrl, source:'unsplash', attribution:r.photographer, positionY:50 });
    if (r.downloadLocation && Sync.configured()) {
      fetch('/api/unsplash', {
        method:'POST',
        headers: { Authorization:`Bearer ${Sync.getToken()}`, 'Content-Type':'application/json' },
        body: JSON.stringify({ downloadLocation:r.downloadLocation }),
      }).catch(()=>{});
    }
  };

  return (
    <div className="modal-bg" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div className="modal fadeUp" style={{maxHeight:'90vh',overflowY:'auto',width:480,maxWidth:'95vw'}}>
        <div style={{padding:'20px 24px',borderBottom:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'var(--modal-bg)',zIndex:1}}>
          <div style={{fontFamily:'Fraunces,serif',fontSize:17,fontWeight:600}}>Change cover — {SECTION_LABELS[sectionId]||sectionId}</div>
          <button onClick={onClose} style={{background:'none',border:'none',color:'var(--text-secondary)',cursor:'pointer',fontSize:20,lineHeight:1}}>×</button>
        </div>

        <div style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:18}}>
          <div>
            <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:8}}>Gradients</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:8}}>
              {BANNER_GRADIENTS.map((g,i)=>(
                <div key={i} onClick={()=>onChange({type:'gradient',value:g})} title="Use this gradient"
                  style={{aspectRatio:'1',borderRadius:8,cursor:'pointer',background:g,border:banner?.type==='gradient'&&banner.value===g?'2px solid var(--accent)':'2px solid transparent',transition:'border-color 120ms'}}/>
              ))}
            </div>
          </div>

          <div className="divider"/>

          <div>
            <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:8}}>Paste a link</div>
            <div style={{display:'flex',gap:8}}>
              <input value={urlInput} onChange={e=>setUrlInput(e.target.value)} placeholder="https://images.unsplash.com/… or a .gif link"
                className="input" style={{flex:1}}/>
              <button className="btn-primary" onClick={applyUrl}>Apply</button>
            </div>
          </div>

          <div>
            <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:8}}>Search Unsplash</div>
            <form onSubmit={runSearch} style={{display:'flex',gap:8,marginBottom:10}}>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="mountains, minimal, coffee…" className="input" style={{flex:1}}/>
              <button className="btn-ghost" type="submit" disabled={searching}>{searching?'Searching…':'Search'}</button>
            </form>
            {searchMsg && <div style={{fontSize:12,color:'var(--text-secondary)',marginBottom:10}}>{searchMsg}</div>}
            {results.length > 0 && (
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(90px,1fr))',gap:8,maxHeight:220,overflowY:'auto'}} className="scrollbar">
                {results.map(r=>(
                  <div key={r.id} onClick={()=>pickResult(r)} title={r.photographer?.name}
                    style={{cursor:'pointer',borderRadius:8,overflow:'hidden',border:'1.5px solid var(--border)',aspectRatio:'16/10',backgroundImage:cssUrl(r.thumbUrl)||'none',backgroundSize:'cover',backgroundPosition:'center',transition:'border-color 120ms'}}
                    onMouseEnter={e=>e.currentTarget.style.borderColor='var(--accent)'}
                    onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}/>
                ))}
              </div>
            )}
          </div>

          {banner && (
            <button className="btn-ghost" onClick={()=>onChange(null)} style={{alignSelf:'flex-start'}}>Remove cover</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── SectionBanner — Notion-style cover banner shown above each main nav section ── */
function SectionBanner({ sectionId, banner, onChange, isMobile }) {
  const [hover, setHover]                 = useState(false); /* "Add cover" affordance only — no banner set yet */
  const [active, setActive]               = useState(false); /* edit controls for an existing banner — shown only after a click/tap */
  const [pickerOpen, setPickerOpen]       = useState(false);
  const [repositioning, setRepositioning] = useState(false);
  const [dragY, setDragY]                 = useState(banner?.positionY ?? 50);
  const dragRef = useRef(null);

  useEffect(() => { setDragY(banner?.positionY ?? 50); setRepositioning(false); setHover(false); setActive(false); }, [sectionId]);

  /* Clicking anywhere outside the banner closes the edit controls again —
     otherwise clicking once and then working elsewhere on the page leaves
     Reposition/Change cover/Remove sitting there indefinitely. Suspended while
     repositioning or the picker modal is open so those flows aren't cut short. */
  useEffect(() => {
    if (!active || repositioning || pickerOpen) return;
    const onDocPointerDown = e => {
      if (dragRef.current && !dragRef.current.contains(e.target)) setActive(false);
    };
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
    };
  }, [active, repositioning, pickerOpen]);

  const pillBtn = { background:'rgba(0,0,0,.55)', color:'#fff', border:'none', borderRadius:6, padding:'6px 10px', fontSize:12, cursor:'pointer', display:'flex', alignItems:'center', gap:5, backdropFilter:'blur(4px)', fontFamily:'Manrope,sans-serif' };

  const startDrag = e => {
    if (!repositioning || banner?.type !== 'image' || banner?.fit === 'contain') return;
    e.preventDefault();
    const rectH = dragRef.current.offsetHeight;
    const startY = e.clientY;
    const startPos = dragY;
    const onMove = mv => {
      const deltaPct = ((mv.clientY - startY) / rectH) * 100;
      setDragY(Math.max(0, Math.min(100, startPos - deltaPct)));
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'grabbing';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const closeAndChange = v => { onChange(v); setPickerOpen(false); };

  if (!banner) {
    return (
      <div style={{height:isMobile?30:38,flexShrink:0,display:'flex',alignItems:'center',padding:isMobile?'0 16px':'0 36px'}}
        onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}>
        <button onClick={()=>setPickerOpen(true)}
          style={{background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:6,color:'var(--text-secondary)',fontSize:12,padding:'5px 10px',cursor:'pointer',display:'flex',alignItems:'center',gap:5,opacity:(hover||isMobile)?1:0,transition:'opacity 120ms',fontFamily:'Manrope,sans-serif'}}>
          <span style={{width:13,height:13,display:'flex'}}>{Ic.img}</span> Add cover
        </button>
        {pickerOpen && <BannerPickerModal sectionId={sectionId} banner={banner} onChange={closeAndChange} onClose={()=>setPickerOpen(false)}/>}
      </div>
    );
  }

  const isImage = banner.type === 'image';
  const isFit   = isImage && banner.fit === 'contain'; /* whole photo visible, no crop — see the blurred backdrop below */

  return (
    <div ref={dragRef} onMouseDown={startDrag} onClick={()=>{ if (!repositioning) setActive(true); }}
      style={{
        position:'relative', height:isMobile?120:200, flexShrink:0, overflow:'hidden',
        backgroundImage: banner.type==='gradient' ? banner.value : undefined,
        backgroundSize:'cover', backgroundRepeat:'no-repeat', backgroundPosition:'center',
        cursor: repositioning ? 'grab' : 'default',
      }}>
      {isImage && (isFit ? (<>
        {/* Most photos aren't nearly as wide as this banner, so showing the
            whole image (object-fit: contain) leaves gaps on the sides or top
            and bottom — and object-fit: contain / background-size: cover both
            resize with the container automatically, so this holds up whether
            the banner is the short mobile strip, a desktop one with the
            sidebar open or collapsed, or anything in between; only the blur
            radius is a fixed pixel value, so that's scaled down on the
            shorter mobile banner to avoid over-smearing it.
            Filling the gaps with a blurred, dimmed copy of the same photo
            reads as intentional rather than empty — same trick as Spotify/
            Apple Music "now playing" backgrounds. Oversized well beyond the
            blur radius and clipped by the container's overflow:hidden so the
            blur's soft edge never peeks into view. */}
        <div style={{position:'absolute', inset:-40, backgroundImage:cssUrl(banner.url)||'none', backgroundSize:'cover', backgroundRepeat:'no-repeat', backgroundPosition:'center', filter:`blur(${isMobile?16:28}px) brightness(0.55)`}}/>
        <img src={safeImageSrc(banner.url) || undefined} alt="" style={{position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'contain', objectPosition:'center'}}/>
      </>) : (
        <div style={{position:'absolute', inset:0, backgroundImage:cssUrl(banner.url)||'none', backgroundSize:'cover', backgroundRepeat:'no-repeat', backgroundPosition:`center ${repositioning?dragY:(banner.positionY??50)}%`}}/>
      ))}
      {active && !repositioning && (
        /* Icon-only on mobile: this row can hold up to four buttons now, and
           text labels alongside icons don't reliably fit a narrow phone
           screen. Desktop keeps the labels since there's usually room —
           but "desktop" here just means isMobile is false, a single fixed
           breakpoint that says nothing about actual window width. A snapped/
           split-screen desktop window narrower than that breakpoint's typical
           layout still hits this branch with full labels, so flex-wrap plus a
           maxWidth tied to the container (not a guessed pixel figure) lets the
           row fold onto a second line instead of overflowing off the banner
           at sizes this component has no other way to detect. */
        <div style={{position:'absolute',right:isMobile?12:20,bottom:12,display:'flex',flexWrap:'wrap',justifyContent:'flex-end',rowGap:4,columnGap:isMobile?4:6,maxWidth:`calc(100% - ${isMobile?24:40}px)`}}>
          {isImage && !isFit && (
            <button onClick={()=>setRepositioning(true)} style={pillBtn} title="Reposition">
              <span style={{width:12,height:12,display:'flex'}}>{Ic.move}</span> {!isMobile && 'Reposition'}
            </button>
          )}
          {isImage && (
            <button onClick={()=>onChange({...banner, fit: isFit ? undefined : 'contain'})} style={pillBtn}
              title={isFit ? 'Crop the photo to fill the banner' : 'Show the whole photo — fills the gaps with a blurred backdrop'}>
              <span style={{width:12,height:12,display:'flex'}}>{Ic.fit}</span> {!isMobile && (isFit ? 'Fill banner' : 'Fit whole image')}
            </button>
          )}
          <button onClick={()=>setPickerOpen(true)} style={pillBtn} title="Change cover">
            <span style={{width:12,height:12,display:'flex'}}>{Ic.img}</span> {!isMobile && 'Change cover'}
          </button>
          <button onClick={()=>onChange(null)} style={pillBtn} title="Remove cover">
            <span style={{width:12,height:12,display:'flex'}}>{Ic.x}</span>
          </button>
        </div>
      )}
      {repositioning && (
        <div style={{position:'absolute',left:'50%',bottom:12,transform:'translateX(-50%)',display:'flex',gap:8}}>
          <button onClick={()=>{setDragY(banner.positionY??50);setRepositioning(false);}} style={pillBtn}>Cancel</button>
          <button onClick={()=>{onChange({...banner,positionY:dragY});setRepositioning(false);}} style={{...pillBtn,background:'var(--accent)'}}>Save position</button>
        </div>
      )}
      {banner.source==='unsplash' && banner.attribution?.name && !repositioning && (
        <div style={{position:'absolute',left:isMobile?12:20,bottom:12,fontSize:10.5,color:'rgba(255,255,255,.8)',textShadow:'0 1px 3px rgba(0,0,0,.6)',fontFamily:'Manrope,sans-serif'}}>
          Photo by {banner.attribution.name} on Unsplash
        </div>
      )}
      {pickerOpen && <BannerPickerModal sectionId={sectionId} banner={banner} onChange={closeAndChange} onClose={()=>setPickerOpen(false)}/>}
    </div>
  );
}

/* ── AppearanceSettings (Admin → Appearance tab) ── */
/* Live preview of the clarity setting: the same glass tokens the app uses,
   over a busy backdrop so the difference is actually visible. */
function GlassSetting({ value, onChange }) {
  return (
    <div>
      <div style={{position:'relative',height:96,borderRadius:'var(--r-lg)',overflow:'hidden',marginBottom:12,border:'1px solid var(--border)',
        background:'linear-gradient(120deg,#6366f1 0%,#ec4899 38%,#f59e0b 68%,#10b981 100%)'}}>
        {[8,22,40,58,76].map((l,i)=>(
          <span key={i} style={{position:'absolute',top:i%2?58:10,left:`${l}%`,width:34,height:34,borderRadius:99,background:'rgba(255,255,255,.55)'}}/>
        ))}
        <div style={{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',display:'flex',alignItems:'center',gap:10,
          padding:'9px 16px',borderRadius:'var(--r-pill)',background:'var(--vibrancy)',WebkitBackdropFilter:'var(--glass-blur)',backdropFilter:'var(--glass-blur)',
          border:'1px solid var(--glass-border)',boxShadow:'var(--shadow-3)',fontSize:13,fontWeight:600,whiteSpace:'nowrap'}}>
          <span style={{width:9,height:9,borderRadius:99,background:'var(--accent)'}}/>Liquid Glass
        </div>
      </div>
      <input type="range" min="0" max="100" step="1" value={value} className="glass-slider" aria-label="Glass clarity"
        style={{'--pct':`${value}%`}} onChange={e=>onChange(+e.target.value)}/>
      <div style={{display:'flex',justifyContent:'space-between',fontSize:11.5,color:'var(--text-muted)',marginTop:2}}>
        <span>Ultra Clear</span><span>Tinted</span>
      </div>
      <div style={{fontSize:12,color:'var(--text-secondary)',marginTop:8,lineHeight:1.5}}>
        Controls menus, dialogs, popovers and the tab bar. If your device is set to Reduce Transparency or Increase Contrast, that takes priority.
      </div>
    </div>
  );
}

function AppearanceSettings({ theme, onChangeTheme, glass, onChangeGlass, background, onChangeBackground }) {
  const cafeUI = useContext(CafeCtx);
  return (
    <div style={{display:'flex',flexDirection:'column',gap:22,maxWidth:640}}>
      <div style={{fontSize:12,color:'var(--text-secondary)'}}>Applies to this device only — not synced.</div>
      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Theme</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))',gap:12}}>
          {Object.entries(THEMES).map(([id,t])=>(
            <div key={id} onClick={()=>onChangeTheme(id)}
              style={{cursor:'pointer',borderRadius:12,border:`1.5px solid ${theme===id?'var(--accent)':'var(--border)'}`,overflow:'hidden',transition:'border-color 120ms'}}>
              <div style={{display:'flex',height:56}}>
                {t.swatch.map((c,i)=>(<div key={i} style={{flex:1,background:c}}/>))}
              </div>
              <div style={{padding:'8px 10px',display:'flex',alignItems:'center',justifyContent:'space-between',background:'var(--bg-surface)'}}>
                <span style={{fontSize:12.5,fontWeight:600,color:'var(--text-primary)'}}>{t.label}</span>
                {theme===id && <span style={{color:'var(--accent)',fontSize:13}}>✓</span>}
              </div>
            </div>
          ))}
        </div>
        {theme==='cafe' && (
          <div style={{fontSize:12,color:'var(--text-secondary)',marginTop:10,lineHeight:1.5}}>
            Each section has its own scene, and one card style runs through them all — change them with the Ambience button at the top of any page.
          </div>
        )}
      </div>

      <div className="divider"/>

      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Glass</div>
        <GlassSetting value={glass} onChange={onChangeGlass}/>
      </div>

      <div className="divider"/>

      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Background</div>
        {theme==='cafe' ? (
          <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
            <div style={{fontSize:12.5,color:'var(--text-secondary)',lineHeight:1.5,flex:'1 1 260px'}}>
              In Study Café, each section's scene takes the place of the background image (and the cover banners). Switch theme to use them again.
            </div>
            {cafeUI && <button type="button" className="btn-ghost" onClick={cafeUI.openAmbience}>Open Ambience</button>}
          </div>
        ) : (
          <BackgroundSection background={background} onChange={onChangeBackground}/>
        )}
      </div>
    </div>
  );
}

/* ── SyncSettings (Admin → Sync tab) ── */
function SyncSettings({ onConnected, onSync, syncStatus }) {
  const [token, setToken] = useState(Sync.getToken() || '');
  const [status, setStatus] = useState('');

  const save = async e => {
    e.preventDefault();
    const t = token.trim();
    if (!t) { Sync.setToken(null); setStatus('cleared'); return; }
    Sync.setToken(t);
    setStatus('testing…');
    try {
      const remote = await Sync.load();
      setStatus('✓ Connected!');
      onConnected && onConnected(remote);
    } catch(err) {
      if (err.message === 'UNAUTHORIZED') {
        const health = await fetch('/api/health').then(r => r.json()).catch(() => ({}));
        setStatus(!health.sync_configured
          ? '✗ Server SYNC_TOKEN not set — add it in Cloudflare Pages → Settings → Environment variables (Production)'
          : '✗ Wrong token — must match SYNC_TOKEN exactly');
      } else if (err.message === 'HTTP_413') {
        setStatus('✗ Data too large to sync (over 5 MB)');
      } else if (err.message.startsWith('HTTP_5')) {
        setStatus('✗ Server error — check D1 binding in Cloudflare Pages');
      } else {
        setStatus('✗ Could not reach API');
      }
    }
  };

  return (
    <div style={{display:'flex',flexDirection:'column',gap:18,maxWidth:520}}>
      <div style={{fontSize:12,color:'var(--text-secondary)'}}>Connect to Cloudflare D1 for cross-device sync.</div>

      {Sync.configured() && onSync && (
        <div style={{padding:'12px 14px',background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:8,display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
          <div style={{fontSize:12}}>
            <span style={{color:syncStatus==='synced'?'var(--success)':syncStatus==='offline'?'var(--danger)':syncStatus==='unauth'?'var(--warning)':'var(--text-secondary)',fontWeight:600}}>
              {syncStatus==='synced'?'Synced':syncStatus==='syncing'?'Syncing…':syncStatus==='saving'?'Saving…':syncStatus==='offline'?'Offline':syncStatus==='unauth'?'Auth error':'Connected'}
            </span>
            <span style={{color:'var(--text-muted)',marginLeft:6}}>· pull latest from D1</span>
          </div>
          <button type="button" onClick={onSync}
            style={{background:'linear-gradient(135deg,var(--accent),var(--accent-strong))',border:'none',borderRadius:7,color:'#fff',fontSize:12,fontWeight:700,padding:'6px 14px',cursor:'pointer',fontFamily:'Manrope,sans-serif',flexShrink:0,display:'flex',alignItems:'center',gap:6}}>
            <svg style={{width:11,height:11,animation:(syncStatus==='syncing'||syncStatus==='saving')?'spin 0.8s linear infinite':'none'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
            </svg>
            Sync now
          </button>
        </div>
      )}

      <form onSubmit={save} style={{display:'flex',flexDirection:'column',gap:14}}>
        <div>
          <label style={{fontSize:12,color:'var(--text-secondary)',display:'block',marginBottom:6}}>Sync token <span style={{color:'var(--text-muted)'}}>(set as SYNC_TOKEN in Cloudflare Pages env vars)</span></label>
          <input className="input" type="password" value={token} onChange={e=>setToken(e.target.value)}
            placeholder="Paste your secret token…"/>
        </div>
        {status && (
          <div style={{fontSize:12,color:status.startsWith('✓')?'var(--success)':status.startsWith('✗')?'var(--danger)':'var(--warning)',wordBreak:'break-word',overflowWrap:'anywhere'}}>{status}</div>
        )}
        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
          {token && <button type="button" className="btn-ghost" onClick={()=>{Sync.setToken(null);setToken('');setStatus('cleared');}}>Disconnect</button>}
          <button type="submit" className="btn-primary">Save &amp; test</button>
        </div>
      </form>
    </div>
  );
}

/* ── NotificationsSettings (Admin → Notifications tab) ──
   Subscribe control + real diagnostics (what THIS device thinks vs. what the
   SERVER has on file — they can disagree for weeks with no error, see the
   GET handler in functions/api/push.js) + a local test notification, plus a
   view of what's coming up and what's actually fired recently. */
function NotificationsSettings({ state, update }) {
  const [notifPerm, setNotifPerm] = useState(() => ('Notification' in window) ? Notification.permission : 'denied');
  const [enabling, setEnabling]   = useState(false);
  const [deviceSub, setDeviceSub] = useState(null);   /* null=checking, false=none, PushSubscription */
  const [serverInfo, setServerInfo] = useState(null); /* null=checking, false=not registered, {updatedAt,sentToday} */
  const [pushBusy, setPushBusy]   = useState(false);
  const [msg, setMsg]             = useState(null);   /* plain string — reconnect and test share one slot */
  const [upcoming, setUpcoming]   = useState(null);
  const [history, setHistory]     = useState(null);

  const refreshDeviceStatus = useCallback(async () => {
    if (notifPerm !== 'granted' || !('serviceWorker' in navigator)) { setDeviceSub(false); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setDeviceSub(sub || false);
    } catch { setDeviceSub(false); }
  }, [notifPerm]);

  useEffect(() => { refreshDeviceStatus(); }, [refreshDeviceStatus]);

  useEffect(() => {
    if (deviceSub === null) return;
    if (!deviceSub) { setServerInfo(false); return; }
    const token = Sync.getToken();
    if (!token) { setServerInfo(false); return; }
    (async () => {
      try {
        const r = await fetch(`/api/push?id=${encodeURIComponent(deviceSub.endpoint)}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await r.json();
        setServerInfo(data.registered ? data : false);
      } catch { setServerInfo(false); }
    })();
  }, [deviceSub]);

  useEffect(() => {
    (async () => {
      if (!state?.meetings) { setUpcoming([]); return; }
      try {
        const all = [...await buildSchedule(state.meetings, state.salah), ...studyScheduleLocal(state)];
        const now = Date.now();
        setUpcoming(all.filter(n => n.fireAt > now).sort((a,b) => a.fireAt - b.fireAt).slice(0, 10));
      } catch { setUpcoming([]); }
    })();
  }, [state?.meetings, state?.salah, state?.courses, state?.flashcards, state?.studyNotify]);

  useEffect(() => { readNotificationLog().then(setHistory); }, []);

  const enableNotifications = async () => {
    if (!('Notification' in window)) return;
    setEnabling(true);
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        scheduleNotifications(state);
        await activatePush();
        await refreshDeviceStatus();
      }
    } finally { setEnabling(false); }
  };

  /* Tear the existing subscription down and build a fresh one. Unsubscribing
     first matters: if the old subscription is the broken one, re-POSTing it
     would just re-register the same dead endpoint. */
  const reconnectPush = async () => {
    setPushBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      if (old) {
        const token = Sync.getToken();
        if (token) {
          fetch('/api/push', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ endpoint: old.endpoint }),
          }).catch(()=>{});
        }
        await old.unsubscribe().catch(()=>{});
      }
      const ok = await registerPush();
      await refreshDeviceStatus();
      setMsg(ok
        ? 'Reconnected — this device is registered for background alerts.'
        : 'Could not reconnect. Check the sync token and notification permission.');
    } catch (e) {
      setMsg(e?.message || 'Could not reconnect.');
    }
    setPushBusy(false);
  };

  const sendTestNotification = async () => {
    setMsg(null);
    const ok = await showNotificationViaSW('Test notification', 'If you can see this, notifications are working on this device.', 'folio-test');
    setMsg(ok ? 'Sent — check your notification tray.' : 'Could not show a test notification.');
  };

  const fmtWhen = ms => new Date(ms).toLocaleString([], { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });

  return (
    <div style={{display:'flex',flexDirection:'column',gap:22,maxWidth:640}}>
      {notifPerm !== 'granted' ? (
        <div style={{background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:10,padding:'14px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
          <div>
            <div style={{fontSize:13,fontWeight:600}}>Notifications are off</div>
            <div style={{fontSize:11,color:'var(--text-secondary)',marginTop:2}}>Enable them for meeting, prayer-time and study reminders, even when Folio isn't open.</div>
          </div>
          <button className="btn-primary" onClick={enableNotifications} disabled={enabling}>{enabling ? 'Requesting…' : 'Enable notifications'}</button>
        </div>
      ) : (
        <div>
          <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Status</div>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <div style={{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:8}}>
              <span style={{fontSize:12,color:'var(--text-secondary)',flex:1}}>This device</span>
              {deviceSub===null && <span style={{fontSize:11,color:'var(--text-muted)'}}>checking…</span>}
              {deviceSub===false && <span style={{fontSize:11,color:'var(--text-muted)'}}>Not registered</span>}
              {deviceSub && <span style={{fontSize:11,fontWeight:700,color:'var(--warning)',background:'rgba(245,158,11,0.1)',border:'1px solid rgba(245,158,11,0.3)',borderRadius:4,padding:'2px 8px'}}>ACTIVE</span>}
            </div>
            <div style={{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:8,flexWrap:'wrap'}}>
              <span style={{fontSize:12,color:'var(--text-secondary)',flex:1,minWidth:80}}>Server</span>
              {serverInfo===null && <span style={{fontSize:11,color:'var(--text-muted)'}}>checking…</span>}
              {serverInfo===false && <span style={{fontSize:11,color:'var(--text-muted)'}}>Not registered</span>}
              {serverInfo && (
                <span style={{fontSize:11,color:'var(--text-secondary)'}}>
                  Confirmed {fmtWhen(serverInfo.updatedAt)} · {serverInfo.sentToday} sent today
                </span>
              )}
            </div>
            {/* A push subscription can be silently invalidated by the browser
                (site data cleared, PWA reinstalled, key rotation) and there's
                no event for most of these cases — the device just stops
                receiving. Re-subscribing is the fix. */}
            <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
              <button type="button" className="btn-ghost" onClick={reconnectPush} disabled={pushBusy}>{pushBusy ? 'Reconnecting…' : 'Reconnect'}</button>
              <button type="button" className="btn-ghost" onClick={sendTestNotification}>Send test notification</button>
            </div>
            {msg && <div data-testid="push-msg" style={{fontSize:11,color:'var(--text-secondary)',padding:'6px 10px',background:'var(--bg-surface)',border:'1px solid var(--border)',borderRadius:6}}>{msg}</div>}
          </div>
        </div>
      )}

      <div className="divider"/>

      {(() => {
        /* Study reminders: what's due to revise, and courses running out of
           time. Synced (state.studyNotify), so the push Worker sends them too. */
        const cfg = studyNotifyConfig(state);
        const set = patch => update && update('studyNotify', { ...cfg, ...patch });
        const today = studyScheduleLocal({ ...state, studyNotify: { ...cfg, on: true } });
        const passed = (() => { const [h, m] = cfg.time.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime() <= Date.now(); })();
        return (
          <div className="study-notify">
            <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Study reminders</div>
            <label className="sn-row">
              <input type="checkbox" checked={cfg.on} onChange={e => set({ on: e.target.checked })} aria-label="Study reminders"/>
              <span style={{flex:1}}>Remind me about study every day at</span>
              <input type="time" aria-label="Study reminder time" value={cfg.time} disabled={!cfg.on} onChange={e => e.target.value && set({ time: e.target.value })} className="input" style={{width:136}}/>
            </label>
            <div style={{display:'flex',flexDirection:'column',gap:6,marginTop:8,opacity:cfg.on?1:.5}}>
              <label className="sn-row sub">
                <input type="checkbox" checked={cfg.revise} disabled={!cfg.on} onChange={e => set({ revise: e.target.checked })}/>
                <span>Lessons and flashcards due a revision</span>
              </label>
              <label className="sn-row sub">
                <input type="checkbox" checked={cfg.deadlines} disabled={!cfg.on} onChange={e => set({ deadlines: e.target.checked })}/>
                <span>Courses running out of time — 2 weeks, 1 week, 3 days and 1 day before the end date (or aim), on the day, and the day after if lessons are left</span>
              </label>
            </div>
            <div style={{fontSize:11.5,color:'var(--text-secondary)',margin:'12px 0 6px'}}>
              {!cfg.on ? 'Off — nothing study-related will be sent.'
                : !today.length ? 'Nothing to remind you about today.'
                : `Today${passed ? ` (${cfg.time} has passed — these were due then)` : ` at ${cfg.time}`}:`}
            </div>
            {cfg.on && today.map(n => (
              <div key={n.id} className="sn-preview" data-testid="study-preview">
                <div style={{fontWeight:600,color:'var(--text-primary)'}}>{n.title}</div>
                <div style={{color:'var(--text-secondary)'}}>{n.body}</div>
              </div>
            ))}
            {notifPerm !== 'granted' && cfg.on && <div style={{fontSize:11.5,color:'var(--warning)',marginTop:6}}>Turn notifications on above to get these.</div>}
          </div>
        );
      })()}

      <div className="divider"/>

      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Upcoming</div>
        {!upcoming?.length ? (
          <div style={{fontSize:12,color:'var(--text-muted)'}}>Nothing scheduled in the next 14 days.</div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {upcoming.map(n=>(
              <div key={n.id} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'6px 10px',background:'var(--bg-surface)',borderRadius:7,fontSize:12}}>
                <span style={{color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{n.title}</span>
                <span style={{color:'var(--text-muted)',flexShrink:0,fontFamily:'"JetBrains Mono",monospace'}}>{fmtWhen(n.fireAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Recently delivered</div>
        {!history?.length ? (
          <div style={{fontSize:12,color:'var(--text-muted)'}}>Nothing delivered on this device yet.</div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {history.map((n,i)=>(
              <div key={i} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'6px 10px',background:'var(--bg-surface)',borderRadius:7,fontSize:12}}>
                <span style={{color:'var(--text-primary)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{n.title}</span>
                <span style={{color:'var(--text-muted)',flexShrink:0,fontFamily:'"JetBrains Mono",monospace'}}>{fmtWhen(n.firedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── DataSettings (Admin → Data tab) ── */
function DataSettings({ state, hydrate, replaceState }) {
  const [confirmClear, setConfirmClear] = useState(null); /* 'data' | 'cache' | null */
  const [pendingImportFile, setPendingImportFile] = useState(null);
  const [importMsg, setImportMsg] = useState(null);
  const fileInputRef = useRef(null);

  const exportState = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `folio-backup-${todayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const confirmImport = async () => {
    if (!pendingImportFile) return;
    try {
      const parsed = JSON.parse(await pendingImportFile.text());
      replaceState(tombMissing(state, hydrate(parsed)));
      setImportMsg({ text: 'Backup restored.' });
    } catch {
      setImportMsg({ text: "Could not read that file — is it a folio backup JSON?", error: true });
    }
    setPendingImportFile(null);
  };

  const clearLocalData = () => {
    Cache.drop();
    localStorage.removeItem('folio_v1');
    window.location.reload();
  };
  /* the build this page is running — stamped into the app.js address */
  const runningBuild = (document.querySelector('script[src*="app.js?v="]')?.getAttribute('src') || '').split('v=')[1] || 'dev';
  const [updMsg, setUpdMsg] = useState('');
  const checkForUpdate = async () => {
    setUpdMsg('Checking…');
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) { setUpdMsg('Updates arrive when you reload.'); return; }
      await reg.update();
      setUpdMsg(reg.installing || reg.waiting ? 'New version found — downloading; the Reload banner will appear.' : 'You’re on the latest version.');
    } catch { setUpdMsg('Couldn’t check — are you offline?'); }
  };
  const clearCacheAndReload = async () => {
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
      await Promise.all(regs.map(r => r.unregister()));
    }
    const keys = await caches.keys().catch(() => []);
    await Promise.all(keys.map(k => caches.delete(k)));
    /* A unique address rather than reload(): reload() can be answered from the
       browser's own cache (iOS keeps the old page and scripts around), so the
       "fresh" load wasn't. boot.js strips the parameter again. */
    window.location.replace('/?refresh=' + Date.now());
  };

  return (
    <div style={{display:'flex',flexDirection:'column',gap:22,maxWidth:560}}>
      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Backup</div>
        <div style={{fontSize:12,color:'var(--text-secondary)',marginBottom:10}}>Download everything as a JSON file, or restore from one.</div>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            <button type="button" className="btn-ghost" onClick={exportState}>Export data</button>
            {!pendingImportFile && (
              <button type="button" className="btn-ghost" onClick={()=>fileInputRef.current?.click()}>Import data…</button>
            )}
            <input ref={fileInputRef} type="file" accept="application/json" style={{display:'none'}}
              onChange={e=>{ const f=e.target.files?.[0]; e.target.value=''; setImportMsg(null); if (f) setPendingImportFile(f); }}/>
          </div>
          {pendingImportFile && (
            <div style={{display:'flex',gap:6,alignItems:'center'}}>
              <span style={{fontSize:11,color:'var(--warning)',flex:1}}>Restoring "{pendingImportFile.name}" replaces current data — anything it doesn't have will be deleted on next sync.</span>
              <button type="button" onClick={()=>setPendingImportFile(null)} className="btn-ghost" style={{fontSize:11,padding:'4px 10px'}}>Cancel</button>
              <button type="button" onClick={confirmImport}
                style={{background:'var(--warning)',border:'none',borderRadius:6,color:'var(--bg-app)',fontSize:11,fontWeight:700,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Confirm restore</button>
            </div>
          )}
          {importMsg && <div style={{fontSize:11,color:importMsg.error?'var(--danger)':'var(--success)'}}>{importMsg.text}</div>}
        </div>
      </div>

      <div className="divider"/>

      <div>
        <div style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'var(--text-muted)',textTransform:'uppercase',marginBottom:10}}>Reset</div>
        <div style={{fontSize:12,color:'var(--text-secondary)',marginBottom:10}}>Use these if the PWA is showing stale data or won't load correctly.</div>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {confirmClear === 'data' ? (
            <div style={{display:'flex',gap:6,alignItems:'center'}}>
              <span style={{fontSize:11,color:'var(--warning)',flex:1}}>This will delete local data and reload — sync will pull it back if connected.</span>
              <button type="button" onClick={()=>setConfirmClear(null)} className="btn-ghost" style={{fontSize:11,padding:'4px 10px'}}>Cancel</button>
              <button type="button" onClick={clearLocalData}
                style={{background:'var(--warning)',border:'none',borderRadius:6,color:'var(--bg-app)',fontSize:11,fontWeight:700,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Confirm</button>
            </div>
          ) : (
            <button type="button" onClick={()=>setConfirmClear('data')}
              style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:7,color:'var(--text-secondary)',fontSize:12,padding:'7px 12px',cursor:'pointer',textAlign:'left',fontFamily:'Manrope,sans-serif',transition:'all 120ms'}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--warning)';e.currentTarget.style.color='var(--warning)'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border-strong)';e.currentTarget.style.color='var(--text-secondary)'}}>
              Clear local data &amp; reload
              <span style={{display:'block',fontSize:10,color:'var(--text-muted)',marginTop:1}}>Removes cached app state — re-pulled from D1 on next open</span>
            </button>
          )}

          <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',fontSize:12,color:'var(--text-secondary)'}}>
            <span>Version <b style={{fontFamily:'"JetBrains Mono",monospace',color:'var(--text-primary)'}} data-build={runningBuild}>{runningBuild}</b></span>
            <button type="button" className="btn-ghost" style={{fontSize:11.5,padding:'4px 10px'}} onClick={checkForUpdate}>Check for updates</button>
            {updMsg && <span role="status" style={{fontSize:11.5}}>{updMsg}</span>}
          </div>

          {confirmClear === 'cache' ? (
            <div style={{display:'flex',gap:6,alignItems:'center'}}>
              <span style={{fontSize:11,color:'var(--danger)',flex:1}}>This unregisters the service worker and clears all caches. App will reload fresh.</span>
              <button type="button" onClick={()=>setConfirmClear(null)} className="btn-ghost" style={{fontSize:11,padding:'4px 10px'}}>Cancel</button>
              <button type="button" onClick={clearCacheAndReload}
                style={{background:'var(--danger)',border:'none',borderRadius:6,color:'#fff',fontSize:11,fontWeight:700,padding:'4px 10px',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>Confirm</button>
            </div>
          ) : (
            <button type="button" onClick={()=>setConfirmClear('cache')}
              style={{background:'none',border:'1px solid var(--border-strong)',borderRadius:7,color:'var(--text-secondary)',fontSize:12,padding:'7px 12px',cursor:'pointer',textAlign:'left',fontFamily:'Manrope,sans-serif',transition:'all 120ms'}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--danger)';e.currentTarget.style.color='var(--danger)'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border-strong)';e.currentTarget.style.color='var(--text-secondary)'}}>
              Clear PWA cache &amp; reload
              <span style={{display:'block',fontSize:10,color:'var(--text-muted)',marginTop:1}}>Unregisters service worker and wipes all cached assets — fixes stale PWA installs</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── floating media panel ───────────────────────────────────────────────────
   One draggable, resizable window for both kinds of media a note can carry:
     • YouTube — the official embedded player (IFrame Player API), nothing is
       downloaded;
     • audio   — a lecture recording Folio kept, stored as ~4.5-minute
       segments in R2 and played back as one continuous timeline.
   It lives at App level, like the Pomodoro widget, so it keeps playing while
   you move between notes. Position and size are remembered per device. */
const MEDIA_RECT_KEY = 'folio_media_rect';
const MEDIA_RATE_KEY = 'folio_media_rate';
const MEDIA_HEADER_H = 38;
const MEDIA_AUDIO_H  = 172;
const openMedia = detail => { try { window.dispatchEvent(new CustomEvent('folio-media', { detail })); } catch {} };

const loadMediaRect = () => {
  try {
    const r = JSON.parse(localStorage.getItem(MEDIA_RECT_KEY));
    if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite)) return r;
  } catch {}
  return null;
};

/* ── YouTube ── */
let _ytApi = null;
function ytApi() {
  if (_ytApi) return _ytApi;
  _ytApi = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch {} resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { _ytApi = null; reject(new Error('Couldn’t load the YouTube player — are you offline?')); };
    document.head.appendChild(s);
  });
  return _ytApi;
}
const YT_ERRORS = {
  2:   'That video link isn’t valid.',
  5:   'The player hit an error — try again.',
  100: 'This video was removed or is private.',
  101: 'The video’s owner doesn’t allow it to play outside YouTube.',
  150: 'The video’s owner doesn’t allow it to play outside YouTube.',
  153: 'YouTube couldn’t identify Folio as the page embedding the video.',
};

function YouTubePlayer({ videoId, seekReq, onTime, interacting, onBlocked }) {
  const host = useRef(null), player = useRef(null), ready = useRef(false), pending = useRef(null);
  const blockedRef = useRef(onBlocked);
  blockedRef.current = onBlocked;
  const [error, setError]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let dead = false, timer = null;
    ready.current = false; setError(null); setLoading(true);
    ytApi().then(YT => {
      if (dead || !host.current) return;
      const mount = document.createElement('div');
      host.current.textContent = '';
      host.current.appendChild(mount);
      player.current = new YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        videoId, width:'100%', height:'100%',
        /* origin is what YouTube uses to identify the embedding page; without it
           (or a Referer) it refuses to play (error 153). */
        playerVars: { playsinline:1, rel:0, modestbranding:1, enablejsapi:1, origin: location.origin },
        events: {
          onReady: () => {
            if (dead) return;
            ready.current = true; setLoading(false);
            if (pending.current != null) {
              const t = pending.current; pending.current = null;
              try { player.current.seekTo(t, true); player.current.playVideo(); } catch {}
            }
            timer = setInterval(() => { try { onTime(player.current.getCurrentTime()); } catch {} }, 500);
          },
          onError: e => {
            if (dead) return;
            setError(YT_ERRORS[e.data] || `YouTube error ${e.data}`);
            /* The owner/label blocks embedding. oEmbed says "embeddable" for many such
               videos (music especially), so the player's own verdict is the one to trust. */
            if (e.data === 101 || e.data === 150) blockedRef.current?.();
          },
        },
      });
    }).catch(e => { if (!dead) setError(e.message); });
    return () => {
      dead = true; clearInterval(timer);
      try { player.current?.destroy(); } catch {}
      player.current = null; ready.current = false;
    };
  }, [videoId]);

  useEffect(() => {
    if (!seekReq) return;
    if (ready.current && player.current) { try { player.current.seekTo(seekReq.t, true); player.current.playVideo(); } catch {} }
    else pending.current = seekReq.t;
  }, [seekReq?.nonce]);

  const cover = { position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10, padding:16, textAlign:'center', fontSize:13 };
  return (
    <div style={{position:'relative',width:'100%',aspectRatio:'16 / 9',background:'#000',flexShrink:0,pointerEvents:interacting?'none':'auto'}}>
      <div ref={host} style={{position:'absolute',inset:0}}/>
      {loading && !error && <div style={{...cover,color:'rgba(255,255,255,.6)'}}>Loading player…</div>}
      {error && (
        <div style={{...cover,color:'#fff',background:'#0b0b0e'}}>
          <div>{error}</div>
          <a className="btn-primary" style={{textDecoration:'none'}} target="_blank" rel="noopener noreferrer"
            href={`https://www.youtube.com/watch?v=${videoId}`}>Open on YouTube ↗︎</a>
        </div>
      )}
    </div>
  );
}

/* ── recording playback ──
   A recording kept earlier is several independent files, so playback is a
   single <audio> element swapped between parts on a virtual timeline: the
   slider spans the whole recording, seeks pick the part and offset, and the
   next part is fetched while the current one plays. Part lengths were measured
   when it was recorded — a MediaRecorder file has no reliable duration. */
function AudioRecordingPlayer({ item, seekReq, onTime }) {
  const parts = item.parts || [];
  const offsets = useMemo(() => { let a = 0; return parts.map(p => { const o = a; a += p.ms || 0; return o; }); }, [item.id]);
  const total   = useMemo(() => parts.reduce((s, p) => s + (p.ms || 0), 0), [item.id]);
  const audio   = useRef(null);
  const cur     = useRef({ i:-1, token:0, switching:false });
  const rateRef = useRef(1);
  const api     = useRef({});
  const [pos, setPos]         = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState(null);
  const [rate, setRate]       = useState(() => {
    try { const v = Number(localStorage.getItem(MEDIA_RATE_KEY)); return v >= .5 && v <= 3 ? v : 1; } catch { return 1; }
  });
  rateRef.current = rate;

  const partAt = ms => { for (let k = parts.length - 1; k >= 0; k--) if (offsets[k] <= ms) return k; return 0; };

  const loadPart = async (i, atMs, play) => {
    const a = audio.current;
    if (!a || !parts[i]) return;
    const token = ++cur.current.token;
    cur.current.i = i; cur.current.switching = !!play;
    setLoading(true); setErr(null);
    try {
      const url = await Files.url(parts[i].key);
      if (token !== cur.current.token) return;
      a.src = url;
      /* Loading a new source resets the rate to the default, so set both. */
      a.defaultPlaybackRate = rateRef.current; a.playbackRate = rateRef.current;
      await new Promise((res, rej) => {
        const done = () => { a.removeEventListener('loadedmetadata', ok); a.removeEventListener('error', bad); };
        const ok  = () => { done(); res(); };
        const bad = () => { done(); rej(new Error('This part of the recording couldn’t be loaded')); };
        a.addEventListener('loadedmetadata', ok); a.addEventListener('error', bad);
      });
      if (token !== cur.current.token) return;
      if (atMs > 0) a.currentTime = atMs / 1000;
      setLoading(false); setPos(offsets[i] + atMs);
      if (play) await a.play();
      if (parts[i + 1]) Files.url(parts[i + 1].key).catch(() => {});   /* warm the next part */
    } catch (e) {
      if (token !== cur.current.token) return;
      setLoading(false); cur.current.switching = false; setPlaying(false);
      setErr(e?.name === 'NotAllowedError' ? 'Press play to start' : (e?.message || 'Playback failed'));
    }
  };

  const seekTo = (ms, play) => {
    ms = Math.max(0, Math.min(total, ms));
    const i = partAt(ms), at = Math.max(0, ms - offsets[i]), a = audio.current;
    if (cur.current.i === i && a?.src) {
      a.currentTime = at / 1000; setPos(ms);
      if (play) { cur.current.switching = true; a.play().catch(() => {}); }
    } else loadPart(i, at, play ?? playing);
  };
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (!a.src || cur.current.i < 0) { loadPart(0, 0, true); return; }
    if (pos >= total - 50) { seekTo(0, true); return; }
    if (a.paused) { cur.current.switching = true; setPlaying(true); a.play().catch(() => { cur.current.switching = false; setPlaying(false); }); }
    else { cur.current.switching = false; a.pause(); }
  };
  const skip = s => seekTo(pos + s * 1000, playing);
  api.current = { toggle, skip, seekTo };

  useEffect(() => {
    loadPart(0, 0, false);
    return () => { cur.current.token++; try { audio.current?.pause(); } catch {} };
  }, [item.id]);
  useEffect(() => { if (seekReq) seekTo(seekReq.t * 1000, true); }, [seekReq?.nonce]);
  useEffect(() => {
    const a = audio.current;
    if (a) { a.defaultPlaybackRate = rate; a.playbackRate = rate; }
    try { localStorage.setItem(MEDIA_RATE_KEY, String(rate)); } catch {}
  }, [rate]);

  /* Lock-screen / headset controls. */
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: item.title || 'Recording', artist: 'Folio' });
      navigator.mediaSession.setActionHandler('play',  () => api.current.toggle());
      navigator.mediaSession.setActionHandler('pause', () => api.current.toggle());
      navigator.mediaSession.setActionHandler('seekbackward', () => api.current.skip(-15));
      navigator.mediaSession.setActionHandler('seekforward',  () => api.current.skip(15));
    } catch {}
    return () => { try { ['play','pause','seekbackward','seekforward'].forEach(k => navigator.mediaSession.setActionHandler(k, null)); } catch {} };
  }, [item.id]);

  const btn = { width:40, height:40, borderRadius:99, border:'1px solid var(--glass-edge)', background:'var(--fill)', color:'var(--text-primary)',
                cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, fontFamily:'Manrope,sans-serif', flexShrink:0 };
  return (
    <div style={{padding:'14px 16px',display:'flex',flexDirection:'column',gap:8,flexShrink:0}}>
      <audio ref={audio} preload="auto" playsInline style={{display:'none'}}
        onTimeUpdate={() => {
          const a = audio.current, i = cur.current.i;
          if (!a || i < 0) return;
          const ms = offsets[i] + Math.min(a.currentTime * 1000, parts[i].ms || Infinity);
          setPos(ms); onTime(ms / 1000);
        }}
        onPlaying={() => { cur.current.switching = false; setPlaying(true); }}
        onPause={() => {
          /* A part finishing fires pause then ended; don't flash "paused" between parts. */
          if (audio.current?.ended && cur.current.i + 1 < parts.length) return;
          if (!cur.current.switching) setPlaying(false);
        }}
        onEnded={() => {
          const i = cur.current.i;
          if (i + 1 < parts.length) loadPart(i + 1, 0, true);
          else { cur.current.switching = false; setPlaying(false); setPos(total); }
        }}/>
      <input type="range" className="glass-slider" aria-label="Seek" min="0" max={Math.max(1, Math.round(total / 1000))} step="1"
        value={Math.min(Math.round(pos / 1000), Math.max(1, Math.round(total / 1000)))}
        style={{'--pct':`${total ? Math.min(100, pos / total * 100) : 0}%`}}
        onChange={e => seekTo(+e.target.value * 1000)}/>
      <div style={{display:'flex',justifyContent:'space-between',fontSize:11.5,color:'var(--text-secondary)',fontVariantNumeric:'tabular-nums',marginTop:-6}}>
        <span>{fmtClock(pos / 1000)}</span><span>{fmtClock(total / 1000)}</span>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:10}}>
        <button style={btn} title="Back 15 seconds" aria-label="Back 15 seconds" onClick={()=>skip(-15)}>↺15</button>
        <button style={{...btn,width:48,height:48,background:'var(--accent)',border:'none',color:'#fff',fontSize:16}}
          aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>{loading && !playing ? '…' : playing ? '❚❚' : '▶︎'}</button>
        <button style={btn} title="Forward 15 seconds" aria-label="Forward 15 seconds" onClick={()=>skip(15)}>15↻</button>
        <span style={{flex:1}}/>
        <select className="input" aria-label="Playback speed" style={{width:'auto',padding:'6px 8px',fontSize:12}} value={rate} onChange={e=>setRate(+e.target.value)}>
          {[0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map(r => <option key={r} value={r}>{r}×</option>)}
        </select>
      </div>
      {err && <div style={{fontSize:12,color:'var(--danger)'}}>{err}</div>}
    </div>
  );
}

/* ── transcript beside the player: highlights the current line, click to seek ── */
const TranscriptRow = React.memo(function TranscriptRow({ l, i, active, onSeek }) {
  if (l.t == null) return <div style={{padding:'3px 8px',fontSize:12.5,lineHeight:1.55,color:'var(--text-tertiary)'}}>{l.text}</div>;
  return (
    <button data-i={i} onClick={() => onSeek(l.t)}
      style={{display:'flex',gap:8,width:'100%',textAlign:'left',padding:'4px 8px',borderRadius:'var(--r-xs)',border:'none',cursor:'pointer',
        fontFamily:'Manrope,sans-serif',fontSize:12.5,lineHeight:1.55,
        background:active ? 'var(--accent-soft)' : 'transparent', color:active ? 'var(--text-primary)' : 'var(--text-tertiary)'}}>
      <span style={{color:'var(--accent)',fontVariantNumeric:'tabular-nums',flexShrink:0,minWidth:38,fontWeight:600}}>{fmtClock(l.t)}</span>
      <span>{l.text}</span>
    </button>
  );
});

function TranscriptFollower({ lines, now, onSeek }) {
  const ref = useRef(null);
  const [follow, setFollow] = useState(true);
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t == null) continue;
    if (lines[i].t <= now + 0.3) active = i; else break;
  }
  useEffect(() => {
    if (!follow || active < 0) return;
    ref.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block:'nearest', behavior:'smooth' });
  }, [active, follow]);
  return (
    <div style={{flex:1,minHeight:0,display:'flex',flexDirection:'column',borderTop:'1px solid var(--glass-border)'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'6px 10px 2px'}}>
        <span style={{fontSize:11,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',color:'var(--text-muted)'}}>Transcript</span>
        <button className={`pill${follow?' on':''}`} style={{padding:'2px 10px',fontSize:11}} onClick={()=>setFollow(v=>!v)}>Follow</button>
      </div>
      <div ref={ref} className="scrollbar" style={{flex:1,minHeight:0,overflow:'auto',padding:'0 4px 8px'}}>
        {lines.map((l, i) => <TranscriptRow key={i} l={l} i={i} active={i === active} onSeek={onSeek}/>)}
      </div>
    </div>
  );
}

/* A note's transcript as parsed lines — from its text/plain attachment, or
   from the "## Transcript" section when R2 wasn't available at save time. */
function useNoteTranscript(note, item) {
  const [lines, setLines] = useState([]);
  const file = mediaTranscriptFile(note, item);
  const fallback = file || (note?.media || []).some(m => m.transcriptKey) ? '' : (note?.body || '');
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        let text = '';
        if (file) text = await attachmentText(file);
        else { const m = fallback.match(/## Transcript\n\n([\s\S]*)$/); text = m ? m[1] : ''; }
        if (!dead) setLines(parseTranscript(text));
      } catch { if (!dead) setLines([]); }
    })();
    return () => { dead = true; };
  }, [note?.id, item?.id, file?.key, fallback]);
  return lines;
}

function MediaPanel({ req, state, update, isMobile, onClose }) {
  const note   = state.notes.find(n => n.id === req.noteId);
  const item   = note?.media?.find(m => m.id === req.itemId);
  const isVideo = item?.kind === 'youtube';
  const lines  = useNoteTranscript(note, item);
  const [now, setNow]               = useState(0);
  const [minimized, setMinimized]   = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [vp, setVp]                 = useState(() => ({ w: window.innerWidth || 1280, h: window.innerHeight || 800 }));
  const [rect, setRect]             = useState(loadMediaRect);
  const [localSeek, setLocalSeek]   = useState(null);
  const drag = useRef(null);

  useEffect(() => { if (!item) onClose(); }, [!!item]);
  useEffect(() => { setNow(0); }, [item?.id]);
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth || 1280, h: window.innerHeight || 800 });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  if (!item) return null;

  const minH = w => MEDIA_HEADER_H + (isVideo ? Math.round(w * 9 / 16) : MEDIA_AUDIO_H);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fit = r => {
    const w = clamp(r.w, 300, Math.max(300, vp.w - 16));
    const h = clamp(r.h, minH(w), Math.max(minH(w), vp.h - 16));
    return { w, h, x: clamp(r.x, 80 - w, vp.w - 80), y: clamp(r.y, 0, vp.h - MEDIA_HEADER_H) };
  };
  const initial = () => {
    const w = Math.min(460, vp.w - 32), h = minH(w) + (isVideo ? 230 : 210);
    /* Sits above the Pomodoro widget's corner by default. */
    return { w, h, x: vp.w - w - 20, y: Math.max(16, vp.h - h - 96) };
  };
  const eff = fit(rect || initial());

  const seekReq = req.seek != null ? { t: req.seek, nonce: req.nonce } : null;
  const seekFromTranscript = t => setLocalSeek({ t, nonce: Date.now() });
  /* Remember that this video can't be embedded, so its card offers "Open ↗︎" next time. */
  const markBlocked = () => {
    if (item.embeddable === false || !note) return;
    update('notes', prev => prev.map(n => n.id === note.id
      ? { ...n, media: (n.media || []).map(m => m.id === item.id ? { ...m, embeddable:false } : m), updated: Date.now() } : n));
  };
  const activeSeek = localSeek && (!seekReq || localSeek.nonce > seekReq.nonce) ? localSeek : seekReq;

  const down = kind => e => {
    if (isMobile) return;
    if (kind === 'move' && e.target.closest('button,a')) return;
    if (kind === 'size') e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, sx: e.clientX, sy: e.clientY, r: { ...eff } };
    setInteracting(true);
  };
  const move = e => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    setRect(d.kind === 'move' ? { ...d.r, x: d.r.x + dx, y: d.r.y + dy } : { ...d.r, w: d.r.w + dx, h: d.r.h + dy });
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null; setInteracting(false);
    setRect(r => { const c = fit(r); try { localStorage.setItem(MEDIA_RECT_KEY, JSON.stringify(c)); } catch {} return c; });
  };
  const handlers = { onPointerMove: move, onPointerUp: up, onPointerCancel: up };

  const mobileVideoH = Math.round((vp.w - 16) * 9 / 16);
  const style = isMobile
    ? { left:8, right:8, bottom:'calc(var(--nav-total) + 8px)',
        height: minimized ? MEDIA_HEADER_H : MEDIA_HEADER_H + (isVideo ? mobileVideoH : MEDIA_AUDIO_H) + (lines.length ? 150 : 0) }
    : { left:eff.x, top:eff.y, width:eff.w, height: minimized ? MEDIA_HEADER_H : eff.h };

  return (
    <div className="media-panel" role="dialog" aria-label={item.title || 'Media player'} style={style}>
      <div {...handlers} onPointerDown={down('move')} onDoubleClick={()=>setMinimized(v=>!v)}
        style={{height:MEDIA_HEADER_H,flexShrink:0,display:'flex',alignItems:'center',gap:8,padding:'0 6px 0 12px',
          cursor:isMobile?'default':(interacting?'grabbing':'grab'),userSelect:'none',touchAction:'none',borderBottom:minimized?'none':'1px solid var(--glass-border)'}}>
        <span style={{fontSize:14}}>{isVideo ? '▶️' : '🎙️'}</span>
        <span style={{flex:1,minWidth:0,fontSize:12.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={item.title}>{item.title || (isVideo ? 'YouTube video' : 'Recording')}</span>
        <button className="icon-btn" title={minimized ? 'Expand' : 'Minimise'} aria-label={minimized ? 'Expand' : 'Minimise'} onClick={()=>setMinimized(v=>!v)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">{minimized ? <polyline points="6 15 12 9 18 15"/> : <line x1="5" y1="12" x2="19" y2="12"/>}</svg>
        </button>
        <button className="icon-btn" title="Close" aria-label="Close player" onClick={onClose}>{Ic.x}</button>
      </div>
      <div style={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
        {isVideo
          ? <YouTubePlayer videoId={item.videoId} seekReq={activeSeek} onTime={setNow} interacting={interacting} onBlocked={markBlocked}/>
          : <AudioRecordingPlayer item={item} seekReq={activeSeek} onTime={setNow}/>}
        {lines.length > 0 && <TranscriptFollower lines={lines} now={now} onSeek={seekFromTranscript}/>}
      </div>
      {!isMobile && !minimized && (
        <div {...handlers} onPointerDown={down('size')} title="Drag to resize" aria-hidden="true"
          style={{position:'absolute',right:0,bottom:0,width:22,height:22,cursor:'nwse-resize',touchAction:'none',display:'flex',alignItems:'flex-end',justifyContent:'flex-end',padding:4}}>
          <svg viewBox="0 0 10 10" width="10" height="10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" style={{color:'var(--text-muted)'}}><line x1="9" y1="2" x2="2" y2="9"/><line x1="9" y1="6" x2="6" y2="9"/></svg>
        </div>
      )}
    </div>
  );
}

/* ── YouTube lookup: link → title/channel (+ captions if YouTube allows) ── */
const YT_REASONS = {
  blocked:     'YouTube won’t hand captions to Folio’s server. Use the free “Send to Folio” bookmark below, or paste the transcript: on YouTube, “…more” → “Show transcript”, copy everything.',
  no_captions: 'This video has no captions, so there’s no transcript to pick up. You can still watch it here, or paste your own notes below.',
  unavailable: 'This video is unavailable (private or removed).',
  failed:      'Couldn’t read the captions. You can paste the transcript below instead (…more → Show transcript on YouTube).',
  offline:     'Couldn’t reach Folio’s server, so no details were fetched. You can still add the video and paste a transcript.',
};
/* GET /api/youtube?v= — guarded by the sync token like every other call. */
async function youtubeLookup(id) {
  const token = Sync.getToken();
  if (!token) throw new Error('NO_TOKEN');
  const r = await fetch(`/api/youtube?v=${encodeURIComponent(id)}`, { headers: { Authorization:`Bearer ${token}` } });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('UNAUTHORIZED');
  if (!r.ok) throw new Error(data.message || data.error || `HTTP_${r.status}`);
  return data;
}
const lookupErrorLabel = err => {
  const m = err?.message;
  if (m === 'NO_TOKEN') return 'Set up sync first — looking up a video goes through your Folio server (Admin → Sync)';
  if (m === 'UNAUTHORIZED') return 'Not authorised — check your sync token';
  if (m === 'Failed to fetch' || m === 'Load failed') return 'Offline — looking up a video needs a connection';
  return m || 'Something went wrong';
};

function YouTubeSource({ cta, ctaNoTranscript, onCreate, autoFocus }) {
  const [url, setUrl]       = useState('');
  const [busy, setBusy]     = useState(false);
  const [err, setErr]       = useState(null);
  const [meta, setMeta]     = useState(null);
  const [pasted, setPasted] = useState('');
  const apiLines    = meta?.transcript?.length ? meta.transcript : null;
  const pastedLines = useMemo(() => pasted.trim() ? parsePastedTranscript(pasted) : [], [pasted]);
  const lines = apiLines || (pastedLines.length ? pastedLines : null);
  const stamped = pastedLines.some(l => l.t != null);

  const lookup = async () => {
    const id = parseYouTubeId(url);
    if (!id) { setErr('Paste a YouTube link — youtube.com/watch?v=…, youtu.be/…'); return; }
    setBusy(true); setErr(null); setMeta(null);
    try { setMeta(await youtubeLookup(id)); }
    catch (e) {
      setMeta({ videoId:id, title:'', author:'', embeddable:true, transcript:null, reason:'offline' });
      setErr(lookupErrorLabel(e));
    }
    setBusy(false);
  };

  return (
    <div>
      <div style={{display:'flex',gap:8}}>
        <input className="input" autoFocus={autoFocus} placeholder="https://www.youtube.com/watch?v=…" value={url}
          onChange={e=>{ setUrl(e.target.value); setMeta(null); setErr(null); }}
          onKeyDown={e=>{ if (e.key === 'Enter') { e.preventDefault(); lookup(); } }}/>
        <button className="btn-primary" disabled={busy || !url.trim()} onClick={lookup} style={{flexShrink:0}}>{busy ? 'Looking…' : 'Look up'}</button>
      </div>
      {err && <div style={{fontSize:12.5,color:'var(--danger)',marginTop:8}}>{err}</div>}

      {meta && (
        <div style={{marginTop:12}}>
          <div className="row-soft" style={{marginBottom:10}}>
            <img alt="" src={`https://i.ytimg.com/vi/${meta.videoId}/mqdefault.jpg`} style={{width:96,height:54,objectFit:'cover',borderRadius:'var(--r-xs)',background:'#000',flexShrink:0}}/>
            <div style={{minWidth:0}}>
              <div style={{fontSize:13,fontWeight:600,lineHeight:1.35}}>{meta.title || 'YouTube video'}</div>
              <div style={{fontSize:11.5,color:'var(--text-muted)'}}>{meta.author || meta.videoId}</div>
            </div>
          </div>
          {meta.embeddable === false && (
            <div style={{fontSize:12.5,color:'var(--warning)',marginBottom:8}}>
              The owner doesn’t allow this video to play inside other apps, so Folio can only link to it on YouTube. A transcript still works.
            </div>
          )}
          {apiLines
            ? <div style={{fontSize:12.5,color:'var(--success)',marginBottom:8}}>
                ✓ Captions found{meta.language ? ` (${meta.language})` : ''} · {apiLines.length} lines
              </div>
            : (<>
                <div style={{fontSize:12.5,color:'var(--text-secondary)',lineHeight:1.55,marginBottom:8}}>{YT_REASONS[meta.reason] || YT_REASONS.failed}</div>
                {meta.reason !== 'unavailable' && (<>
                  <textarea className="input" rows={6} value={pasted} onChange={e=>setPasted(e.target.value)}
                    placeholder="Paste the transcript here (timestamps are kept so you can click a line to jump to it)…"/>
                  <div style={{display:'flex',alignItems:'center',gap:10,marginTop:6,flexWrap:'wrap'}}>
                    <a href={`https://www.youtube.com/watch?v=${meta.videoId}`} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:'var(--accent)'}}>Open on YouTube ↗︎</a>
                    {pastedLines.length > 0 && <span style={{fontSize:12,color:'var(--text-muted)'}}>{pastedLines.length} lines{stamped ? ' · timestamps found' : ' · no timestamps'}</span>}
                  </div>
                  <BookmarkletLink/>
                </>)}
              </>)}
          {meta.reason !== 'unavailable' && (
            <button className="btn-primary" style={{marginTop:12}}
              onClick={()=>onCreate({ videoId:meta.videoId, title:meta.title, author:meta.author, embeddable:meta.embeddable !== false, lines })}>
              {lines ? cta : ctaNoTranscript}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ── "Send to Folio" bookmarklet ──
   YouTube now refuses captions to servers (and rejects direct transcript
   requests without its player's token), but its own page still gets them.
   This runs on youtube.com when you click the bookmark: it asks the page's
   player to load captions (as the CC button does), catches the caption request
   the player makes (token included) and re-reads it as timed captions — or
   reads the "Show transcript" panel as a backup — then restores captions as
   they were and opens Folio with the result in the URL hash: compressed, and
   never sent through a server. Self-contained on
   purpose: it is serialised with toString() and can't see anything in here. */
function folioYtBookmarklet(FOLIO) {
  (async () => {
    const restore = [];
    try {
      const v = new URLSearchParams(location.search).get('v') || (location.pathname.match(/\/(?:shorts|live)\/([\w-]{11})/) || [])[1];
      if (!/(^|\.)youtube\.com$/.test(location.hostname) || !v) { alert('Open a YouTube video first, then click “Send to Folio”.'); return; }
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const isCap = u => typeof u === 'string' && u.indexOf('/api/timedtext') >= 0 && u.indexOf('v=' + v) >= 0;
      /* 1. Watch for the caption request YouTube's own player makes — it
            carries the token YouTube now requires, which a server can't get. */
      let caught = performance.getEntriesByType('resource').map(e => e.name).filter(isCap).pop() || null;
      const of = window.fetch, oo = XMLHttpRequest.prototype.open;
      window.fetch = function (input) { const u = typeof input === 'string' ? input : input && input.url; if (isCap(u)) caught = u; return of.apply(this, arguments); };
      XMLHttpRequest.prototype.open = function (m, u) { if (isCap(String(u))) caught = String(u); return oo.apply(this, arguments); };
      restore.push(() => { window.fetch = of; XMLHttpRequest.prototype.open = oo; });
      /* 2. If it hasn't happened yet, ask the player to load captions (what
            pressing CC does), then put captions back the way they were. */
      const player = document.getElementById('movie_player');
      if (!caught && player && player.setOption) {
        const tracks = (player.getOption && player.getOption('captions', 'tracklist', { includeAsr: true })) || [];
        const wasOn = tracks.length > 0;
        try { player.loadModule && player.loadModule('captions'); } catch (err) {}
        const list = (player.getOption && player.getOption('captions', 'tracklist', { includeAsr: true })) || [];
        const pick = list.find(t => /^en/.test(t.languageCode) && !t.kind) || list.find(t => /^en/.test(t.languageCode)) || list[0];
        if (pick) { try { player.setOption('captions', 'track', pick); } catch (err) {} }
        for (let i = 0; i < 24 && !caught; i++) await sleep(250);
        if (!wasOn) restore.push(() => { try { player.unloadModule('captions'); } catch (err) {} });
      }
      /* 3. Still nothing: press the CC button itself. */
      const cc = document.querySelector('.ytp-subtitles-button');
      if (!caught && cc && cc.getAttribute('aria-pressed') === 'false') {
        cc.click(); restore.push(() => { if (cc.getAttribute('aria-pressed') === 'true') cc.click(); });
        for (let i = 0; i < 24 && !caught; i++) await sleep(250);
      }
      let lines = [];
      if (caught) {
        try {
          const u = new URL(caught, location.origin);
          u.searchParams.set('fmt', 'json3');
          const j = await (await of.call(window, u.toString(), { credentials: 'include' })).json();
          for (const ev of j.events || []) {
            if (!ev.segs) continue;
            const text = ev.segs.map(s => s.utf8 || '').join('').replace(/\s+/g, ' ').trim();
            if (!text || (lines.length && lines[lines.length - 1].text === text)) continue;
            lines.push({ t: Math.round((ev.tStartMs || 0) / 100) / 10, text });
          }
        } catch (err) { lines = []; }
      }
      /* 4. Backup: the "Show transcript" panel. Rows read "0:01 / 1 second /
            words" — the middle line is a screen-reader label. */
      if (!lines.length) {
        const segs = () => document.querySelectorAll('transcript-segment-view-model, ytd-transcript-segment-renderer');
        if (!segs().length) {
          const btn = [...document.querySelectorAll('button')].find(b => /^show transcript$/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
          if (btn) { btn.click(); for (let i = 0; i < 24 && !segs().length; i++) await sleep(250); await sleep(300); }
        }
        for (const el of segs()) {
          const parts = el.innerText.split('\n').map(s => s.trim()).filter(Boolean);
          const n = (parts.shift() || '').split(':').map(Number);
          const words = parts.filter(p => !/^(\d+ (hours?|minutes?|seconds?),? ?)+$/i.test(p)).join(' ');
          if (words) lines.push({ t: n.length > 1 && n.every(x => !isNaN(x)) ? n.reduce((a, p) => a * 60 + p, 0) : null, text: words });
        }
      }
      restore.forEach(f => f()); restore.length = 0;
      if (!lines.length) { alert('YouTube didn’t provide a transcript for this video (it may have no captions). Try again once the video has started playing.'); return; }
      const title = document.title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '');
      const author = ((document.querySelector('ytd-video-owner-renderer #channel-name a, #owner #channel-name a') || {}).textContent || '').trim();
      const bytes = new TextEncoder().encode(JSON.stringify({ v, title, author, lines }));
      const packed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      let bin = '';
      for (let i = 0; i < packed.length; i += 0x8000) bin += String.fromCharCode.apply(null, packed.subarray(i, i + 0x8000));
      const dest = FOLIO + '/#yt-transcript=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const w = window.open(dest, '_blank');
      if (!w) location.href = dest;   /* popup blocked: go there in this tab */
    } catch (e) {
      restore.forEach(f => { try { f(); } catch (err) {} });
      alert('Send to Folio failed: ' + (e && e.message));
    }
  })();
}

/* Auto-captions arrive as ~1.5-second fragments with no punctuation — fine
   for a player, unreadable as a transcript. Join them into lines of up to
   ~10 seconds / 160 characters, breaking early at a sentence end. Lines
   that are already sentence-sized pass through unchanged. */
function mergeTranscriptLines(lines) {
  const out = [];
  for (const l of lines) {
    const cur = out[out.length - 1];
    const fits = cur && cur.t != null && l.t != null && l.t - cur.t < 10 && cur.text.length + l.text.length < 160 && !/[.!?…]["”’)]?$/.test(cur.text);
    if (fits) cur.text += ' ' + l.text;
    else out.push({ ...l });
  }
  return out;
}

/* Folio side: decode what the bookmarklet put in the URL hash. Treated
   strictly as data — validated, trimmed, rendered as text. */
async function decodeYtImport(b64) {
  const bin = atob(String(b64).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  const txt = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  const j = JSON.parse(txt);
  if (!YT_ID_RE.test(j?.v || '') || !Array.isArray(j.lines)) throw new Error('Not a Folio transcript link');
  return {
    videoId: j.v, title: String(j.title || '').slice(0, 300), author: String(j.author || '').slice(0, 200),
    lines: mergeTranscriptLines(j.lines.filter(l => l && typeof l.text === 'string' && l.text.trim())
      .map(l => ({ t: Number.isFinite(Number(l.t)) && l.t !== null ? Number(l.t) : null, text: l.text.slice(0, 2000) }))
      .slice(0, 20000)),
  };
}

function BookmarkletLink() {
  const ref = useRef(null);
  /* Set imperatively: React warns about javascript: URLs in JSX. */
  useEffect(() => {
    ref.current?.setAttribute('href', 'javascript:' + encodeURIComponent(`(${folioYtBookmarklet.toString()})(${JSON.stringify(location.origin)})`));
  }, []);
  return (
    <div className="row-soft" style={{marginTop:10,flexWrap:'wrap'}}>
      <a ref={ref} className="pill on" draggable="true" onClick={e => e.preventDefault()} title="Drag me to your bookmarks bar"
        style={{textDecoration:'none',cursor:'grab'}}>⇢ Send to Folio</a>
      <span style={{flex:'1 1 220px',fontSize:12,color:'var(--text-secondary)',lineHeight:1.5}}>
        Free, automatic: drag this to your bookmarks bar once. Then on any YouTube video, click it — Folio opens with the transcript filled in. (Desktop browsers.)
      </span>
    </div>
  );
}

/* ── a note's media: recordings and videos, with Play ── */
function NoteMedia({ note, update, previewMode }) {
  const media = note.media || [];
  const [adding, setAdding]       = useState(false);
  const [transcriptFor, setTranscriptFor] = useState(null);
  const [pasted, setPasted]       = useState('');
  const [busy, setBusy]           = useState(null);
  if (!media.length && previewMode) return null;

  /* Functional update against the LATEST note — transcripts upload
     asynchronously and the user may have kept typing meanwhile. */
  const patchNote = fn => update('notes', prev => prev.map(n => n.id === note.id ? { ...n, ...fn(n), updated: Date.now() } : n));
  const attachTranscript = async (title, lines) => {
    try { return await uploadTranscriptFile(title, lines); }
    catch {   /* no R2: keep it in the body instead */
      patchNote(n => ({ body: `${n.body || ''}

## Transcript

${formatTranscript(lines)}`.trim() }));
      return null;
    }
  };
  const addVideo = async r => {
    const item = { id: uid(), kind:'youtube', videoId:r.videoId, title:r.title || 'YouTube video', author:r.author || '', embeddable:r.embeddable !== false, createdAt: Date.now() };
    setBusy('Adding…');
    const f = r.lines?.length ? await attachTranscript(item.title, r.lines) : null;
    patchNote(n => ({ media: [...(n.media || []), f ? { ...item, transcriptKey: f.key } : item], ...(f ? { files: [...(n.files || []), f] } : {}) }));
    setBusy(null); setAdding(false);
    openMedia({ noteId: note.id, itemId: item.id });
  };
  const saveTranscript = async item => {
    const lines = parsePastedTranscript(pasted);
    if (!lines.length) return;
    setBusy('Saving transcript…');
    const f = await attachTranscript(item.title, lines);
    if (f) patchNote(n => ({ files: [...(n.files || []), f], media: (n.media || []).map(m => m.id === item.id ? { ...m, transcriptKey: f.key } : m) }));
    setBusy(null); setTranscriptFor(null); setPasted('');
  };
  const remove = item => {
    if (!confirm(item.kind === 'audio' ? 'Delete this recording? The audio is removed for good (the transcript stays).' : 'Remove this video from the note?')) return;
    if (item.kind === 'audio') (item.parts || []).forEach(p => Files.remove(p.key));
    patchNote(n => ({ media: (n.media || []).filter(m => m.id !== item.id) }));
  };

  return (
    <div style={{marginBottom:14}}>
      {media.map(item => (
        <div key={item.id} style={{marginBottom:8}}>
          <div className="row-soft">
            <span style={{fontSize:18}}>{item.kind === 'audio' ? '🎙️' : '▶️'}</span>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{item.title}</div>
              <div style={{fontSize:11.5,color:'var(--text-muted)'}}>
                {item.kind === 'audio'
                  ? `Recording · ${fmtClock((item.durationMs || 0) / 1000)}`
                  : `YouTube${item.author ? ` · ${item.author}` : ''}${item.embeddable === false ? ' · opens on YouTube' : ''}`}
              </div>
            </div>
            {item.kind === 'youtube' && item.embeddable === false
              ? <a className="btn-primary" style={{textDecoration:'none',padding:'6px 14px'}} href={`https://www.youtube.com/watch?v=${item.videoId}`} target="_blank" rel="noopener noreferrer">Open ↗︎</a>
              : <button className="btn-primary" style={{padding:'6px 14px'}} onClick={()=>openMedia({ noteId:note.id, itemId:item.id })}>Play</button>}
            {item.kind === 'youtube' && !mediaTranscriptFile(note, item) && (
              <button className="btn-ghost" style={{padding:'5px 12px',fontSize:12}} onClick={()=>setTranscriptFor(transcriptFor === item.id ? null : item.id)}>Add transcript</button>
            )}
            <button className="icon-btn danger" title="Remove" aria-label="Remove" onClick={()=>remove(item)}>{Ic.trash}</button>
          </div>
          {transcriptFor === item.id && (
            <div style={{marginTop:6}}>
              <textarea className="input" rows={5} value={pasted} onChange={e=>setPasted(e.target.value)}
                placeholder="On YouTube: …more → Show transcript → copy all, then paste here."/>
              <div style={{display:'flex',gap:8,marginTop:6}}>
                <button className="btn-primary" disabled={!pasted.trim() || !!busy} onClick={()=>saveTranscript(item)}>{busy || 'Save transcript'}</button>
                <button className="btn-ghost" onClick={()=>{ setTranscriptFor(null); setPasted(''); }}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      ))}
      {!previewMode && (
        adding
          ? <div className="card" style={{padding:'12px 14px'}}>
              <YouTubeSource cta="Add video & transcript" ctaNoTranscript="Add video without transcript" onCreate={addVideo} autoFocus/>
              <button className="btn-ghost" style={{marginTop:10,padding:'4px 12px',fontSize:12}} onClick={()=>setAdding(false)}>Cancel</button>
            </div>
          : <button className="btn-ghost" style={{padding:'5px 12px',fontSize:12}} onClick={()=>setAdding(true)}>▶︎ Add YouTube video</button>
      )}
    </div>
  );
}

/* ── transcript attachment (text/plain in R2) — click a timestamp to seek ── */
function TranscriptAttachment({ file, note }) {
  const [text, setText] = useState(null);
  const [open, setOpen] = useState(false);
  const [err, setErr]   = useState(null);
  const lines = useMemo(() => text ? parseTranscript(text) : [], [text]);
  const all = note?.media || [];
  const owner = all.find(m => m.transcriptKey === file.key) || (all.some(m => m.transcriptKey) ? null : all[0]);
  const media = owner && (owner.kind === 'audio' || owner.embeddable !== false) ? owner : null;
  const toggle = async () => {
    if (!open && text === null) {
      try { setText(await attachmentText(file)); } catch (e) { setErr(pdfErrorLabel(e)); }
    }
    setOpen(v => !v);
  };
  return (
    <div className="row-soft" style={{flexDirection:'column',alignItems:'stretch',margin:'12px 0'}}>
      <div style={{display:'flex',alignItems:'center',gap:10}}>
        <span>📝</span>
        <span style={{flex:1,fontSize:13,fontWeight:600,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>Transcript · {file.name}</span>
        <span style={{fontSize:11,color:'var(--text-muted)'}}>{fmtBytes(file.size || 0)}</span>
        <button className="btn-ghost" style={{padding:'4px 12px',fontSize:12}} onClick={toggle}>{open ? 'Hide' : 'Show'}</button>
      </div>
      {err && <div style={{fontSize:12,color:'var(--danger)',marginTop:6}}>{err}</div>}
      {open && text !== null && (
        <div className="scrollbar" style={{marginTop:10,maxHeight:420,overflow:'auto'}}>
          {media && lines.some(l => l.t != null) && <div style={{fontSize:11.5,color:'var(--text-muted)',marginBottom:6}}>Click a timestamp to jump the player to it.</div>}
          {lines.map((l, i) => (
            <div key={i} style={{display:'flex',gap:8,fontSize:13.5,lineHeight:1.7,color:'var(--text-tertiary)'}}>
              {l.t != null && (media
                ? <button onClick={()=>openMedia({ noteId:note.id, itemId:media.id, seek:l.t })} title="Play from here"
                    style={{background:'none',border:'none',padding:0,cursor:'pointer',color:'var(--accent)',fontVariantNumeric:'tabular-nums',fontWeight:600,fontFamily:'inherit',fontSize:'inherit',minWidth:42,textAlign:'left',flexShrink:0}}>{fmtClock(l.t)}</button>
                : <span style={{color:'var(--text-muted)',fontVariantNumeric:'tabular-nums',minWidth:42,flexShrink:0}}>{fmtClock(l.t)}</span>)}
              <span style={{whiteSpace:'pre-wrap'}}>{l.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── AdminView ──
   One consolidated settings page instead of separate modals, so notification
   diagnostics/history have a real home instead of being crammed into a
   corner popup. Tab choice is device-local (like theme/background above). */
const ADMIN_TAB_KEY = 'folio_admin_tab';
const ADMIN_TABS = [
  { id: 'notifications', label: 'Notifications' },
  { id: 'prayer',        label: 'Prayer times'  },
  { id: 'appearance',    label: 'Appearance'    },
  { id: 'sync',          label: 'Sync'          },
  { id: 'data',          label: 'Data'          },
];
function AdminView({ state, update, hydrate, replaceState, theme, changeTheme, glass, changeGlass, background, changeBackground, syncStatus, onSync, onConnected, isMobile }) {
  const [tab, setTab] = useState(() => {
    try {
      const t = localStorage.getItem(ADMIN_TAB_KEY);
      return ADMIN_TABS.some(x => x.id === t) ? t : 'notifications';
    } catch { return 'notifications'; }
  });
  const selectTab = id => { setTab(id); try { localStorage.setItem(ADMIN_TAB_KEY, id); } catch {} };

  return (
    <div style={{flex:1,minHeight:0,overflow:'auto'}} className="scrollbar">
      <div style={{maxWidth:760,margin:'0 auto',padding: isMobile ? '20px 16px 40px' : '32px 40px 60px'}}>
        <CafeHero isMobile={isMobile}
          eyebrow={<><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>Settings</span></>}
          title="Settings"
          subtitle="Notifications, sync, and how Folio looks."
          actions={<AmbienceButton/>}/>
        <div className="cafe-sheet" style={{padding:isMobile?'14px 16px 18px':'18px 26px 26px'}}>

        <div style={{display:'flex',gap:4,borderBottom:'1px solid var(--border)',marginBottom:24,overflowX:'auto'}}>
          {ADMIN_TABS.map(t=>(
            <button key={t.id} onClick={()=>selectTab(t.id)}
              style={{background:'none',border:'none',borderBottom:`2px solid ${tab===t.id?'var(--accent)':'transparent'}`,color:tab===t.id?'var(--text-primary)':'var(--text-secondary)',fontSize:13,fontWeight:600,padding:'8px 14px',cursor:'pointer',fontFamily:'Manrope,sans-serif',whiteSpace:'nowrap',flexShrink:0,transition:'color 120ms,border-color 120ms'}}>
              {t.label}
            </button>
          ))}
        </div>

        {tab==='notifications' && <NotificationsSettings state={state} update={update}/>}
        {tab==='prayer'        && <PrayerSettings state={state} update={update}/>}
        {tab==='appearance'    && <AppearanceSettings theme={theme} onChangeTheme={changeTheme} glass={glass} onChangeGlass={changeGlass} background={background} onChangeBackground={changeBackground}/>}
        {tab==='sync'          && <SyncSettings onConnected={onConnected} onSync={onSync} syncStatus={syncStatus}/>}
        {tab==='data'          && <DataSettings state={state} hydrate={hydrate} replaceState={replaceState}/>}
        </div>
      </div>
    </div>
  );
}

/* ── Pomodoro ─────────────────────────────────────────────────────────────── */

/* ── Timer chime ──
   One shared AudioContext, woken by the first tap or key press (browsers keep
   audio muted until the page has been touched — a context made later, outside
   a tap, often stays silent). The end-of-phase chime is booked ahead on the
   audio clock the moment a phase starts, so it rings on time even while the
   tab is in the background and its JavaScript timers are throttled. */
let _actx = null, _chime = null;
function audioCtx() {
  if (_actx) return _actx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { _actx = new AC(); } catch { return null; }
  /* suspended (iOS lock, etc.) — the booked notes would ring late, so drop them
     and book again once it's running */
  _actx.onstatechange = () => {
    if (!_chime) return;
    if (_actx.state === 'running') { if (!_chime.booked) bookChime(_chime.kind, _chime.at); }
    else { _chime.nodes.forEach(n => { try { n.stop(); } catch {} }); _chime.nodes = []; _chime.booked = false; }
  };
  return _actx;
}
function unlockAudio() {
  try {
    const c = audioCtx(); if (!c || c.state === 'running') return;
    c.resume().catch(() => {});
    /* iOS only unlocks once something has actually played inside the tap */
    const src = c.createBufferSource(); src.buffer = c.createBuffer(1, 1, 22050); src.connect(c.destination); src.start(0);
  } catch {}
}
if (typeof window !== 'undefined') ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlockAudio, { capture:true, passive:true }));

/* focus done: a rising chime (time to rest) · break over: two bright dings ·
   time cap: three level tones. Each rung twice so it's hard to miss. */
const CHIMES = {
  focus: [[784, 0], [988, .16], [1175, .32], [1568, .5]],
  break: [[1319, 0], [1319, .28]],
  cap:   [[659, 0], [659, .32], [659, .64]],
  click: [[880, 0]],
};
function chimeNodes(c, kind, at) {
  const notes = CHIMES[kind] || CHIMES.focus, nodes = [];
  const master = c.createGain(); master.gain.value = 0.55; master.connect(c.destination);
  const rounds = kind === 'click' ? 1 : 2;
  for (let r = 0; r < rounds; r++) for (const [f, off] of notes) {
    const t = at + off + r * 1.5;
    /* a soft bell: the note plus a quieter octave, quick attack, long fade */
    [[f, 1], [f * 2, 0.25]].forEach(([freq, vol]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'click' ? 0.25 : 1.1));
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 1.2);
      nodes.push(o);
    });
  }
  return nodes;
}
function cancelChime() {
  if (_chime) _chime.nodes.forEach(n => { try { n.stop(); } catch {} });
  _chime = null;
}
function bookChime(kind, at) {
  cancelChime();
  if (!at) return;
  const delay = (at - Date.now()) / 1000;
  if (delay < 0 || delay > 4 * 3600) return;
  const c = audioCtx(); if (!c) return;
  _chime = { kind, at, nodes:[], booked:false };
  if (c.state === 'running') { _chime.nodes = chimeNodes(c, kind, c.currentTime + delay); _chime.booked = true; }
}
/* The phase has ended: ring now — unless the booked chime already rang on the audio clock */
function ringChime(kind) {
  const ch = _chime; _chime = null;
  const c = audioCtx(); if (!c) return;
  if (ch && ch.booked && c.state === 'running' && Date.now() >= ch.at - 1500) return;
  if (ch) ch.nodes.forEach(n => { try { n.stop(); } catch {} });
  try { if (c.state !== 'running') c.resume().catch(() => {}); chimeNodes(c, kind, c.currentTime + 0.05); } catch {}
}
const playChime = kind => { const c = audioCtx(); if (!c) return; try { if (c.state !== 'running') c.resume().catch(() => {}); chimeNodes(c, kind, c.currentTime + 0.05); } catch {} };

/* ── background-capable pomodoro notification ──
   Scheduled the moment a phase starts (not fired live), so it reaches the
   user via the service worker's own timer or — if a push subscription
   exists — via real Web Push, both of which keep working when the tab is
   backgrounded or the app is fully closed. */
/* Long break: after every `longEvery`th focus session the timer takes the longer
   break. Both fields are optional on pom — task timers don't set them, so they
   behave exactly as before. pom.long marks a break phase (running, or waiting
   to start) as the long one. */
const pomBreakAfter = (pom, sessionsDone) => {
  const isLong = !!pom.longBreakSecs && !!pom.longEvery && sessionsDone > 0 && sessionsDone % pom.longEvery === 0;
  return { isLong, secs: isLong ? pom.longBreakSecs : pom.breakSecs };
};
const pomPhaseSecs = pom => pom.phase === 'work' ? pom.workSecs : (pom.long ? pom.longBreakSecs : pom.breakSecs);

function buildPomNotif(pom, task) {
  const name = task?.title || pom.label;
  const upcoming = pom.phase === 'work' ? pomBreakAfter(pom, pom.sessionsDone + 1) : null;
  const title = pom.mode === 'cap'
    ? "Time's up"
    : pom.phase === 'work' ? 'Focus session complete' : (pom.long ? "Long break's over" : "Break's over");
  const body = pom.mode === 'cap'
    ? `Your ${Math.round(pom.workSecs / 60)}m cap on "${name || 'task'}" has ended`
    : pom.phase === 'work'
      ? `Time for a ${Math.round(upcoming.secs / 60)}m ${upcoming.isLong ? 'long break' : 'break'} — ${name || 'your task'}`
      : `Back to focus on ${name || 'your task'}`;
  return { id: 'pomodoro', title, body, fireAt: pom.endsAt, type: 'pomodoro',
    chime: pom.mode === 'cap' ? 'cap' : pom.phase === 'work' ? 'focus' : 'break' };
}

/* Student Hub sessions (pom.study) bank focus time per day in state.studyLog:
   { 'YYYY-MM-DD': { secs, sessions, byCourse: { [courseId]: secs } } } */
/* Merge two copies of studyLog with max() per counter — time is only ever added,
   so an offline or stale device can't wipe time logged elsewhere. Mirrors
   mergeStudyLog() in functions/api/state.js (keep them in step). A day's total
   always covers every course's time. */
const maxCounter = (a, b) => Math.max(Number(a) || 0, Number(b) || 0);
function mergeStudyLog(a, b) {
  if (!a && !b) return undefined;
  const out = {};
  for (const day of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = a?.[day] || {}, y = b?.[day] || {};
    const byCourse = {};
    for (const id of new Set([...Object.keys(x.byCourse || {}), ...Object.keys(y.byCourse || {})]))
      byCourse[id] = maxCounter(x.byCourse?.[id], y.byCourse?.[id]);
    const courseSum = Object.values(byCourse).reduce((s, v) => s + v, 0);
    out[day] = { secs: Math.max(maxCounter(x.secs, y.secs), courseSum), sessions: maxCounter(x.sessions, y.sessions), byCourse };
  }
  return out;
}

const STUDY_GENERAL = '_general';
function logStudy(pom, update, secs, countSession) {
  if (!pom?.study || secs <= 30) return;
  const day = todayKey();
  update('studyLog', prev => {
    const d = (prev || {})[day] || { secs:0, sessions:0, byCourse:{} };
    /* general study (Student Hub, no course) is kept under '_general' so the
       weekly study goal counts it; plain focus (Today, tasks) only adds to secs */
    const k = pom.courseId || (pom.general ? STUDY_GENERAL : null);
    const byCourse = k
      ? { ...(d.byCourse || {}), [k]: ((d.byCourse || {})[k] || 0) + secs }
      : (d.byCourse || {});
    return { ...(prev || {}), [day]: { secs: d.secs + secs, sessions: d.sessions + (countSession ? 1 : 0), byCourse } };
  });
}

async function syncPomodoroPush(notification) {
  try {
    const token = localStorage.getItem('folio_token');
    if (!token || !('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    const res = await fetch('/api/push', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subscription: sub.toJSON(), notification }),
    });
    return res.ok;
  } catch { return false; }
}

function schedulePomodoroNotification(full) {
  /* the chime is booked whether or not notifications are allowed */
  if (full) bookChime(full.chime, full.fireAt); else cancelChime();
  const notification = full ? (({ chime, ...rest }) => rest)(full) : null;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SCHEDULE_POMODORO', notification });
  }
  syncPomodoroPush(notification);
}

/* The page itself shows the "time's up" notification when the phase ends while
   you're in another window or tab — the service worker's own 25-minute timer
   rarely survives (browsers stop idle workers within a minute), and push needs
   sync. Same tag as the worker's and the push one, so they collapse into one. */
function showPomodoroEndedHere(n) { systemNoticeIfAway(n.title, n.body, 'pomodoro'); }
/* A system notification, only when Folio isn't the window you're looking at
   (you already see the in-app notice otherwise). */
function systemNoticeIfAway(title, body, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible' && document.hasFocus()) return;
    navigator.serviceWorker?.ready.then(reg => reg.showNotification(title, {
      body, tag, renotify:false, icon:'/icons/icon-192.png', badge:'/icons/icon-192.png',
      vibrate:[200, 100, 200], data:{ url:'/' },
    })).catch(() => {});
  } catch {}
}

/* play/pause/resume/start-next share one transition so the task-row button
   and the floating widget never fall out of sync */
function pomPlayClick(pom, setPom, task) {
  if (pom.awaitingStart || pom.paused) {
    const endsAt = Date.now() + pom.remaining * 1000;
    const next = { ...pom, endsAt, paused: false, awaitingStart: false };
    setPom(next);
    schedulePomodoroNotification(buildPomNotif(next, task));
  } else {
    const remaining = Math.max(0, Math.round((pom.endsAt - Date.now()) / 1000));
    setPom({ ...pom, remaining, endsAt: null, paused: true });
    schedulePomodoroNotification(null);
  }
}

/* ── Task done → stop the focus, 5-minute debrief ──
   Ticking a task off stops any running focus timer (its time goes to the task
   it was on), records how much focus the task took (task.focusAtDone), and
   opens a 5-minute debrief to write up what you did — saved into the task's
   notes. The App listens for this event; both places that tick tasks send it. */
/* ── Daily routines ──
   Tasks Folio adds for you on set days at a set time. Each day's copy has a
   fixed id (routine-<id>-<date>), so two devices make the same task rather
   than two, and one you delete (tombstoned) doesn't come back that day. Added
   the first time Folio is open at or after the time. */
const ROUTINES = [
  { id:'calendar', title:'Update my calendar in Folio', at:'08:55', days:[1, 2, 3, 4, 5], tags:['#work'], priority:'high', timeBlock:15 },
];
/* Off in automated test browsers (navigator.webdriver) unless a test turns them
   on — otherwise every test's task counts would depend on the time of day. */
const routinesOn = () => { try { return !navigator.webdriver || !!window.__folioRoutines; } catch { return true; } };
function routineTasksDue(state, now = new Date()) {
  if (!routinesOn()) return [];
  const day = fmtKey(now), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const have = new Set([...(state.tasks || []).map(t => t.id), ...(state.tasksDeleted || []).map(d => d.id)]);
  return ROUTINES.filter(r => r.days.includes(now.getDay()) && hm >= r.at)
    .map(r => ({ id:`routine-${r.id}-${day}`, title:r.title, done:false, priority:r.priority, due:day, tags:[...r.tags],
      timeBlock:r.timeBlock, subtasks:[], routine:r.id, created:now.getTime(), updated:now.getTime() }))
    .filter(t => !have.has(t.id));
}
const DEBRIEF_SECS = 5 * 60;
const POM_SAVE_KEY = 'folio_pom_v1', DEBRIEF_SAVE_KEY = 'folio_debriefs_v1';
const loadPom = () => {
  try {
    const p = JSON.parse(localStorage.getItem(POM_SAVE_KEY) || 'null');
    if (!p || typeof p !== 'object' || !['work', 'break'].includes(p.phase) || !(p.workSecs > 0)) return null;
    /* a running phase counts from the wall clock, so it resumes with the right time left */
    if (!p.paused && !p.awaitingStart && p.endsAt) p.remaining = Math.max(0, Math.round((p.endsAt - Date.now()) / 1000));
    return p;
  } catch { return null; }
};
const loadDebriefs = () => {
  try { const a = JSON.parse(localStorage.getItem(DEBRIEF_SAVE_KEY) || '[]'); return Array.isArray(a) ? a.filter(d => d && d.id && d.taskId).slice(-6) : []; } catch { return []; }
};
const announceTaskDone = id => { try { window.dispatchEvent(new CustomEvent('folio-task-done', { detail:{ id } })); } catch {} };
/* focus a running work session has built up so far (what pomStop will bank) —
   less anything already banked when the session was left for later */
const pomPartialSecs = pom => {
  if (!pom || pom.awaitingStart || pom.phase !== 'work') return 0;
  const remaining = pom.paused ? pom.remaining : Math.max(0, Math.round((pom.endsAt - Date.now()) / 1000));
  const partial = pom.workSecs - remaining - (pom.banked || 0);
  return partial > 30 ? partial : 0;
};

/* ── Leave a task's session for later ──
   Puts the running session on hold *on the task* (task.parked: phase, time
   left, sessions done…), banking the focus so far, and frees the timer.
   Starting focus on that task again picks it up where it was. `banked` is the
   part of this work phase already credited, so it isn't counted twice. */
function pomPark(pom, setPom, update, task) {
  if (!pom || !task) return;
  const remaining = pom.paused || pom.awaitingStart ? pom.remaining : Math.max(0, Math.round((pom.endsAt - Date.now()) / 1000));
  const fresh = pom.phase === 'work' && !pom.awaitingStart ? Math.max(0, pom.workSecs - remaining - (pom.banked || 0)) : 0;
  const credit = fresh > 30 ? fresh : 0;
  const { endsAt, paused, taskId, ...keep } = pom;
  const parked = { ...keep, remaining, banked:(pom.banked || 0) + credit, awaitingStart:!!pom.awaitingStart, parkedAt:Date.now() };
  update('tasks', prev => (prev || []).map(t => t.id === task.id ? { ...t, timeSpent:(t.timeSpent || 0) + credit, parked, updated:Date.now() } : t));
  if (credit) logStudy(pom, update, credit, false);
  schedulePomodoroNotification(null);
  setPom(null);
  folioNotice(`Left “${task.title}” for later — ${fmtClock(remaining)} ${pom.phase === 'work' ? 'of focus' : 'of break'} left. Start it again to pick up from there.`);
}
/* the session a parked task picks up (cleared off the task as it resumes) */
function pomResume(task, setPom, update) {
  const p = task.parked; if (!p) return false;
  const next = { ...p, taskId:task.id, paused:false, awaitingStart:false, endsAt:Date.now() + p.remaining * 1000 };
  delete next.parkedAt;
  setPom(next);
  update('tasks', prev => (prev || []).map(t => t.id === task.id ? { ...t, parked:null, updated:Date.now() } : t));
  schedulePomodoroNotification(buildPomNotif(next, task));
  return true;
}

function DebriefPanel({ debrief, others = [], update, onClose, onSwitch, onText, isMobile }) {
  const [now, setNow] = useState(Date.now());
  const [text, setTextRaw] = useState(debrief.text || '');
  const setText = v => { setTextRaw(v); onText?.(v); };   /* kept through a reload */
  /* sit beside the floating focus timer (or above it on a phone), never on it */
  const [place, setPlace] = useState({});
  useLayoutEffect(() => {
    const el = document.querySelector('[data-pom-widget]');
    if (!el) { setPlace(p => (p.right || p.bottom) ? {} : p); return; }
    const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    const next = !isMobile && r.left - 12 - 380 >= 16 ? { right:W - r.left + 12 } : { bottom:H - r.top + 10 };
    setPlace(p => p.right === next.right && p.bottom === next.bottom ? p : next);
  });
  const rang = useRef(false);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.round((debrief.endsAt - now) / 1000));
  useEffect(() => {
    if (left === 0 && !rang.current) { rang.current = true; playChime('break'); systemNoticeIfAway('Debrief time\'s up', `Save your notes on “${debrief.title}”.`, 'debrief'); }
  }, [left]);
  const save = () => {
    const body = text.trim();
    if (body) {
      const head = `**Debrief · ${new Date().toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' })} · ${debrief.focus ? fmtStudy(debrief.focus) + ' focus' : 'no focus time logged'}**`;
      update('tasks', prev => (prev || []).map(t => t.id !== debrief.taskId ? t
        : { ...t, taskNotes:`${(t.taskNotes || '').trim() ? t.taskNotes.trimEnd() + '\n\n' : ''}${head}\n${body}`, updated:Date.now() }));
      folioNotice('Debrief saved to the task\'s notes.');
    }
    onClose();
  };
  const total = DEBRIEF_SECS, r = 15, circ = 2 * Math.PI * r;
  return (
    <div className="debrief" role="dialog" aria-label="Task debrief"
      style={{ bottom:place.bottom ?? (isMobile ? 'calc(var(--nav-total) + 12px)' : 24), ...(place.right ? { right:place.right } : {}) }}>
      {others.length > 0 && (
        <div className="debrief-tabs" aria-label="Other debriefs">
          {others.map(o => {
            const l = Math.max(0, Math.round((o.endsAt - now) / 1000));
            return <button key={o.id} type="button" onClick={() => onSwitch?.(o.id)} title={`Debrief: ${o.title}`}>✓ <span>{o.title}</span> {l ? fmtClock(l) : 'done'}</button>;
          })}
        </div>
      )}
      <div className="debrief-head">
        <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r={r} fill="none" stroke="var(--fill-active)" strokeWidth="3"/>
          <circle cx="18" cy="18" r={r} fill="none" stroke={left ? 'var(--success)' : 'var(--warning)'} strokeWidth="3" strokeDasharray={circ}
            strokeDashoffset={circ * (1 - (total - left) / total)} strokeLinecap="round" transform="rotate(-90 18 18)"/>
        </svg>
        <div style={{ flex:1, minWidth:0 }}>
          <div className="debrief-kicker">{left ? `Debrief · ${fmtClock(left)}` : 'Debrief · time\'s up'}</div>
          <div className="debrief-title" title={debrief.title}>✓ {debrief.title}</div>
        </div>
        <button type="button" className="debrief-x" aria-label="Skip the debrief" title="Skip" onClick={onClose}>×</button>
      </div>
      <div className="debrief-took">
        {debrief.focus ? <>Took <b>{fmtStudy(debrief.focus)}</b> of focus{debrief.sessions ? ` · ${debrief.sessions} session${debrief.sessions !== 1 ? 's' : ''}` : ''}</> : 'No focus time logged on this task'}
        {debrief.stopped && <span> · timer stopped</span>}
      </div>
      <textarea autoFocus value={text} onChange={e => setText(e.target.value)} aria-label="Debrief notes" rows={isMobile ? 4 : 6}
        placeholder={'What did you do to get it done?\nWhat fixed it / what was the cause?\nAnything to remember next time?'}/>
      <div className="debrief-foot">
        <button type="button" className="cafe-icon-btn" onClick={onClose}>Skip</button>
        <button type="button" className="btn-primary" onClick={save}>{text.trim() ? 'Save to task notes' : 'Close'}</button>
      </div>
    </div>
  );
}

function pomStop(pom, setPom, tasks, update, task) {
  if (!pom.awaitingStart && pom.phase === 'work') {
    const remaining = pom.paused ? pom.remaining : Math.max(0, Math.round((pom.endsAt - Date.now()) / 1000));
    const partial = pom.workSecs - remaining - (pom.banked || 0);
    if (task && partial > 30) update('tasks', prev => (prev || []).map(t => t.id === task.id
      ? { ...t, timeSpent: (t.timeSpent || 0) + partial } : t));
    logStudy(pom, update, partial, false);
  }
  schedulePomodoroNotification(null);
  setPom(null);
}

function pomSkip(pom, setPom, tasks, update, task) {
  if (pom.phase === 'work') {
    const remaining = pom.paused ? pom.remaining : Math.max(0, Math.round((pom.endsAt - Date.now()) / 1000));
    const partial = pom.workSecs - remaining - (pom.banked || 0);
    if (task && partial > 30) update('tasks', prev => (prev || []).map(t => t.id === task.id
      ? { ...t, pomDone: (t.pomDone || 0) + 1, timeSpent: (t.timeSpent || 0) + partial } : t));
    logStudy(pom, update, partial, true);
  }
  const finishingWork = pom.phase === 'work';
  const sessionsDone  = finishingWork ? pom.sessionsDone + 1 : pom.sessionsDone;
  const brk       = finishingWork ? pomBreakAfter(pom, sessionsDone) : null;
  const nextPhase = finishingWork ? 'break' : 'work';
  const nextSecs  = finishingWork ? brk.secs : pom.workSecs;
  const endsAt = Date.now() + nextSecs * 1000;
  const next = { ...pom, phase: nextPhase, remaining: nextSecs, endsAt, paused: false, awaitingStart: false,
    sessionsDone, long: finishingWork ? brk.isLong : false, banked: 0 };
  setPom(next);
  schedulePomodoroNotification(buildPomNotif(next, task));
}

/* `hidden` keeps the widget mounted — it owns the tick and phase-end effects —
   while another view (the Student Hub) shows the timer itself. */
/* Is an in-page Study timer card (Student Hub, Today, a course) on screen and
   not covered by a dialog? Then the floating timer would only duplicate it.
   Anywhere else — another page, scrolled past the card, a lesson-notes window
   open over it — the floating timer shows. */
function useTimerCardOnScreen(active) {
  const [onScreen, setOnScreen] = useState(false);
  /* first answer before the screen is drawn, so starting a timer from a card
     doesn't flash the floating one for a moment */
  useLayoutEffect(() => {
    if (!active) return;
    const H = window.innerHeight, W = window.innerWidth;
    const vis = [...document.querySelectorAll('[data-timer-card]')].some(el => {
      const r = el.getBoundingClientRect(); if (!r.height) return false;
      const h = Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0)), w = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0));
      return h >= r.height * 0.5 && w > 0;
    });
    setOnScreen(vis && !document.querySelector('.modal-bg'));
  }, [active]);
  useEffect(() => {
    if (!active || typeof IntersectionObserver === 'undefined') { setOnScreen(false); return; }
    const seen = new Map();
    const recompute = () => setOnScreen([...seen.values()].some(Boolean) && !document.querySelector('.modal-bg'));
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => seen.set(en.target, en.isIntersecting && en.intersectionRatio >= 0.5));
      recompute();
    }, { threshold:[0, 0.5, 1] });
    let raf = 0;
    const scan = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const now = new Set(document.querySelectorAll('[data-timer-card]'));
        for (const el of [...seen.keys()]) if (!now.has(el)) { io.unobserve(el); seen.delete(el); }
        now.forEach(el => { if (!seen.has(el)) { seen.set(el, false); io.observe(el); } });
        recompute();
      });
    };
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList:true, subtree:true });
    scan();
    return () => { cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); };
  }, [active]);
  return onScreen;
}
const POM_MINI_KEY = 'folio_pom_mini';

function PomodoroWidget({ pom, setPom, tasks, update, isMobile, hidden }) {
  /* minimised to a small pill (remembered on this device) */
  const [mini, setMiniRaw] = useState(() => { try { return localStorage.getItem(POM_MINI_KEY) === '1'; } catch { return false; } });
  const setMini = v => { setMiniRaw(v); try { localStorage.setItem(POM_MINI_KEY, v ? '1' : '0'); } catch {} };
  const task = tasks.find(t => t.id === pom?.taskId);
  const [notifPerm, setNotifPerm] = useState(() => ('Notification' in window) ? Notification.permission : 'denied');

  /* recompute remaining from the wall-clock endsAt — resilient to throttled
     background tabs; also resyncs the instant the tab regains focus */
  useEffect(() => {
    if (!pom || pom.paused || pom.awaitingStart || !pom.endsAt) return;
    const recompute = () => setPom(prev => {
      if (!prev || prev.paused || prev.awaitingStart || !prev.endsAt) return prev;
      const rem = Math.max(0, Math.round((prev.endsAt - Date.now()) / 1000));
      return rem === prev.remaining ? prev : { ...prev, remaining: rem };
    });
    const id = setInterval(recompute, 1000);
    /* a single timeout for the very end: background tabs throttle the 1s
       interval to once a minute, a lone timeout far less */
    const end = setTimeout(recompute, Math.max(0, pom.endsAt - Date.now()) + 60);
    document.addEventListener('visibilitychange', recompute);
    return () => { clearInterval(id); clearTimeout(end); document.removeEventListener('visibilitychange', recompute); };
  }, [pom?.paused, pom?.awaitingStart, pom?.endsAt]);

  /* phase ends — don't auto-continue, just bank progress and wait for the user.
     The actual notification was already scheduled (in advance) when this phase
     started, so it fires on time even if this tab never wakes up again. */
  useEffect(() => {
    if (!pom || pom.paused || pom.awaitingStart || pom.remaining !== 0) return;
    ringChime(pom.mode === 'cap' ? 'cap' : pom.phase === 'work' ? 'focus' : 'break');
    showPomodoroEndedHere(buildPomNotif(pom, task));
    if (pom.mode === 'cap') {
      if (task) update('tasks', tasks.map(t => t.id === task.id
        ? { ...t, timeSpent: (t.timeSpent || 0) + pom.workSecs - (pom.banked || 0) } : t));
      setPom(null);
      return;
    }
    const finishedWork = pom.phase === 'work';
    if (finishedWork && task) {
      update('tasks', tasks.map(t => t.id === task.id
        ? { ...t, pomDone: (t.pomDone || 0) + 1, timeSpent: (t.timeSpent || 0) + pom.workSecs - (pom.banked || 0) } : t));
    }
    if (finishedWork) logStudy(pom, update, pom.workSecs - (pom.banked || 0), true);
    const brk       = finishedWork ? pomBreakAfter(pom, pom.sessionsDone + 1) : null;
    const nextPhase = finishedWork ? 'break' : 'work';
    const nextSecs  = finishedWork ? brk.secs : pom.workSecs;
    setPom(prev => prev ? {
      ...prev, phase: nextPhase, remaining: nextSecs, endsAt: null, banked: 0,
      paused: true, awaitingStart: true,
      sessionsDone: finishedWork ? prev.sessionsDone + 1 : prev.sessionsDone,
      long: finishedWork ? brk.isLong : false,
    } : prev);
  }, [pom?.remaining, pom?.paused, pom?.awaitingStart]);

  if (!pom || hidden) return null;

  const enableNotifs = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted' && !pom.paused && !pom.awaitingStart && pom.endsAt) {
      schedulePomodoroNotification(buildPomNotif(pom, task));
    }
  };

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const isCap = pom.mode === 'cap';
  const isWork = pom.phase === 'work';
  const total = pomPhaseSecs(pom);
  const progress = total > 0 ? (total - pom.remaining) / total : 0;
  const accent = isCap ? 'var(--warning)' : (pom.awaitingStart ? 'var(--warning)' : (isWork ? 'var(--accent)' : 'var(--success)'));
  /* what Skip would move to — a long break if that focus session completes the cycle */
  const skipLabel = isWork ? (pomBreakAfter(pom, pom.sessionsDone + 1).isLong ? 'Skip to long break' : 'Skip to break') : 'Skip to focus';

  const partialSecs = isWork && !pom.awaitingStart ? Math.max(0, pom.workSecs - pom.remaining - (pom.banked || 0)) : 0;
  const totalSpentSecs = (task?.timeSpent || 0) + partialSecs;
  const totalSpentMins = totalSpentSecs / 60;
  const hasTimeBlock = !!task?.timeBlock && !isCap;
  const capRatio = hasTimeBlock ? Math.min(1, totalSpentMins / task.timeBlock) : 0;
  const overCap = hasTimeBlock && totalSpentMins >= task.timeBlock;

  const r = 26, circ = 2 * Math.PI * r;
  const dots = Math.min(pom.sessionsDone, 8);
  /* names the phase that's running — or, once one has ended, the one waiting to start */
  const badgeLabel = isCap ? 'Time Cap'
    : pom.awaitingStart ? (isWork ? 'Focus ready' : (pom.long ? 'Long break ready' : 'Break ready'))
    : (isWork ? 'Focus' : (pom.long ? 'Long break' : 'Break'));

  const running = !pom.paused && !pom.awaitingStart;
  if (mini) {
    const rm = 11, cm = 2 * Math.PI * rm;
    return (
      <div className="pom-mini" data-pom-widget role="timer" aria-live="off" aria-label={`${badgeLabel}: ${fmt(pom.remaining)} left`}
        style={{ bottom:isMobile ? 'calc(var(--nav-total) + 12px)' : 24, '--pa':accent }}>
        <button type="button" className="pom-mini-main" onClick={() => setMini(false)} title="Show the full timer">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <circle cx="13" cy="13" r={rm} fill="none" stroke="var(--border)" strokeWidth="3"/>
            <circle cx="13" cy="13" r={rm} fill="none" stroke={accent} strokeWidth="3" strokeDasharray={cm} strokeDashoffset={cm * (1 - progress)} strokeLinecap="round" transform="rotate(-90 13 13)"/>
          </svg>
          <span className="pom-mini-time">{fmt(pom.remaining)}</span>
          <span className="pom-mini-label">{badgeLabel}</span>
        </button>
        {!isCap && (
          <button type="button" className="pom-mini-btn" onClick={() => pomPlayClick(pom, setPom, task)}
            aria-label={pom.awaitingStart ? 'Start' : running ? 'Pause' : 'Resume'} title={pom.awaitingStart ? 'Start' : running ? 'Pause' : 'Resume'}>
            {running ? CAFE_PAUSE : CAFE_PLAY}
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-pom-widget style={{position:'fixed',bottom:isMobile?'calc(var(--nav-total) + 12px)':24,right:16,
      background:'var(--modal-bg)',border:`1px solid ${accent}30`,borderRadius:16,
      padding:'14px 16px',width:220,
      boxShadow:`var(--shadow-3),0 0 0 1px ${accent}30`,
      zIndex:9000,fontFamily:'Manrope,sans-serif',userSelect:'none'}}>

      {/* header row */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
        <span style={{fontSize:9,fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase',
          color:accent,background:`${accent}18`,padding:'2px 8px',borderRadius:99}}>
          {badgeLabel}
        </span>
        <div style={{display:'flex',alignItems:'center',gap:3}}>
          {Array.from({length:dots},(_,i)=>(
            <span key={i} style={{width:5,height:5,borderRadius:99,background:'var(--accent)'}}/>
          ))}
          <button type="button" onClick={()=>setMini(true)} aria-label="Minimise timer" title="Minimise"
            style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'2px',lineHeight:1,marginLeft:6}}>
            <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <button onClick={()=>pomStop(pom,setPom,tasks,update,task)} style={{background:'none',border:'none',color:'var(--text-muted)',
            cursor:'pointer',padding:'2px',lineHeight:1,marginLeft:2}}
            onMouseEnter={e=>e.currentTarget.style.color='var(--danger)'}
            onMouseLeave={e=>e.currentTarget.style.color='var(--text-muted)'} title="End session">
            <svg style={{width:12,height:12}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      {/* task name */}
      <div style={{fontSize:12,color:'var(--text-primary)',fontWeight:600,marginBottom:12,
        overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={task?.title}>
        {task?.title ?? pom.label ?? '—'}
      </div>

      {/* progress ring */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'center',marginBottom:12}}>
        <svg width="64" height="64" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r={r} fill="none" stroke="var(--border)" strokeWidth="5"/>
          <circle cx="32" cy="32" r={r} fill="none" stroke={accent} strokeWidth="5"
            strokeDasharray={circ} strokeDashoffset={circ*(1-progress)}
            strokeLinecap="round" transform="rotate(-90 32 32)"
            style={{transition:'stroke-dashoffset .9s linear'}}/>
          <text x="32" y="37" textAnchor="middle" fill="var(--text-primary)" fontSize="13"
            fontFamily="Manrope,sans-serif" fontWeight="700">{fmt(pom.remaining)}</text>
        </svg>
      </div>

      {/* controls */}
      {pom.awaitingStart ? (
        <button onClick={()=>pomPlayClick(pom,setPom,task)}
          style={{width:'100%',background:`${accent}15`,border:`1px solid ${accent}35`,
            borderRadius:8,color:accent,fontSize:12,padding:'8px 0',marginBottom:hasTimeBlock?12:0,
            display:'flex',alignItems:'center',justifyContent:'center',gap:7,
            cursor:'pointer',fontFamily:'Manrope,sans-serif',fontWeight:700}}>
          {CAFE_PLAY}Start {isWork ? 'focus' : (pom.long ? 'long break' : 'break')}
        </button>
      ) : (
        <div style={{display:'flex',gap:8,justifyContent:'center',marginBottom:hasTimeBlock?12:0}}>
          <button onClick={()=>pomPlayClick(pom,setPom,task)}
            style={{flex:1,background:`${accent}15`,border:`1px solid ${accent}35`,
              borderRadius:8,color:accent,fontSize:12,padding:'7px 0',
              display:'flex',alignItems:'center',justifyContent:'center',gap:7,
              cursor:'pointer',fontFamily:'Manrope,sans-serif',fontWeight:600}}>
            {pom.paused?CAFE_PLAY:CAFE_PAUSE}{pom.paused?'Resume':'Pause'}
          </button>
          {!isCap&&(
            <button onClick={()=>pomSkip(pom,setPom,tasks,update,task)}
              style={{background:'var(--bg-surface)',border:'1px solid var(--glass-border)',borderRadius:8,
                color:'var(--text-secondary)',fontSize:12,padding:'7px 10px',cursor:'pointer',
                display:'flex',alignItems:'center',justifyContent:'center',
                fontFamily:'Manrope,sans-serif'}} title={skipLabel}
              aria-label={skipLabel}>
              {CAFE_SKIP}
            </button>
          )}
        </div>
      )}

      {task && !task.done && (
        <button type="button" className="pom-leave" onClick={()=>pomPark(pom,setPom,update,task)}
          title="Put this session on hold on the task — its focus so far is kept; start the task again to pick up where you left off">
          Leave for later
        </button>
      )}

      {/* time cap bar */}
      {hasTimeBlock&&(
        <div style={{marginBottom:notifPerm==='default'?10:0}}>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:10,
            marginBottom:3,color:overCap?'var(--danger)':'var(--text-secondary)'}}>
            <span>Time cap</span>
            <span>{Math.round(totalSpentMins)}m / {task.timeBlock}m{overCap&&' ⚠︎'}</span>
          </div>
          <div style={{height:3,borderRadius:99,background:'var(--border)',overflow:'hidden'}}>
            <div style={{height:'100%',borderRadius:99,
              width:`${Math.round(capRatio*100)}%`,
              background:overCap?'var(--danger)':capRatio>0.8?'var(--warning)':'var(--success)',
              transition:'width 1s linear'}}/>
          </div>
        </div>
      )}

      {/* background-notification permission hint */}
      {notifPerm==='default'&&(
        <button onClick={enableNotifs}
          style={{width:'100%',background:'none',border:'1px dashed var(--border-strong)',borderRadius:7,
            color:'var(--text-secondary)',fontSize:10.5,padding:'6px 0',cursor:'pointer',fontFamily:'Manrope,sans-serif'}}>
          🔔 Enable alerts for background notifications
        </button>
      )}
    </div>
  );
}

/* ── Study café ambience — synced via state.studyCafe so the setup follows you between devices ──
   Built-in scenes are pure CSS so they work offline and never depend on a third-party image URL. */
const STUDY_SCENES = [
  { id:'espresso', name:'Espresso bar', css:'radial-gradient(ellipse at 20% 12%,rgba(255,196,120,.38),transparent 45%),radial-gradient(ellipse at 85% 85%,rgba(180,90,40,.35),transparent 50%),repeating-linear-gradient(90deg,rgba(255,255,255,.025) 0 2px,transparent 2px 22px),linear-gradient(160deg,#3a2418,#1e130d 60%,#140c08)' },
  { id:'library',  name:'Old library',  css:'radial-gradient(ellipse at 50% -5%,rgba(255,200,120,.34),transparent 55%),radial-gradient(ellipse at center,transparent 35%,rgba(0,0,0,.6)),repeating-linear-gradient(180deg,rgba(18,9,4,.65) 0 12px,transparent 12px 86px,rgba(18,9,4,.92) 86px 96px),repeating-linear-gradient(90deg,#6b2d24 0 14px,#2f4a3a 14px 26px,#8a6a3b 26px 34px,#3b2a4a 34px 48px,#5a1f1a 48px 58px,#2a3d52 58px 72px,#7a5230 72px 80px)' },
  { id:'latte',    name:'Morning latte',css:'radial-gradient(circle at 75% 22%,rgba(255,240,215,.55),transparent 40%),radial-gradient(circle at 15% 88%,rgba(120,72,40,.5),transparent 45%),linear-gradient(140deg,#c49a6c,#956541 55%,#6a462c)' },
  { id:'rain',     name:'Rainy window', css:'radial-gradient(circle at 20% 30%,rgba(255,214,150,.24) 0 6%,transparent 7%),radial-gradient(circle at 70% 18%,rgba(255,190,120,.2) 0 4%,transparent 5%),radial-gradient(circle at 55% 72%,rgba(170,200,255,.16) 0 5%,transparent 6%),radial-gradient(circle at 86% 58%,rgba(255,220,170,.15) 0 8%,transparent 9%),repeating-linear-gradient(100deg,rgba(255,255,255,.04) 0 1px,transparent 1px 9px),linear-gradient(175deg,#2c3a4a,#1c2531 55%,#141a22)' },
  { id:'matcha',   name:'Matcha corner',css:'radial-gradient(ellipse at 80% 8%,rgba(240,235,200,.38),transparent 45%),radial-gradient(ellipse at 10% 100%,rgba(30,40,25,.5),transparent 55%),linear-gradient(150deg,#7d9268,#55684a 50%,#36432f)' },
  { id:'night',    name:'Late-night desk', css:'radial-gradient(circle at 18% 10%,rgba(255,184,92,.48),transparent 38%),radial-gradient(ellipse at 50% 120%,rgba(90,60,30,.5),transparent 60%),linear-gradient(170deg,#1b2033,#121524 60%,#0b0d16)' },
];
const STUDY_CAFE_DEFAULT = { scene:{ type:'preset', id:'espresso' }, dim:0, blur:0, style:'paper', showUpNext:true, timerPreset:'classic', weekMin:9, weekMax:20 };
/* `long` is the long-break length (minutes), taken after every STUDY_LONG_EVERY focus sessions. */
const STUDY_LONG_EVERY = 4;
const STUDY_TIMER_PRESETS = [
  { id:'classic', name:'Classic',   work:25, brk:5,  long:15 },
  { id:'deep',    name:'Deep work', work:50, brk:10, long:30 },
  { id:'quick',   name:'Quick',     work:15, brk:3,  long:10 },
];
/* Soft, round-cornered icons for the timer UI. The ▶︎ ⏸︎ ⏭︎ ⚠︎ text glyphs aren't in
   the app's fonts, so iOS/iPadOS substitute colour emoji (and elsewhere they draw
   as heavy black shapes) — both fight the café look. These are drawn shapes, so
   they look identical on every platform. Sized in em so they follow the label. */
const CAFE_PLAY = (
  <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="currentColor" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink:0 }}>
    <path d="M8 5.5v13l11-6.5z"/>
  </svg>
);
const CAFE_PAUSE = (
  <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="currentColor" aria-hidden="true" style={{ flexShrink:0 }}>
    <rect x="6" y="4.5" width="4" height="15" rx="1.6"/><rect x="14" y="4.5" width="4" height="15" rx="1.6"/>
  </svg>
);
const CAFE_SKIP = (
  <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="currentColor" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink:0 }}>
    <path d="M5.5 6v12l9-6z"/><rect x="16.5" y="5" width="3" height="14" rx="1.4" stroke="none"/>
  </svg>
);
const CAFE_ALERT = (
  <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink:0 }}>
    <path d="M12 4 3 19.5h18z"/><path d="M12 10v4.4"/><path d="M12 17.2v.1"/>
  </svg>
);
const fmtStudy = secs => {
  const m = Math.round(secs / 60);
  if (m < 60) return `${m}m`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 60)}h`;
};
const STUDY_PHOTO_IDEAS = ['cozy cafe','library','rainy window','coffee shop','reading nook','bookshop'];
const STUDY_CARD_STYLES = [
  { id:'paper',    name:'Paper',    swatch:'linear-gradient(180deg,#fdf9f1,#f0e2c8)' },
  { id:'frosted',  name:'Frosted',  swatch:'linear-gradient(160deg,rgba(255,245,230,.4),rgba(90,60,35,.35)),linear-gradient(140deg,#c49a6c,#6a462c)' },
  { id:'espresso', name:'Espresso', swatch:'linear-gradient(160deg,#3a2a1f,#1f160f)' },
];
const studyCafePrefs = state => ({ ...STUDY_CAFE_DEFAULT, ...(state?.studyCafe || {}) });
const studySceneCss = scene => {
  if (scene?.type === 'preset') return STUDY_SCENES.find(s => s.id === scene.id)?.css || null;
  if (scene?.type === 'image' && scene.url) return cssUrl(scene.url);
  return null;
};

async function searchUnsplash(query) {
  if (!Sync.configured()) return { results:[], msg:'Set up sync first — the Unsplash proxy uses the same token.' };
  try {
    const r = await fetch(`/api/unsplash?q=${encodeURIComponent(query)}`, { headers:{ Authorization:`Bearer ${Sync.getToken()}` } });
    const data = await r.json();
    if (data.error === 'not_configured') return { results:[], msg:'Add an Unsplash key to enable search — pasting a link still works.' };
    if (data.error) return { results:[], msg:'Search failed — try again.' };
    return { results:data.results || [], msg:data.results?.length ? null : 'No results.' };
  } catch { return { results:[], msg:'Search failed — try again.' }; }
}
/* Unsplash API guidelines require pinging download_location when a photo is used. */
function trackUnsplashDownload(r) {
  if (!r.downloadLocation || !Sync.configured()) return;
  fetch('/api/unsplash', {
    method:'POST',
    headers:{ Authorization:`Bearer ${Sync.getToken()}`, 'Content-Type':'application/json' },
    body:JSON.stringify({ downloadLocation:r.downloadLocation }),
  }).catch(()=>{});
}

/* ── Café UI kit ──
   Shared by every page while the Study Café theme is on, and by the Student Hub
   in any theme. CafeFrame paints the current section's scene behind the page and
   owns the Ambience panel; pages read it through CafeCtx (null when no frame). */
const CafeCtx = React.createContext(null);

/* Each section can have its own scene. Sections that haven't picked one follow
   the Student Hub's, which lives in the base scene/dim/blur fields of studyCafe. */
const sectionAmbience = (cafe, section) =>
  (section !== 'student' && cafe.scenes?.[section]) || { scene:cafe.scene, dim:cafe.dim, blur:cafe.blur };

/* Where today falls in a course's date range. Compared as YYYY-MM-DD keys
   (local today), not Date objects — new Date('YYYY-MM-DD') is UTC midnight,
   which is a day off on the start/end date itself in many timezones. */
/* Flexible courses: no fixed end date, just an aim — finish within a quarter,
   a year, two years… (c.timing === 'flex', c.aimMonths, c.aimDate = start +
   months). They're never "overdue"; past the aim they just say so. */
const AIM_PRESETS = [[3, 'A quarter'], [6, '6 months'], [12, 'A year'], [24, '2 years']];
const aimLabel = m => ({ 3:'a quarter', 6:'6 months', 12:'a year', 24:'2 years' })[m] || `${m} month${m !== 1 ? 's' : ''}`;
const isFlexCourse = c => c?.timing === 'flex' && !!c.aimDate;
const addMonthsKey = (key, m) => { const d = parseKey(key); const day = d.getDate(); d.setMonth(d.getMonth() + m); if (d.getDate() !== day) d.setDate(0); return fmtKey(d); };
/* the date a course is working towards: its end date, or a flexible course's aim */
const courseDueKey = c => c?.endDate || (isFlexCourse(c) ? c.aimDate : '');
/* the "…d left" stamp on course cards */
const courseStamp = (c, days) => {
  if (days === null) return null;
  if (isFlexCourse(c)) return days < 0 ? { text:`${-days}d past aim`, color:'var(--warning)' }
    : { text: days > 90 ? `~${Math.round(days / 30.44)} mo to aim` : `${days}d to aim`, color:'var(--text-secondary)' };
  return days < 0 ? { text:`${Math.abs(days)}d overdue`, color:'var(--danger)' }
    : days === 0 ? { text:'Due today', color:'var(--warning)' }
    : { text:`${days}d left`, color:days < 7 ? 'var(--warning)' : 'var(--text-secondary)' };
};
const coursePhase = c => {
  const today = todayKey();
  if (c.startDate && today < c.startDate) return 'upcoming';
  if (c.endDate && today > c.endDate) return 'overdue';
  return 'underway';
};
/* Only courses actually underway can be picked as a study focus: active,
   started, and not past their end date. */
const studyableCourses = courses => courses.filter(c => (c.status || 'active') === 'active' && coursePhase(c) === 'underway');

/* Logged study time plus the focus phase running right now (it's only banked
   when the phase ends or is skipped/ended), so the number moves while you
   study. When the phase ends, logStudy and the pom change land in the same
   render, so it never double-counts. */
function courseStudySecsOf(state, pom, id) {
  const running = pom?.study && pom.courseId === id && pom.phase === 'work' && !pom.awaitingStart
    ? Math.max(0, pom.workSecs - pom.remaining - (pom.banked || 0)) : 0;
  return Object.values(state.studyLog || {}).reduce((s, d) => s + (d.byCourse?.[id] || 0), 0) + running;
}

/* ── Weekly study goal ──
   A range of hours per Mon–Sun week (default 9–20h). Every course's study time
   counts, plus general study from the Student Hub; plain focus on Today or on
   a task doesn't. A session still running counts as it goes. */
const STUDY_ALERTS_KEY = 'folio_study_goal_alerts';
/* Course colours, spread round the colour wheel so no two look alike
   (green used to be a mint that sat right next to teal). Ids are what's
   stored on a course, so existing ids keep working. */
const COURSE_COLORS = [
  { id:'red',    name:'Red',    hex:'#ef4444' },
  { id:'orange', name:'Orange', hex:'#f97316' },
  { id:'yellow', name:'Yellow', hex:'#eab308' },
  { id:'green',  name:'Green',  hex:'#84cc16' },
  { id:'teal',   name:'Teal',   hex:'#14b8a6' },
  { id:'blue',   name:'Blue',   hex:'#3b82f6' },
  { id:'purple', name:'Purple', hex:'#a855f7' },
  { id:'pink',   name:'Pink',   hex:'#ec4899' },
];
const COURSE_HEX = Object.fromEntries(COURSE_COLORS.map(c => [c.id, c.hex]));
/* a new course gets the colour your current courses use least */
const nextCourseColor = courses => {
  const used = new Map(COURSE_COLORS.map(c => [c.id, 0]));
  (courses || []).filter(c => c.status !== 'completed').forEach(c => used.has(c.color) && used.set(c.color, used.get(c.color) + 1));
  return COURSE_COLORS.reduce((best, c) => used.get(c.id) < used.get(best.id) ? c : best, COURSE_COLORS[0]).id;
};
const studyGoalOf = state => {
  const c = studyCafePrefs(state);
  const min = Math.max(0.5, Number(c.weekMin) || 9), max = Math.max(min, Number(c.weekMax) || 20);
  return { min, max };
};
const studyWeekDays = (now = new Date()) => { const m = getMondayOfWeek(now.getTime()); return Array.from({ length:7 }, (_, i) => { const d = new Date(m); d.setDate(m.getDate() + i); return fmtKey(d); }); };
const pomStudyRunningSecs = pom => pom?.study && (pom.courseId || pom.general) && pom.phase === 'work' && !pom.awaitingStart
  ? Math.max(0, pom.workSecs - pom.remaining - (pom.banked || 0)) : 0;
/* { total, byDay:[7], byKey:{courseId|'_general': secs} } for the week containing `now` */
function studyWeekOf(state, pom, now = new Date()) {
  const days = studyWeekDays(now), log = state.studyLog || {}, today = fmtKey(now);
  const byKey = {}, byDay = days.map(day => {
    let s = 0;
    for (const [k, v] of Object.entries(log[day]?.byCourse || {})) { const n = Number(v) || 0; byKey[k] = (byKey[k] || 0) + n; s += n; }
    return s;
  });
  const run = pomStudyRunningSecs(pom), runIdx = days.indexOf(today);
  if (run && runIdx >= 0) { const k = pom.courseId || STUDY_GENERAL; byKey[k] = (byKey[k] || 0) + run; byDay[runIdx] += run; }
  return { days, total: byDay.reduce((a, b) => a + b, 0), byDay, byKey };
}
const fmtHrs = h => (Math.round(h * 10) / 10).toString().replace(/\.0$/, '') + 'h';
/* where you are against the range. 'behind' = Friday or later and under half the minimum */
function studyGoalStatus(total, goal, now = new Date()) {
  const minS = goal.min * 3600, maxS = goal.max * 3600;
  const dow = now.getDay(), lateWeek = dow === 5 || dow === 6 || dow === 0;
  const daysLeft = dow === 0 ? 1 : 8 - dow;   /* today included */
  if (total > maxS) return { kind:'over', over: total - maxS };
  if (total >= minS) return { kind:'in', toMax: maxS - total };
  const left = minS - total;
  return { kind: lateWeek && total < minS / 2 ? 'behind' : 'under', left, daysLeft, perDay: left / daysLeft };
}

function WeeklyStudyCard({ state, update, pom }) {
  const goal = studyGoalOf(state);
  const now = new Date();
  const wk = studyWeekOf(state, pom, now);
  const st = studyGoalStatus(wk.total, goal, now);
  const [editing, setEditing] = useState(false);
  const [minIn, setMinIn] = useState(String(goal.min));
  const [maxIn, setMaxIn] = useState(String(goal.max));
  const minV = Number(minIn), maxV = Number(maxIn);
  const valid = minV > 0 && maxV >= minV && maxV <= 120;
  const save = () => { if (!valid) return; update('studyCafe', prev => ({ ...STUDY_CAFE_DEFAULT, ...(prev || {}), weekMin:minV, weekMax:maxV })); setEditing(false); };
  const courses = state.courses || [];
  const segs = Object.entries(wk.byKey).filter(([, v]) => v > 0).map(([k, v]) => {
    const c = courses.find(x => x.id === k);
    return { k, v, label: c ? `${c.emoji || '📚'} ${c.title}` : k === STUDY_GENERAL ? 'General study' : 'Other course', color: c ? (COURSE_HEX[c.color] || COURSE_HEX.purple) : '#a8a29e' };
  }).sort((a, b) => b.v - a.v);
  const scale = Math.max(goal.max * 3600 * 1.12, wk.total * 1.04, 1);
  const pct = x => `${Math.min(100, x / scale * 100)}%`;
  const tone = st.kind === 'in' ? 'var(--success)' : st.kind === 'over' || st.kind === 'behind' ? 'var(--danger)' : 'var(--accent)';
  const msg = st.kind === 'in' ? `In your range ✓ — ${fmtStudy(st.toMax)} before you reach ${fmtHrs(goal.max)}`
    : st.kind === 'over' ? `${fmtStudy(st.over)} over your ${fmtHrs(goal.max)} limit — time to rest`
    : st.kind === 'behind' ? `Well behind — ${fmtStudy(st.left)} to reach ${fmtHrs(goal.min)} with ${st.daysLeft} day${st.daysLeft !== 1 ? 's' : ''} left`
    : `${fmtStudy(st.left)} to reach ${fmtHrs(goal.min)} · about ${fmtStudy(Math.ceil(st.perDay / 60) * 60)} a day over the ${st.daysLeft} day${st.daysLeft !== 1 ? 's' : ''} left`;
  const maxDay = Math.max(...wk.byDay, 1), todayIdx = wk.days.indexOf(fmtKey(now));
  const range = `${parseKey(wk.days[0]).toLocaleDateString('en-GB', { day:'numeric', month:'short' })} – ${parseKey(wk.days[6]).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}`;
  return (
    <div className="card wk-study" data-status={st.kind} aria-label="This week's study">
      <div className="wk-head">
        <div style={{ minWidth:0 }}>
          <div className="wk-title">This week's study</div>
          <div className="wk-sub">{range} · every course counts</div>
        </div>
        {!editing && <button type="button" className="cafe-chip" onClick={() => { setMinIn(String(goal.min)); setMaxIn(String(goal.max)); setEditing(true); }} title="Change your weekly range">Goal {fmtHrs(goal.min).slice(0, -1)}–{fmtHrs(goal.max)}</button>}
      </div>
      {editing && (
        <form className="wk-edit" onSubmit={e => { e.preventDefault(); save(); }}>
          <label>At least <input type="number" min="0.5" max="120" step="0.5" inputMode="decimal" value={minIn} onChange={e => setMinIn(e.target.value)} aria-label="Minimum hours a week"/> h</label>
          <label>at most <input type="number" min="0.5" max="120" step="0.5" inputMode="decimal" value={maxIn} onChange={e => setMaxIn(e.target.value)} aria-label="Maximum hours a week"/> h a week</label>
          <span style={{ flex:1 }}/>
          <button type="button" className="cafe-icon-btn" onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={!valid} style={{ opacity:valid ? 1 : .5 }}>Save</button>
          {!valid && <div className="wk-err">The most has to be at least the least (and 120h at most).</div>}
        </form>
      )}
      <div className="wk-main">
        <span className="wk-total">{wk.total ? fmtStudy(wk.total) : '0m'}</span>
        <span className="wk-msg" style={{ color:tone }}>{msg}</span>
      </div>
      <div className="wk-bar" role="img" aria-label={`${fmtStudy(wk.total) || '0m'} of a ${fmtHrs(goal.min)}–${fmtHrs(goal.max)} range`}>
        <div className="wk-band" style={{ left:pct(goal.min * 3600), width:`calc(${pct(goal.max * 3600)} - ${pct(goal.min * 3600)})` }}/>
        <div className="wk-fill">{segs.map(sg => <span key={sg.k} title={`${sg.label} · ${fmtStudy(sg.v)}`} style={{ width:`${sg.v / scale * 100}%`, background:sg.color }}/>)}</div>
        <div className="wk-tick" style={{ left:pct(goal.min * 3600) }}><span>{fmtHrs(goal.min)}</span></div>
        <div className="wk-tick" style={{ left:pct(goal.max * 3600) }}><span>{fmtHrs(goal.max)}</span></div>
      </div>
      <div className="wk-foot">
        <div className="wk-legend">
          {segs.length === 0 ? <span className="wk-sub">No study logged yet this week — start a timer on a course.</span>
            : segs.map(sg => <span key={sg.k} className="wk-key"><i style={{ background:sg.color }}/>{sg.label}<b>{fmtStudy(sg.v)}</b></span>)}
        </div>
        <div className="wk-days" aria-label="Study by day">
          {wk.byDay.map((v, i) => (
            <div key={i} className={`wk-day${i === todayIdx ? ' today' : ''}`} title={`${parseKey(wk.days[i]).toLocaleDateString('en-GB', { weekday:'long' })} · ${v ? fmtStudy(v) : 'nothing'}`}>
              <div className="wk-day-bar"><span style={{ height:`${v / maxDay * 100}%` }}/></div>
              <span>{MCAL_DAYS[i]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Focus time for one course over the last 7 days (today included). */
function courseWeekSecsOf(state, pom, id) {
  const since = fmtKey(new Date(Date.now() - 6 * 86400000));
  const running = pom?.study && pom.courseId === id && pom.phase === 'work' && !pom.awaitingStart
    ? Math.max(0, pom.workSecs - pom.remaining - (pom.banked || 0)) : 0;
  return Object.entries(state.studyLog || {}).reduce((s, [day, d]) => day >= since ? s + (d.byCourse?.[id] || 0) : s, 0) + running;
}

const AMB_LABEL = { fontSize:11, fontWeight:700, letterSpacing:'.06em', color:'var(--text-muted)', textTransform:'uppercase', marginBottom:8 };

function CafeFrame({ state, update, section, isMobile, children }) {
  const cafe = studyCafePrefs(state);
  const amb  = sectionAmbience(cafe, section);
  const hasOwnScene = section !== 'student' && !!cafe.scenes?.[section];
  const [open, setOpen]           = useState(false);
  const [url, setUrl]             = useState('');
  const [query, setQuery]         = useState('');
  const [results, setResults]     = useState([]);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg]             = useState(null);
  /* Slider positions while dragging — committed on release so a drag doesn't
     rewrite the whole cached state blob on every pixel. */
  const [draft, setDraft]         = useState(null);

  const dim  = draft?.dim  ?? amb.dim;
  const blur = draft?.blur ?? amb.blur;
  const sceneCss = studySceneCss(amb.scene);
  const onScene  = !!sceneCss;
  const label    = SECTION_LABELS[section] || 'This page';

  const setCafe = patch => update('studyCafe', prev => ({ ...STUDY_CAFE_DEFAULT, ...(prev || {}), ...patch }));
  const setAmb  = patch => update('studyCafe', prev => {
    const cur = { ...STUDY_CAFE_DEFAULT, ...(prev || {}) };
    if (section === 'student') return { ...cur, ...patch };
    return { ...cur, scenes:{ ...(cur.scenes || {}), [section]:{ ...sectionAmbience(cur, section), ...patch } } };
  });
  const useEverywhere = () => update('studyCafe', prev => ({ ...STUDY_CAFE_DEFAULT, ...(prev || {}), scene:amb.scene, dim:amb.dim, blur:amb.blur, scenes:{} }));
  const followHub = () => update('studyCafe', prev => {
    const cur = { ...STUDY_CAFE_DEFAULT, ...(prev || {}) };
    const scenes = { ...(cur.scenes || {}) };
    delete scenes[section];
    return { ...cur, scenes };
  });
  const commitDraft = () => { if (draft) { setAmb(draft); setDraft(null); } };
  const close = () => { commitDraft(); setOpen(false); };

  const runSearch = async q => {
    const term = (q ?? query).trim();
    if (!term) return;
    setQuery(term); setSearching(true); setMsg(null);
    const r = await searchUnsplash(term);
    setResults(r.results); setMsg(r.msg); setSearching(false);
  };
  const pickPhoto = scene => setAmb({ scene, dim:Math.max(amb.dim, 30) });
  const applyUrl = () => {
    const u = url.trim();
    if (!/^https:\/\//i.test(u)) { setMsg('Use an https:// image link.'); return; }
    setMsg(null);
    pickPhoto({ type:'image', url:u, source:'url', attribution:null });
  };
  const pickResult = r => {
    pickPhoto({ type:'image', url:r.fullUrl, source:'unsplash', attribution:r.photographer });
    trackUnsplashDownload(r);
  };

  const ctx = useMemo(() => ({ onScene, openAmbience:() => setOpen(true) }), [onScene]);

  return (
    <CafeCtx.Provider value={ctx}>
      <div className="study-cafe" data-cafe-style={cafe.style}
        style={{ position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {onScene && (
          <div aria-hidden="true" className="cafe-scene"
            style={{ inset:blur ? -blur * 2 : 0, backgroundImage:sceneCss, filter:blur ? `blur(${blur}px)` : 'none' }}/>
        )}
        {onScene && dim > 0 && (
          <div aria-hidden="true" className="cafe-scene" style={{ inset:0, background:`rgba(18,12,8,${dim / 100})` }}/>
        )}
        <div style={{ position:'relative', flex:1, minHeight:0, display:'flex', flexDirection:'column' }}>
          {children}
        </div>
        {amb.scene?.source === 'unsplash' && amb.scene.attribution?.name && (
          <div style={{ position:'absolute', right:12, bottom:10, fontSize:11, color:'rgba(255,255,255,.8)', textShadow:'0 1px 3px rgba(0,0,0,.6)', fontFamily:'Manrope,sans-serif', zIndex:1 }}>
            Photo by{' '}
            {safeHttpUrl(amb.scene.attribution.profileUrl)
              ? <a href={`${safeHttpUrl(amb.scene.attribution.profileUrl)}?utm_source=folio&utm_medium=referral`} target="_blank" rel="noopener noreferrer" style={{ color:'inherit', fontWeight:600 }}>{amb.scene.attribution.name}</a>
              : <span style={{ fontWeight:600 }}>{amb.scene.attribution.name}</span>}
            {' '}on{' '}
            <a href="https://unsplash.com/?utm_source=folio&utm_medium=referral" target="_blank" rel="noopener noreferrer" style={{ color:'inherit', fontWeight:600 }}>Unsplash</a>
          </div>
        )}

        {open && (
          <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) close(); }}>
            <div className="modal fadeUp" style={{ width:540, maxWidth:'95vw', maxHeight:'90vh', overflowY:'auto' }}>
              <div style={{ padding:'18px 22px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', position:'sticky', top:0, background:'var(--modal-bg)', zIndex:1 }}>
                <div>
                  <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600, color:'var(--text-primary)' }}>Ambience · {label}</div>
                  <div style={{ fontSize:12, color:'var(--text-secondary)', marginTop:2 }}>
                    {section === 'student' ? 'Set the scene — other sections follow it until you give them their own'
                      : hasOwnScene ? `${label} has its own scene` : `${label} follows the Student Hub's scene — pick one to give it its own`}
                  </div>
                </div>
                <button onClick={close} aria-label="Close" style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:20, lineHeight:1 }}>×</button>
              </div>

              <div style={{ padding:'18px 22px', display:'flex', flexDirection:'column', gap:20 }}>
                <div>
                  <div style={AMB_LABEL}>Scene</div>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))', gap:8 }}>
                    {STUDY_SCENES.map(s => (
                      <div key={s.id} onClick={() => setAmb({ scene:{ type:'preset', id:s.id } })}
                        className={`cafe-tile${amb.scene?.type === 'preset' && amb.scene.id === s.id ? ' sel' : ''}`}
                        style={{ backgroundImage:s.css }}>
                        <span className="cafe-tile-label">{s.name}</span>
                      </div>
                    ))}
                    {amb.scene?.type === 'image' && (
                      <div className="cafe-tile sel" style={{ backgroundImage:sceneCss }}>
                        <span className="cafe-tile-label">Your photo</span>
                      </div>
                    )}
                    <div onClick={() => setAmb({ scene:null })} className={`cafe-tile${!amb.scene ? ' sel' : ''}`}
                      style={{ background:'var(--fill)', display:'flex', alignItems:'center', justifyContent:'center', textAlign:'center', padding:6, fontSize:11.5, fontWeight:600, color:'var(--text-secondary)' }}>
                      No scene
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
                    <button type="button" className="cafe-chip" onClick={useEverywhere}>Use this scene in every section</button>
                    {hasOwnScene && <button type="button" className="cafe-chip" onClick={followHub}>Follow the Student Hub instead</button>}
                  </div>
                </div>

                <div>
                  <div style={AMB_LABEL}>Your own photo</div>
                  <form onSubmit={e => { e.preventDefault(); runSearch(); }} style={{ display:'flex', gap:8, marginBottom:8 }}>
                    <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search Unsplash…" className="input" style={{ flex:1 }}/>
                    <button type="submit" className="btn-ghost" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
                  </form>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:10 }}>
                    {STUDY_PHOTO_IDEAS.map(q => (
                      <button key={q} type="button" className="cafe-chip" onClick={() => runSearch(q)}>{q}</button>
                    ))}
                  </div>
                  {results.length > 0 && (
                    <div className="scrollbar" style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(96px,1fr))', gap:8, maxHeight:230, overflowY:'auto', marginBottom:10 }}>
                      {results.map(r => (
                        <div key={r.id} title={r.photographer?.name} onClick={() => pickResult(r)}
                          className={`cafe-tile${amb.scene?.url === r.fullUrl ? ' sel' : ''}`}
                          style={{ backgroundImage:cssUrl(r.thumbUrl)||'none' }}/>
                      ))}
                    </div>
                  )}
                  <div style={{ display:'flex', gap:8 }}>
                    <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') applyUrl(); }}
                      placeholder="…or paste an image link (https://)" className="input" style={{ flex:1 }}/>
                    <button type="button" className="btn-primary" onClick={applyUrl}>Apply</button>
                  </div>
                  {msg && <div style={{ fontSize:12, color:'var(--text-secondary)', marginTop:8 }}>{msg}</div>}
                </div>

                {onScene && (
                  <div>
                    <div style={AMB_LABEL}>Mood</div>
                    <label style={{ display:'block', marginBottom:12 }}>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:12.5, color:'var(--text-tertiary)', marginBottom:4 }}><span>Dim the lights</span><span>{dim}%</span></div>
                      <input type="range" min="0" max="85" value={dim} className="cafe-range"
                        onChange={e => setDraft(d => ({ ...(d || {}), dim:+e.target.value }))}
                        onPointerUp={commitDraft} onKeyUp={commitDraft} onTouchEnd={commitDraft}/>
                    </label>
                    <label style={{ display:'block' }}>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:12.5, color:'var(--text-tertiary)', marginBottom:4 }}><span>Soft focus</span><span>{blur}px</span></div>
                      <input type="range" min="0" max="16" value={blur} className="cafe-range"
                        onChange={e => setDraft(d => ({ ...(d || {}), blur:+e.target.value }))}
                        onPointerUp={commitDraft} onKeyUp={commitDraft} onTouchEnd={commitDraft}/>
                    </label>
                  </div>
                )}

                <div>
                  <div style={AMB_LABEL}>Cards · every section</div>
                  <div className="cafe-seg">
                    {STUDY_CARD_STYLES.map(s => (
                      <button key={s.id} type="button" className={cafe.style === s.id ? 'sel' : ''} onClick={() => setCafe({ style:s.id })}>
                        <span style={{ width:'100%', height:34, borderRadius:8, background:s.swatch, border:'1px solid var(--border)' }}/>
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>

                <label style={{ display:'flex', alignItems:'center', gap:10, fontSize:13, color:'var(--text-primary)', cursor:'pointer' }}>
                  <input type="checkbox" checked={cafe.showUpNext} onChange={e => setCafe({ showUpNext:e.target.checked })}
                    style={{ accentColor:'var(--accent)', width:16, height:16 }}/>
                  Show the “Up next” board on the Student Hub
                </label>

                <div style={{ display:'flex', justifyContent:'space-between', gap:8, paddingTop:4 }}>
                  <button type="button" className="btn-ghost" onClick={() => { setDraft(null); update('studyCafe', prev => ({ ...STUDY_CAFE_DEFAULT, timerPreset:(prev || {}).timerPreset || STUDY_CAFE_DEFAULT.timerPreset })); }}>Reset all sections</button>
                  <button type="button" className="btn-primary" onClick={close}>Done</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </CafeCtx.Provider>
  );
}

/* The Ambience button for a page header. Renders nothing outside a CafeFrame
   (other themes, apart from the Student Hub, don't have scenes). */
function AmbienceButton() {
  const ctx = useContext(CafeCtx);
  if (!ctx) return null;
  return (
    <button type="button" onClick={ctx.openAmbience} className={ctx.onScene ? 'cafe-glass-btn' : 'btn-ghost cafe-soft-btn'}>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="7" cy="18" r="2" fill="currentColor"/></svg>
      Ambience
    </button>
  );
}

/* Secondary header button that reads well on a scene and off it. */
const cafeSecondaryCls = ctx => ctx?.onScene ? 'cafe-glass-btn' : 'btn-ghost cafe-soft-btn';

/* Page header in the hub's style: small eyebrow line, big serif title,
   subtitle, actions on the right. On a scene the text switches to light. */
function CafeHero({ eyebrow, title, subtitle, actions, isMobile, style }) {
  const ctx = useContext(CafeCtx);
  return (
    <div className={ctx?.onScene ? 'cafe-on-scene' : undefined}
      style={{ display:'flex', alignItems:isMobile ? 'flex-start' : 'flex-end', flexDirection:isMobile ? 'column' : 'row', gap:isMobile ? 14 : 12, justifyContent:'space-between', marginBottom:isMobile ? 18 : 26, ...style }}>
      <div style={{ minWidth:0 }}>
        {eyebrow && (
          <div style={{ display:'flex', alignItems:'center', flexWrap:'wrap', gap:6, fontSize:12.5, fontWeight:600, opacity:.85, marginBottom:4 }}>{eyebrow}</div>
        )}
        <div style={{ fontFamily:'Fraunces,serif', fontSize:isMobile ? 26 : 34, fontWeight:600, lineHeight:1.1, wordBreak:'break-word' }}>{title}</div>
        {subtitle && <div style={{ fontSize:13, opacity:.78, marginTop:5 }}>{subtitle}</div>}
      </div>
      {actions && <div style={{ display:'flex', gap:8, flexShrink:0, flexWrap:'wrap' }}>{actions}</div>}
    </div>
  );
}

/* Small uppercase section label ("On the desk"), light when it sits on a scene. */
function ShelfLabel({ children, action, style }) {
  const ctx = useContext(CafeCtx);
  return (
    <div className={ctx?.onScene ? 'cafe-on-scene' : undefined}
      style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:8, marginBottom:12, ...style }}>
      <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:'.09em', textTransform:'uppercase', opacity:.85 }}>{children}</span>
      {action}
    </div>
  );
}

const CAFE_CUP = (
  <svg className="cafe-cup" viewBox="0 0 32 32" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path className="steam s1" d="M11 9c-1.2-1.4 1.2-2.6 0-4"/>
    <path className="steam s2" d="M15.5 9c-1.2-1.4 1.2-2.6 0-4"/>
    <path className="steam s3" d="M20 9c-1.2-1.4 1.2-2.6 0-4"/>
    <path d="M6 13h18v6a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/>
    <path d="M24 15h1.5a3 3 0 0 1 0 6H23"/>
  </svg>
);

/* "☕ Good afternoon, <name> ✎ · Thursday 26 November" — the name is editable in
   place and synced via state.profile (shared with every greeting in the app). */
function GreetingEyebrow({ state, update, isMobile }) {
  const [editing, setEditing] = useState(false);
  const hour     = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const userName = profileName(state);
  const save = v => {
    const name = v.trim().slice(0, 40);
    if (name !== userName) update('profile', p => ({ ...(p || {}), name }));
    setEditing(false);
  };
  return (
    <>
      {CAFE_CUP}
      <span>{greeting}{editing ? ',' : userName ? `, ${userName}` : ''}</span>
      {editing ? (
        <input autoFocus defaultValue={userName} maxLength={40} placeholder="Your name" aria-label="Your name"
          className="cafe-name-input"
          onBlur={e => save(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') { e.currentTarget.value = userName; e.currentTarget.blur(); }
          }}/>
      ) : (
        <button type="button" className="cafe-name-btn" onClick={() => setEditing(true)}
          aria-label={userName ? 'Change your name' : 'Add your name'} title={userName ? 'Change your name' : 'Add your name'}>
          {userName
            ? <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            : '+ Add your name'}
        </button>
      )}
      <span style={isMobile ? { flexBasis:'100%', paddingLeft:26 } : undefined}>
        {isMobile ? '' : '· '}{new Date().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' })}
      </span>
    </>
  );
}

/* "just now" / "5m ago" / "3h ago" / "2d ago" / "12 Nov" */
const fmtAgo = ts => {
  const d = Date.now() - (Number(ts) || 0);
  if (d < 60e3) return 'just now';
  if (d < 3600e3) return `${Math.floor(d / 60e3)}m ago`;
  if (d < 86400e3) return `${Math.floor(d / 3600e3)}h ago`;
  if (d < 7 * 86400e3) return `${Math.floor(d / 86400e3)}d ago`;
  return new Date(ts).toLocaleDateString('en-GB', { day:'numeric', month:'short' });
};

/* Book-spine colours for library cards — a muted café palette, picked per item
   from its id so each note keeps its colour, like books on a shelf. */
const LIB_SPINES = ['#a8642f', '#6b8f71', '#8a5a83', '#4f7ca8', '#b5704f', '#7a7f3e', '#9a4f4f'];
const spineFor = id => {
  let h = 0;
  for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return LIB_SPINES[Math.abs(h) % LIB_SPINES.length];
};

/* A note as a library card: spine, serif title, two-line preview, edited time. */
function LibNoteCard({ note, onOpen, stamp }) {
  return (
    <div className="card cafe-course cafe-libnote" onClick={onOpen}>
      <span className="cafe-spine" style={{ background:spineFor(note.id) }}/>
      <div style={{ display:'flex', alignItems:'flex-start', gap:10, marginBottom:6 }}>
        <div style={{ flex:1, minWidth:0, fontFamily:'Fraunces,serif', fontWeight:600, fontSize:15, lineHeight:1.25, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{note.title || 'Untitled'}</div>
        {stamp && <span className="cafe-stamp" style={{ color:'var(--accent)', flexShrink:0 }}>{stamp}</span>}
      </div>
      <div style={{ fontSize:12, color:'var(--text-secondary)', lineHeight:1.5, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden', wordBreak:'break-word', minHeight:36 }}>{notePreview(note.body) || 'Empty note'}</div>
      <div style={{ marginTop:10, fontSize:11, color:'var(--text-muted)', display:'flex', gap:8, flexWrap:'wrap' }}>
        <span>Edited {fmtAgo(note.updated)}</span>
        {(note.tags || []).slice(0, 2).map(t => <span key={t}>{t}</span>)}
      </div>
    </div>
  );
}

/* Library-card date stamp for anything with a due/end date. */
const dueStamp = (key, doneLabel) => {
  if (doneLabel) return { text:doneLabel, color:'var(--success)' };
  if (!key) return null;
  const today = todayKey();
  if (key === today) return { text:'Due today', color:'var(--warning)' };
  const days = Math.round((new Date(key + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000);
  if (days < 0) return { text:`${-days}d overdue`, color:'var(--danger)' };
  return { text:`${days}d left`, color:days < 3 ? 'var(--warning)' : 'var(--text-secondary)' };
};

/* The study timer card (Student Hub, Today, and compact on a course page).
   Drives the app-wide pom, so alerts and Web Push keep working. */
/* `focus` (Today): a general focus timer rather than a study one — starts as
   "Just focus", and can be pointed at a task (its time and sessions land on
   the task) or an underway course. Breaks follow the same presets either way. */
function StudyTimerCard({ state, update, pom, setPom, compact, fixedCourseId, focus }) {
  const [timerCourse, setTimerCourse] = useState('');
  const [notifPerm, setNotifPerm]     = useState(() => ('Notification' in window) ? Notification.permission : 'denied');
  const courses     = state.courses || [];
  const cafe        = studyCafePrefs(state);
  const setCafe     = patch => update('studyCafe', prev => ({ ...STUDY_CAFE_DEFAULT, ...(prev || {}), ...patch }));
  const timerPreset = STUDY_TIMER_PRESETS.find(p => p.id === cafe.timerPreset) || STUDY_TIMER_PRESETS[0];
  const pomTask     = pom?.taskId ? (state.tasks || []).find(t => t.id === pom.taskId) : null;
  const todayStudy  = (state.studyLog || {})[todayKey()] || { secs:0, sessions:0 };
  const studyable   = studyableCourses(courses);
  /* A previously picked course can drop out of the list (dates edited, paused,
     midnight rollover) — fall back to General study rather than keep a stale id. */
  const timerCourseId = studyable.some(c => c.id === timerCourse) ? timerCourse : '';
  /* Today's picker: open tasks, nearest due first (overdue and today on top), then courses */
  const focusTasks = focus ? (state.tasks || []).filter(t => !t.done && !t.archived)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (b.updated || 0) - (a.updated || 0)).slice(0, 30) : [];
  const [focusPick, setFocusPick] = useState('');
  const pickValid = !focusPick
    || (focusPick.startsWith('t:') && focusTasks.some(t => 't:' + t.id === focusPick))
    || (focusPick.startsWith('c:') && studyable.some(c => 'c:' + c.id === focusPick));
  const focusVal = pickValid ? focusPick : '';
  const taskDueTag = t => !t.due ? '' : t.due < todayKey() ? ' · overdue' : t.due === todayKey() ? ' · today' : ` · ${parseKey(t.due).toLocaleDateString(undefined, { weekday:'short', day:'numeric', month:'short' })}`;

  const startStudy = (courseId, taskId) => {
    if (pom) pomStop(pom, setPom, state.tasks, update, pomTask);
    const course   = courses.find(c => c.id === courseId);
    const task     = taskId ? (state.tasks || []).find(t => t.id === taskId) : null;
    if (task?.parked && pomResume(task, setPom, update)) return;   /* left for later: pick it up */
    const workSecs = timerPreset.work * 60;
    const next = {
      study:true, courseId:course?.id || null, taskId:task?.id || null, general:!course && !task && !focus,
      label:course ? course.title : task ? task.title : focus ? 'Focus' : 'Study session',
      mode:'pomodoro', phase:'work', remaining:workSecs, endsAt:Date.now() + workSecs * 1000,
      sessionsDone:0, workSecs, breakSecs:timerPreset.brk * 60,
      longBreakSecs:timerPreset.long * 60, longEvery:STUDY_LONG_EVERY, long:false,
      paused:false, awaitingStart:false,
    };
    setPom(next);
    schedulePomodoroNotification(buildPomNotif(next, task));
  };
  const enableTimerAlerts = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted' && pom && !pom.paused && !pom.awaitingStart && pom.endsAt) {
      schedulePomodoroNotification(buildPomNotif(pom, pomTask));
    }
  };

  const alertHint = notifPerm === 'default' && (
    <button type="button" onClick={enableTimerAlerts} className="cafe-chip" style={{ alignSelf:'center' }}>
      🔔 Alert me when it ends
    </button>
  );
  const sessions = todayStudy.sessions;
  const courseSecs = fixedCourseId ? courseStudySecsOf(state, pom, fixedCourseId) : 0;
  const studyLine = (
    <span style={{ fontSize:11.5, color:'var(--text-secondary)' }}>
      {fixedCourseId
        ? (courseSecs > 0 ? `Studied ${fmtStudy(courseSecs)} so far` : 'Not studied yet')
        : (todayStudy.secs > 0 ? `Focused today · ${fmtStudy(todayStudy.secs)}${sessions ? ` · ${sessions} session${sessions !== 1 ? 's' : ''}` : ''}` : 'No focus time yet today')}
    </span>
  );

  if (!pom) {
    const title = (
      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M9 2h6"/></svg>
        <span style={{ fontFamily:'Fraunces,serif', fontSize:16, fontWeight:600, color:'var(--text-primary)' }}>{compact ? 'Study this course' : focus ? 'Focus timer' : 'Study timer'}</span>
      </div>
    );
    const presets = (
      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
        {STUDY_TIMER_PRESETS.map(p => (
          <button key={p.id} type="button" className={`cafe-chip${p.id === timerPreset.id ? ' sel' : ''}`}
            onClick={() => setCafe({ timerPreset:p.id })} title={`${p.work} min focus, ${p.brk} min break, ${p.long} min long break after every ${STUDY_LONG_EVERY} sessions`}>
            {p.name} · {p.work}/{p.brk}
          </button>
        ))}
      </div>
    );
    const startBtn = (
      <button type="button" className="btn-primary cafe-btn-ico" onClick={() => focus
        ? startStudy(focusVal.startsWith('c:') ? focusVal.slice(2) : '', focusVal.startsWith('t:') ? focusVal.slice(2) : null)
        : startStudy(fixedCourseId ?? timerCourseId)}>
        {CAFE_PLAY}Start {timerPreset.work}m focus
      </button>
    );
    if (compact) return (
      <div className="card" style={{ padding:'14px 18px', display:'flex', alignItems:'center', gap:14, flexWrap:'wrap', marginBottom:24 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:3, marginRight:'auto' }}>{title}{studyLine}</div>
        {presets}
        {startBtn}
      </div>
    );
    return (
      <div className="card" style={{ padding:'16px 18px', display:'flex', flexDirection:'column', gap:12 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:3 }}>{title}{studyLine}</div>
        {focus ? (
          <select value={focusVal} onChange={e => setFocusPick(e.target.value)} className="input" aria-label="What are you focusing on?">
            <option value="">Just focus</option>
            {focusTasks.length > 0 && (
              <optgroup label="A task">
                {focusTasks.map(t => <option key={t.id} value={'t:' + t.id}>{t.title}{taskDueTag(t)}</option>)}
              </optgroup>
            )}
            {studyable.length > 0 && (
              <optgroup label="A course">
                {studyable.map(c => <option key={c.id} value={'c:' + c.id}>{c.emoji || '📚'} {c.title}</option>)}
              </optgroup>
            )}
          </select>
        ) : (
          <select value={timerCourseId} onChange={e => setTimerCourse(e.target.value)} className="input" aria-label="What are you studying?">
            <option value="">General study</option>
            {studyable.map(c => (
              <option key={c.id} value={c.id}>{c.emoji || '📚'} {c.title}</option>
            ))}
          </select>
        )}
        {!focus && studyable.length === 0 && courses.some(c => c.status !== 'completed') && (
          <span style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:-4 }}>
            No courses underway right now — only active courses within their dates can be picked.
          </span>
        )}
        {presets}
        <span style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:-6, display:'flex', justifyContent:'space-between', gap:8, flexWrap:'wrap' }}>
          <span>Long break ({timerPreset.long}m) after every {STUDY_LONG_EVERY} sessions</span>
          <button type="button" className="cafe-shelf-link" style={{ fontSize:11.5 }} onClick={() => playChime('focus')} title="Play the sound the timer makes when a focus session ends">Test chime</button>
        </span>
        {startBtn}
        {alertHint}
      </div>
    );
  }

  const isCap    = pom.mode === 'cap';
  const isWork   = pom.phase === 'work';
  const total    = pomPhaseSecs(pom);
  const progress = total > 0 ? (total - pom.remaining) / total : 0;
  const tint     = isCap || pom.awaitingStart ? 'var(--warning)' : isWork ? 'var(--accent)' : 'var(--success)';
  const status   = isCap ? 'Time cap'
    : pom.awaitingStart ? (isWork ? 'Break over — ready to focus' : (pom.long ? 'Focus done — time for a long break' : 'Focus done — take a break'))
    : pom.paused ? 'Paused'
    : isWork ? 'Focusing' : (pom.long ? 'On a long break ☕☕' : 'On a break ☕');
  const skipLabel = isWork ? (pomBreakAfter(pom, pom.sessionsDone + 1).isLong ? 'Skip to long break' : 'Skip to break') : 'Skip to focus';
  /* where this focus session / break sits in the cycle that ends in a long break */
  const cycleN    = pom.longEvery;
  const cycleLine = !isCap && cycleN
    ? (isWork ? `Session ${pom.sessionsDone % cycleN + 1} of ${cycleN}`
      : pom.long ? 'Cycle complete — rest up'
      : `Session ${(pom.sessionsDone - 1) % cycleN + 1} of ${cycleN} done`)
    : null;
  const name = pomTask?.title || pom.label || 'Focus';
  const size = compact ? 76 : 132, r = compact ? 32 : 57, sw = compact ? 6 : 8;
  const circ = 2 * Math.PI * r;
  const ring = (
    <svg className="cafe-timer-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink:0 }}
      role="img" aria-label={`${fmtClock(pom.remaining)} remaining`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-active)" strokeWidth={sw}/>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tint} strokeWidth={sw}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - progress)} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}/>
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="var(--text-primary)"
        fontSize={compact ? 16 : 28} fontWeight="600" fontFamily="Fraunces,serif">{fmtClock(pom.remaining)}</text>
    </svg>
  );
  /* Full card: main action on its own row, Skip + End side by side beneath it, so a
     long label ("Start long break") never strands End on a line by itself.
     Compact (course page): one wrapping row. */
  const primaryBtn = (
    <button type="button" className="btn-primary cafe-btn-ico" style={compact ? undefined : { gridColumn:'1 / -1' }}
      onClick={() => pomPlayClick(pom, setPom, pomTask)}>
      {pom.awaitingStart || pom.paused ? CAFE_PLAY : CAFE_PAUSE}
      {pom.awaitingStart ? `Start ${isWork ? 'focus' : (pom.long ? 'long break' : 'break')}` : pom.paused ? 'Resume' : 'Pause'}
    </button>
  );
  const skipBtn = !isCap && (
    <button type="button" className="cafe-icon-btn" onClick={() => pomSkip(pom, setPom, state.tasks, update, pomTask)}
      title={skipLabel}>Skip</button>
  );
  const endBtn = (
    <button type="button" className="cafe-icon-btn" style={!compact && isCap ? { gridColumn:'1 / -1' } : undefined}
      onClick={() => pomStop(pom, setPom, state.tasks, update, pomTask)} title="End session">End</button>
  );
  const leaveBtn = pomTask && !pomTask.done && (
    <button type="button" className="cafe-icon-btn" style={compact ? undefined : { gridColumn:'1 / -1' }}
      onClick={() => pomPark(pom, setPom, update, pomTask)} title="Put this session on hold on the task — pick it up later">Leave for later</button>
  );
  const controls = compact
    ? <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>{primaryBtn}{skipBtn}{endBtn}{leaveBtn}</div>
    : <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, width:'100%' }}>{primaryBtn}{skipBtn}{endBtn}{leaveBtn}</div>;
  const cups = !isCap && pom.sessionsDone > 0 && (
    <div style={{ display:'flex', gap:3, justifyContent:compact ? 'flex-start' : 'center', fontSize:12 }}
      title={`${pom.sessionsDone} focus session${pom.sessionsDone !== 1 ? 's' : ''} this sitting`}>
      {Array.from({ length:Math.min(pom.sessionsDone, 8) }, (_, i) => <span key={i}>☕</span>)}
    </div>
  );
  const header = (
    <div style={{ minWidth:0, maxWidth:'100%' }}>
      <div style={{ fontSize:10, fontWeight:700, letterSpacing:'.1em', textTransform:'uppercase', color:tint }}>{status}</div>
      <div style={{ fontSize:13.5, fontWeight:600, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginTop:2 }} title={name}>{name}</div>
      {cycleLine && <div style={{ fontSize:11, color:'var(--text-secondary)', marginTop:2 }}>{cycleLine}</div>}
    </div>
  );
  if (compact) return (
    <div className="card" data-timer-card style={{ padding:'14px 18px', display:'flex', alignItems:'center', gap:16, flexWrap:'wrap', marginBottom:24 }}>
      {ring}
      <div style={{ flex:1, minWidth:180, display:'flex', flexDirection:'column', gap:8 }}>{header}{controls}{cups}</div>
      {alertHint}
    </div>
  );
  return (
    <div className="card" data-timer-card style={{ padding:'16px 18px', display:'flex', flexDirection:'column', alignItems:'center', gap:10, textAlign:'center' }}>
      {header}
      {ring}
      {controls}
      {cups}
      {studyLine}
      {alertHint}
    </div>
  );
}

/* ── Flashcards: spaced repetition (FSRS) + active recall ──
   Scheduling is ts-fsrs (vendor/ts-fsrs.umd.js, global FSRS) — the same
   algorithm modern Anki uses. A card's FSRS state lives in card.srs with
   dates as ms so it survives JSON; null means "new, never reviewed". */
const DAY_MS = 86400000;
let _fsrsEngine = null;
const fsrsEngine = () => {
  if (_fsrsEngine) return _fsrsEngine;
  const F = window.FSRS;
  if (!F) return null;
  _fsrsEngine = F.fsrs(F.generatorParameters({ enable_fuzz:true, enable_short_term:true, request_retention:0.9 }));
  return _fsrsEngine;
};
const srsToFsrs = s => s
  ? { ...s, due:new Date(Number(s.due) || Date.now()), last_review:s.last_review ? new Date(s.last_review) : undefined }
  : window.FSRS.createEmptyCard(new Date());
const fsrsToSrs = c => ({
  due:+c.due, stability:c.stability, difficulty:c.difficulty, elapsed_days:c.elapsed_days,
  scheduled_days:c.scheduled_days, learning_steps:c.learning_steps, reps:c.reps, lapses:c.lapses,
  state:c.state, last_review:c.last_review ? +c.last_review : null,
});
const endOfDayMs = (key = todayKey()) => parseKey(key).getTime() + DAY_MS - 1;
/* A new card's first review is the day after it was written — you've only
   just written the answer, so testing it straight away proves little. "Review
   all" still lets you go over new cards the same day. */
const newCardFirstDue = created => { const d = new Date(Number(created) || 0); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); return d.getTime(); };
const cardDueMs = c => c?.srs ? (Number(c.srs.due) || 0) : newCardFirstDue(c?.created);
/* "Due today" means due any time before midnight — learning steps of a few
   minutes, and reviews scheduled for later today, all count. */
const isCardDue = (c, key = todayKey()) => cardDueMs(c) <= endOfDayMs(key);
const cardDueKey = c => fmtKey(new Date(Math.max(cardDueMs(c), Date.now())));
const fmtInterval = ms => {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(ms / DAY_MS);
  if (d < 31) return `${d}d`;
  if (d < 365) return `${Math.round(d / 30)}mo`;
  return `${(d / 365).toFixed(d < 3650 ? 1 : 0)}y`;
};
const RATINGS = [
  { r:1, key:'again', label:'Again', color:'var(--danger)' },
  { r:2, key:'hard',  label:'Hard',  color:'var(--warning)' },
  { r:3, key:'good',  label:'Good',  color:'var(--success)' },
  { r:4, key:'easy',  label:'Easy',  color:'var(--accent)' },
];

/* Fill in the blanks: {{answer}} or {{answer::hint}} */
const CLOZE_RE = /\{\{([\s\S]+?)\}\}/g;
function clozeParts(text) {
  const out = []; let last = 0, i = 0, m;
  CLOZE_RE.lastIndex = 0;
  while ((m = CLOZE_RE.exec(text || ''))) {
    if (m.index > last) out.push({ kind:'text', v:text.slice(last, m.index) });
    const [ans, hint] = m[1].split('::');
    out.push({ kind:'blank', i:i++, v:ans.trim(), hint:(hint || '').trim() });
    last = m.index + m[0].length;
  }
  if (last < (text || '').length) out.push({ kind:'text', v:text.slice(last) });
  return out;
}
const clozeCount = text => clozeParts(text).filter(p => p.kind === 'blank').length;
const normAnswer = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/* Edit distance where swapping two neighbouring letters ("retrun") counts as
   one typo, not two (optimal string alignment). */
function editDistance(a, b) {
  if (a === b) return 0;
  const d = Array.from({ length:a.length + 1 }, (_, i) => { const r = new Array(b.length + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/* 'right' | 'close' (a typo or two) | 'wrong' */
function gradeAnswer(given, expected) {
  const g = normAnswer(given), e = normAnswer(expected);
  if (!g) return 'wrong';
  if (g === e) return 'right';
  return editDistance(g, e) <= Math.max(1, Math.floor(e.length / 6)) ? 'close' : 'wrong';
}
const cardPreview = c => {
  const t = (c.type === 'cloze'
    ? (c.text || '').replace(CLOZE_RE, (_, x) => `[${x.split('::')[0].trim()}]`)
    : (c.front || '')).replace(/```[\w#+.-]*\n?([\s\S]*?)\n?```/g, (_, code) => ` ${code.split('\n')[0].trim()}… `).replace(/\s+/g, ' ').trim();
  const imgs = (c.frontImages || []).length;
  return t ? (imgs ? `${t} [image]` : t) : (imgs ? '[image]' : '');
};

/* ── Lesson revision: worked out automatically ──
   Ticking a lesson done stamps doneAt; revision then falls due on an expanding
   schedule (1, 3, 7, 14, 30 days after the previous revision). If the course
   has an end date, a revision that would land after it is pulled in so it
   happens before the deadline instead. Lessons with flashcards are revised
   through their cards (FSRS picks the dates), so they're left out here.
   Lessons ticked before this existed have no doneAt: they get first-revision
   dates spread over the coming days, a few a day, rather than all at once. */
const LESSON_REVISE_DAYS = [1, 3, 7, 14, 30];
const LEGACY_REVISE_PER_DAY = 3;
const addDaysKey = (key, n) => { const d = parseKey(key); d.setDate(d.getDate() + n); return fmtKey(d); };
function lessonRevisionKey(lesson, course, legacyIdx = 0) {
  if (!lesson?.done) return null;
  const n = Number(lesson.revisions) || 0;
  if (n >= LESSON_REVISE_DAYS.length) return null;
  if (!lesson.doneAt && !lesson.lastRevised) return addDaysKey(todayKey(), 1 + Math.floor(legacyIdx / LEGACY_REVISE_PER_DAY));
  const baseKey = fmtKey(new Date(lesson.lastRevised || lesson.doneAt));
  let due = addDaysKey(baseKey, LESSON_REVISE_DAYS[n]);
  const end = course?.endDate;
  if (end) {
    const lastDay = addDaysKey(end, -1);
    if (due > lastDay && baseKey < lastDay) {
      const span = Math.round((parseKey(lastDay) - parseKey(baseKey)) / DAY_MS);
      due = addDaysKey(baseKey, Math.max(1, Math.ceil(span / 2)));
    }
  }
  return due;
}
/* Everything there is to revise, with the day each falls due. */
function revisionPlan(state) {
  const cards = state.flashcards || [];
  const lessonsWithCards = new Set(cards.filter(c => c.lessonId).map(c => c.lessonId));
  const lessons = [];
  let legacyIdx = 0;
  for (const course of state.courses || []) {
    for (const mod of course.modules || []) for (const lesson of mod.lessons || []) {
      if (!lesson.done || lessonsWithCards.has(lesson.id)) continue;
      const legacy = !lesson.doneAt && !lesson.lastRevised;
      const key = lessonRevisionKey(lesson, course, legacy ? legacyIdx : 0);
      if (legacy) legacyIdx++;
      if (key) lessons.push({ course, mod, lesson, key });
    }
  }
  return { cards, lessons };
}
/* What's due on or before `key` (today by default): cards grouped per course,
   plus lessons due a revision. */
function revisionDue(state, key = todayKey()) {
  const { cards, lessons } = revisionPlan(state);
  const byCourse = new Map();
  for (const c of cards) if (isCardDue(c, key)) byCourse.set(c.courseId, (byCourse.get(c.courseId) || 0) + 1);
  const courses = [...byCourse].map(([id, n]) => ({ course:(state.courses || []).find(c => c.id === id), n }))
    .filter(x => x.course).sort((a, b) => b.n - a.n);
  return { courses, lessons:lessons.filter(l => l.key <= key).sort((a, b) => a.key.localeCompare(b.key)) };
}
function markLessonRevised(update, courseId, lessonId) {
  update('courses', prev => (prev || []).map(c => c.id !== courseId ? c : {
    ...c, updated:Date.now(),
    modules:(c.modules || []).map(m => ({ ...m, lessons:(m.lessons || []).map(l => l.id !== lessonId ? l : {
      ...l, revisions:(Number(l.revisions) || 0) + 1, lastRevised:Date.now(), doneAt:l.doneAt || Date.now(),
    }) })),
  }));
}
/* Today / Calendar → Student Hub hand-off: open a course and start revising.
   Device-local on purpose (state.ui syncs). */
let pendingStudy = null;
/* A study reminder's tap: /?view=student&course=<id> opens that course. */
try {
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'student' && q.get('course')) pendingStudy = { courseId: q.get('course'), lessonId: null, study: false };
} catch {}
const goRevise = (update, state, courseId, lessonId = null, study = true) => {
  pendingStudy = { courseId, lessonId, study };
  update('ui', { ...state.ui, view:'student' });
};

/* Rows for a chalkboard ("Up next"): revision first-class next to tasks. */
function RevisionBoardRows({ state, update, onStudyCourse, onOpenCourse, max = 5 }) {
  const due = revisionDue(state);
  const today = todayKey();
  const planned = plannedLessons(state, today);
  const lessonRows = planned.slice(0, 4).map(x => (
    <div key={`pl-${x.lesson.id}`} className="cafe-board-row" onClick={() => onOpenCourse(x.course.id, x.lesson.id)} title={`${x.course.title} · ${x.mod.title}`}>
      <button type="button" className="cafe-chalk-tick" aria-label={`Mark lesson "${x.lesson.title}" done`}
        onClick={e => { e.stopPropagation(); patchLesson(update, x.course.id, x.lesson.id, { done:true, doneAt:Date.now(), revisions:0, lastRevised:null }); }}/>
      <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
        {x.lesson.title}<span style={{ opacity:.6 }}> · {x.course.title}</span>
      </span>
      <span className="cafe-board-leader"/>
      <span style={{ flexShrink:0, fontSize:12, fontFamily:x.lesson.planTime ? '"JetBrains Mono",monospace' : undefined, color:x.lesson.planDate < today ? '#f4a28c' : '#f3cf7a' }}>
        {x.lesson.planDate < today ? 'Missed' : (x.lesson.planTime || 'Today')}
      </span>
    </div>
  ));
  const lessonsBlock = planned.length > 0 && (
    <>
      <div className="cafe-board-sub">Lessons</div>
      {lessonRows}
      {planned.length > 4 && <div style={{ fontSize:11.5, opacity:.65, padding:'2px 0' }}>+{planned.length - 4} more lessons</div>}
    </>
  );
  const rows = [
    ...due.courses.map(x => ({ kind:'cards', key:`rc-${x.course.id}`, ...x })),
    ...due.lessons.map(x => ({ kind:'lesson', key:`rl-${x.lesson.id}`, ...x })),
  ];
  if (!rows.length) return lessonsBlock || null;
  const shown = rows.slice(0, max);
  return (
    <>
      {lessonsBlock}
      <div className="cafe-board-sub">Revision</div>
      {shown.map(row => row.kind === 'cards' ? (
        <div key={row.key} className="cafe-board-row" onClick={() => onStudyCourse(row.course.id)} title="Start a flashcard session">
          <span style={{ flexShrink:0 }}>{row.course.emoji || '📚'}</span>
          <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>Revise {row.course.title}</span>
          <span className="cafe-board-leader"/>
          <span style={{ flexShrink:0, fontSize:12, color:'#f3cf7a' }}>{row.n} card{row.n !== 1 ? 's' : ''}</span>
        </div>
      ) : (
        <div key={row.key} className="cafe-board-row" onClick={() => onOpenCourse(row.course.id)} title={`${row.course.title} · ${row.mod.title}`}>
          <button type="button" className="cafe-chalk-tick" aria-label={`Mark "${row.lesson.title}" revised`}
            onClick={e => { e.stopPropagation(); markLessonRevised(update, row.course.id, row.lesson.id); }}/>
          <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            {row.lesson.title}<span style={{ opacity:.6 }}> · {row.course.title}</span>
          </span>
          <span className="cafe-board-leader"/>
          <span style={{ flexShrink:0, fontSize:12, color:row.key < todayKey() ? '#f4a28c' : 'rgba(243,239,230,.8)' }}>
            {row.key < todayKey() ? 'Overdue' : 'Revise'}
          </span>
        </div>
      ))}
      {rows.length > max && <div style={{ fontSize:11.5, opacity:.65, padding:'2px 0' }}>+{rows.length - max} more to revise</div>}
    </>
  );
}

/* ── Card editor / list for one lesson, or a whole course (lesson === null) ── */
/* ── Card content: text, ```code``` blocks, and images ──
   Card text may contain fenced code (```python … ```), shown with syntax
   highlighting; blanks ({{…}}) work inside code too. Images (pasted
   screenshots) are stored like note images — R2 with sync, inline without —
   on card.frontImages / card.backImages. */
const FENCE_RE = /```([\w#+.-]*)[^\S\n]*\n([\s\S]*?)\n?```/g;
function codeSegments(text) {
  const out = []; let last = 0, m; const src = String(text || '');
  FENCE_RE.lastIndex = 0;
  while ((m = FENCE_RE.exec(src))) {
    if (m.index > last) out.push({ kind:'text', v:src.slice(last, m.index).replace(/^\n|\n$/g, '') });
    out.push({ kind:'code', lang:m[1] || 'plaintext', v:m[2] });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ kind:'text', v:src.slice(last).replace(/^\n/, '') });
  return out.filter(x => x.kind === 'code' || x.v !== '');
}
const highlightCode = (code, lang) => {
  const l = safeLang(lang);
  if (window.Prism && Prism.languages[l]) return Prism.highlight(code, Prism.languages[l], l);
  return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};
/* Prism escapes the code it tokenises, so its output is safe to inject. */
function CardRich({ text, size = 17 }) {
  return (
    <>
      {codeSegments(text).map((seg, i) => seg.kind === 'code'
        ? <pre key={i} className="fc-code"><code dangerouslySetInnerHTML={{ __html:highlightCode(seg.v, seg.lang) }}/></pre>
        : <div key={i} style={{ fontSize:size, lineHeight:1.5, whiteSpace:'pre-wrap', wordBreak:'break-word' }}>{seg.v}</div>)}
    </>
  );
}
function CardImgs({ images, onRemove }) {
  if (!images || !images.length) return null;
  return (
    <div className={`fc-imgs${onRemove ? ' edit' : ''}`}>
      {images.map(img => (
        <div key={img.id} className="fc-img">
          <NoteImg img={img} style={{ display:'block', maxWidth:'100%', maxHeight:onRemove ? 90 : 340, objectFit:'contain', borderRadius:8 }}/>
          {onRemove && <button type="button" aria-label="Remove image" onClick={() => onRemove(img)}>×</button>}
        </div>
      ))}
    </div>
  );
}
const cardImageKeys = c => [...(c.frontImages || []), ...(c.backImages || [])].map(i => i.key).filter(Boolean);
/* Blanks inside text and code. Returns elements; blank numbering matches clozeParts(card.text). */
function ClozeBody({ text, blanks, setBlanks, revealed, firstInput, onEnter }) {
  let n = 0;
  const renderParts = (src, inCode) => clozeParts(src).map((p, k) => {
    if (p.kind === 'text') return <span key={k}>{p.v}</span>;
    const i = n++;
    const res = revealed ? gradeAnswer(blanks[i], p.v) : null;
    return (
      <span key={k} style={{ display:'inline-flex', flexDirection:'column', verticalAlign:'middle', margin:inCode ? '0 1px' : '0 3px' }}>
        <input ref={i === 0 ? firstInput : undefined} aria-label={`Blank ${i + 1}`} disabled={revealed}
          value={blanks[i] || ''} placeholder={p.hint || '?'} autoComplete="off" autoCapitalize="off" spellCheck={false}
          size={Math.max(inCode ? 3 : 4, Math.min(24, p.v.length + 1))}
          onChange={e => setBlanks(b => ({ ...b, [i]:e.target.value }))}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }}
          className={`fc-blank${inCode ? ' code' : ''}${res ? ' ' + res : ''}`}/>
        {revealed && res !== 'right' && <span style={{ fontSize:12, color:'var(--success)', fontWeight:600, lineHeight:1.3 }}>{p.v}</span>}
      </span>
    );
  });
  return (
    <>
      {codeSegments(text).map((seg, i) => seg.kind === 'code'
        ? <pre key={i} className="fc-code cloze">{renderParts(seg.v, true)}</pre>
        : <div key={i} style={{ fontSize:17, lineHeight:2.1, whiteSpace:'pre-wrap', wordBreak:'break-word' }}>{renderParts(seg.v, false)}</div>)}
    </>
  );
}

function FlashcardsModal({ course, lessonId, cards, update, onStudy, onClose }) {
  const lessons = (course.modules || []).flatMap(m => (m.lessons || []).map(l => ({ ...l, modTitle:m.title })));
  const lesson  = lessonId ? lessons.find(l => l.id === lessonId) : null;
  const blank   = { type:'basic', front:'', back:'', text:'', lessonId:lessonId || '', frontImages:[], backImages:[] };
  const [draft, setDraft]   = useState(blank);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg]       = useState('');
  const [codeLang, setCodeLang] = useState('python');
  const clozeRef = useRef(null);
  const frontRef = useRef(null);
  const backRef  = useRef(null);
  const noteRef  = useRef(null);
  const fileFront = useRef(null);
  const fileBack  = useRef(null);
  /* Images uploaded while drafting: deleted again if the draft is abandoned. */
  const pending = useRef(new Set());
  /* Caret to restore after a programmatic edit, applied before the browser
     paints — so typing straight after pressing Code lands inside the block. */
  const caretAfter = useRef(null);
  useLayoutEffect(() => {
    const c = caretAfter.current; if (!c) return;
    caretAfter.current = null;
    try { c.el.focus(); c.el.setSelectionRange(c.pos, c.pos); } catch {}
  });
  const dropPending = () => { pending.current.forEach(k => Files.remove(k)); pending.current = new Set(); };
  const closeAll = () => { dropPending(); onClose(); };
  const [listQuery, setListQuery] = useState('');
  const [listFilter, setListFilter] = useState('all');   /* all | due | new | basic | cloze */
  const [listLimit, setListLimit] = useState(12);
  /* newest first, so a card you've just added is at the top even in a long deck */
  const list = cards.filter(c => c.courseId === course.id && (!lessonId || c.lessonId === lessonId))
    .sort((a, b) => (b.created || 0) - (a.created || 0));
  const dueN = list.filter(c => isCardDue(c)).length;

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') closeAll(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addImages = async (files, side) => {
    const imgs = [...files].filter(f => f && f.type && f.type.startsWith('image/') && f.type !== 'image/svg+xml');
    if (!imgs.length) return;
    setMsg('Adding image…');
    for (const f of imgs) {
      try {
        const rec = await storeNoteImage(f);
        if (rec.key) pending.current.add(rec.key);
        setDraft(d => ({ ...d, [side]:[...(d[side] || []), rec] }));
        setMsg('');
      } catch (err) { setMsg(err?.message || 'Could not add image'); }
    }
  };
  const pasteInto = side => e => {
    const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    addImages(files, side);
  };
  const removeImg = (side, img) => {
    if (img.key && pending.current.has(img.key)) { pending.current.delete(img.key); Files.remove(img.key); }
    setDraft(d => ({ ...d, [side]:(d[side] || []).filter(x => x.id !== img.id) }));
  };
  /* Wrap the selection (or an empty line) in a ``` fence. */
  const insertCode = (ref, field) => {
    const el = ref.current; if (!el) return;
    const { selectionStart:a, selectionEnd:b, value } = el;
    const sel = value.slice(a, b);
    const before = value.slice(0, a), after = value.slice(b);
    const open = (before && !before.endsWith('\n') ? '\n' : '') + '```' + codeLang + '\n';
    const close = '\n```' + (after.startsWith('\n') ? '' : '\n');
    const next = before + open + sel + close + after;
    caretAfter.current = { el, pos:(before + open + sel).length };
    setDraft(d => ({ ...d, [field]:next }));
  };
  const hasFront = draft.front.trim() || (draft.frontImages || []).length;
  const hasBack  = draft.back.trim()  || (draft.backImages  || []).length;
  const valid = draft.type === 'cloze' ? clozeCount(draft.text) > 0 : hasFront && hasBack;
  const save = () => {
    if (!valid) { setMsg(draft.type === 'cloze' ? 'Make at least one blank — select a word and press "Make blank".' : 'Fill in both sides.'); return; }
    const now = Date.now();
    const fields = draft.type === 'cloze'
      ? { type:'cloze', text:draft.text.trim(), front:'', back:draft.back.trim() }
      : { type:'basic', front:draft.front.trim(), back:draft.back.trim(), text:'' };
    fields.frontImages = draft.frontImages || [];
    fields.backImages  = draft.backImages  || [];
    pending.current = new Set();   /* saved — keep them */
    if (editId) {
      const old = cards.find(c => c.id === editId);
      const keep = new Set(cardImageKeys(fields));
      if (old) cardImageKeys(old).filter(k => !keep.has(k)).forEach(k => Files.remove(k));
      update('flashcards', prev => (prev || []).map(c => c.id === editId ? { ...c, ...fields, lessonId:draft.lessonId || '', updated:now } : c));
      setEditId(null); setDraft({ ...blank, type:draft.type, lessonId:draft.lessonId }); setMsg('Saved.');
    } else {
      const card = { id:uid() + uid(), courseId:course.id, lessonId:draft.lessonId || '', ...fields, created:now, updated:now, srs:null };
      update('flashcards', prev => [...(prev || []), card]);
      setDraft({ ...blank, type:draft.type, lessonId:draft.lessonId }); setMsg('Card added — its first review is tomorrow.');
    }
    setTimeout(() => (draft.type === 'cloze' ? clozeRef : frontRef).current?.focus(), 0);
  };
  const del = id => {
    if (!confirm('Delete this card?')) return;
    const c = cards.find(x => x.id === id);
    if (c) cardImageKeys(c).forEach(k => Files.remove(k));
    update('flashcards', prev => (prev || []).filter(c => c.id !== id));
    update('flashcardsDeleted', prev => [...(prev || []), { id, deletedAt:Date.now() }]);
    if (editId === id) { setEditId(null); setDraft(blank); }
  };
  const edit = c => { dropPending(); setEditId(c.id); setMsg(''); setDraft({ type:c.type || 'basic', front:c.front || '', back:c.back || '', text:c.text || '', lessonId:c.lessonId || '', frontImages:c.frontImages || [], backImages:c.backImages || [] }); };
  const makeBlank = () => {
    const el = clozeRef.current; if (!el) return;
    const { selectionStart:a, selectionEnd:b, value } = el;
    if (a === b) { setMsg('Select the word(s) to hide first.'); el.focus(); return; }
    const next = value.slice(0, a) + '{{' + value.slice(a, b) + '}}' + value.slice(b);
    setDraft(d => ({ ...d, text:next })); setMsg('');
    setTimeout(() => { el.focus(); el.setSelectionRange(b + 4, b + 4); }, 0);
  };
  const keySave = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } };
  const inp = { background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:8, color:'var(--text-primary)', fontSize:14, padding:'9px 11px', outline:'none', fontFamily:'Manrope,sans-serif', width:'100%', boxSizing:'border-box', resize:'vertical', lineHeight:1.5 };
  const seg = on => ({ flex:1, padding:'7px 10px', borderRadius:99, border:'none', cursor:'pointer', fontSize:12.5, fontWeight:600, fontFamily:'Manrope,sans-serif', background:on ? 'var(--accent)' : 'transparent', color:on ? '#fff' : 'var(--text-secondary)' });

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) closeAll(); }}>
      <div className="modal fadeUp" role="dialog" aria-label="Flashcards" style={{ width:600 }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10, position:'sticky', top:0, background:'var(--modal-bg)', zIndex:1 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{lesson ? lesson.title : course.title}</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>{list.length} card{list.length !== 1 ? 's' : ''} · {dueN} due{lesson ? ` · ${course.title}` : ''}</div>
          </div>
          {list.length > 0 && (
            <button type="button" className="btn-primary" style={{ fontSize:12, padding:'7px 14px' }} onClick={() => onStudy(dueN ? 'due' : 'all')}>
              {dueN ? `Study ${dueN}` : 'Review all'}
            </button>
          )}
          <button type="button" onClick={closeAll} aria-label="Close" style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:22, lineHeight:1 }}>×</button>
        </div>

        <div style={{ padding:'16px 20px', display:'flex', flexDirection:'column', gap:10 }}>
          <input ref={fileFront} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden aria-label="Add image to front"
            onChange={e => { const f = [...e.target.files]; e.target.value = ''; addImages(f, 'frontImages'); }}/>
          <input ref={fileBack} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden aria-label="Add image to back"
            onChange={e => { const f = [...e.target.files]; e.target.value = ''; addImages(f, 'backImages'); }}/>
          <div style={{ display:'flex', background:'var(--fill)', borderRadius:99, padding:3 }}>
            <button type="button" style={seg(draft.type === 'basic')} onClick={() => setDraft(d => ({ ...d, type:'basic' }))}>Question & answer</button>
            <button type="button" style={seg(draft.type === 'cloze')} onClick={() => setDraft(d => ({ ...d, type:'cloze' }))}>Fill in the blanks</button>
          </div>
          {!lessonId && lessons.length > 0 && (
            <select aria-label="Lesson" value={draft.lessonId} onChange={e => setDraft(d => ({ ...d, lessonId:e.target.value }))} style={inp}>
              <option value="">Whole course (no lesson)</option>
              {lessons.map(l => <option key={l.id} value={l.id}>{l.modTitle} — {l.title}</option>)}
            </select>
          )}
          {draft.type === 'basic' ? (
            <>
              <textarea ref={frontRef} aria-label="Question" rows={2} value={draft.front} onKeyDown={keySave} onPaste={pasteInto('frontImages')}
                onChange={e => setDraft(d => ({ ...d, front:e.target.value }))} placeholder="Question — what should you recall?" style={inp}/>
              <div className="fc-tools">
                <button type="button" className="fc-mini" onMouseDown={e => e.preventDefault()} onClick={() => insertCode(frontRef, 'front')} aria-label="Add code to question">{'</>'} Code</button>
                <select aria-label="Code language" value={codeLang} onChange={e => setCodeLang(e.target.value)} className="fc-lang">
                  {LANGS.filter(l => l !== 'mermaid').map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <button type="button" className="fc-mini" onClick={() => fileFront.current?.click()} aria-label="Add image to question">+ Image</button>
                <span className="fc-hint">or paste a screenshot</span>
              </div>
              <CardImgs images={draft.frontImages} onRemove={img => removeImg('frontImages', img)}/>
              <textarea ref={backRef} aria-label="Answer" rows={2} value={draft.back} onKeyDown={keySave} onPaste={pasteInto('backImages')}
                onChange={e => setDraft(d => ({ ...d, back:e.target.value }))} placeholder="Answer" style={inp}/>
              <div className="fc-tools">
                <button type="button" className="fc-mini" onMouseDown={e => e.preventDefault()} onClick={() => insertCode(backRef, 'back')} aria-label="Add code to answer">{'</>'} Code</button>
                <select aria-label="Code language" value={codeLang} onChange={e => setCodeLang(e.target.value)} className="fc-lang">
                  {LANGS.filter(l => l !== 'mermaid').map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <button type="button" className="fc-mini" onClick={() => fileBack.current?.click()} aria-label="Add image to answer">+ Image</button>
                <span className="fc-hint">or paste a screenshot</span>
              </div>
              <CardImgs images={draft.backImages} onRemove={img => removeImg('backImages', img)}/>
            </>
          ) : (
            <>
              <textarea ref={clozeRef} aria-label="Sentence with blanks" rows={3} value={draft.text} onKeyDown={keySave} onPaste={pasteInto('frontImages')}
                onChange={e => setDraft(d => ({ ...d, text:e.target.value }))}
                placeholder="Type a sentence, select the key word and press Make blank — e.g. The mitochondria is the {{powerhouse}} of the cell." style={inp}/>
              <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
                <button type="button" className="cafe-icon-btn" onMouseDown={e => e.preventDefault()} onClick={makeBlank}>Make blank</button>
                <span style={{ fontSize:11.5, color:'var(--text-secondary)' }}>
                  {clozeCount(draft.text) ? `${clozeCount(draft.text)} blank${clozeCount(draft.text) !== 1 ? 's' : ''}` : 'or type {{word}} yourself — works inside code too'}
                </span>
              </div>
              <div className="fc-tools">
                <button type="button" className="fc-mini" onMouseDown={e => e.preventDefault()} onClick={() => insertCode(clozeRef, 'text')} aria-label="Add code to sentence">{'</>'} Code</button>
                <select aria-label="Code language" value={codeLang} onChange={e => setCodeLang(e.target.value)} className="fc-lang">
                  {LANGS.filter(l => l !== 'mermaid').map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <button type="button" className="fc-mini" onClick={() => fileFront.current?.click()} aria-label="Add image to sentence">+ Image</button>
                <span className="fc-hint">or paste a screenshot</span>
              </div>
              <CardImgs images={draft.frontImages} onRemove={img => removeImg('frontImages', img)}/>
              {clozeCount(draft.text) > 0 && (
                <div style={{ fontSize:13.5, lineHeight:1.7, padding:'8px 12px', background:'var(--fill)', borderRadius:8, color:'var(--text-primary)' }}>
                  {codeSegments(draft.text).map((seg, j) => {
                    const ps = clozeParts(seg.v).map((p, i) => p.kind === 'text' ? <span key={i}>{p.v}</span>
                      : <span key={i} className="fc-blank-preview">{p.hint || '_____'}</span>);
                    return seg.kind === 'code' ? <pre key={j} className="fc-code cloze" style={{ fontSize:12.5 }}>{ps}</pre> : <div key={j} style={{ whiteSpace:'pre-wrap' }}>{ps}</div>;
                  })}
                </div>
              )}
              <textarea ref={noteRef} aria-label="Extra note" rows={1} value={draft.back} onChange={e => setDraft(d => ({ ...d, back:e.target.value }))} onPaste={pasteInto('backImages')}
                placeholder="Extra note shown after checking (optional)" style={inp}/>
              <div className="fc-tools">
                <button type="button" className="fc-mini" onMouseDown={e => e.preventDefault()} onClick={() => insertCode(noteRef, 'back')} aria-label="Add code to note">{'</>'} Code</button>
                <select aria-label="Code language" value={codeLang} onChange={e => setCodeLang(e.target.value)} className="fc-lang">
                  {LANGS.filter(l => l !== 'mermaid').map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <button type="button" className="fc-mini" onClick={() => fileBack.current?.click()} aria-label="Add image to note">+ Image</button>
                <span className="fc-hint">or paste a screenshot</span>
              </div>
              <CardImgs images={draft.backImages} onRemove={img => removeImg('backImages', img)}/>
            </>
          )}
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <span style={{ flex:1, fontSize:11.5, color:'var(--text-secondary)' }} aria-live="polite">{msg}</span>
            {editId && <button type="button" className="cafe-icon-btn" onClick={() => { dropPending(); setEditId(null); setDraft(blank); setMsg(''); }}>Cancel</button>}
            <button type="button" className="btn-primary" onClick={save} disabled={!valid} style={{ opacity:valid ? 1 : .5 }}>{editId ? 'Save card' : 'Add card'}</button>
          </div>
        </div>

        <div style={{ padding:'0 20px 18px' }}>
          {list.length === 0 ? (
            <div style={{ fontSize:12.5, color:'var(--text-muted)', padding:'8px 0' }}>No cards yet. Write questions that make you recall, not just recognise.</div>
          ) : (() => {
            /* long decks: search, filter, and show a page at a time */
            const q = listQuery.trim().toLowerCase();
            const counts = { all:list.length, due:list.filter(c => isCardDue(c)).length, new:list.filter(c => !c.srs).length,
              basic:list.filter(c => c.type !== 'cloze').length, cloze:list.filter(c => c.type === 'cloze').length };
            const shown = list.filter(c =>
              (listFilter === 'all' || (listFilter === 'due' && isCardDue(c)) || (listFilter === 'new' && !c.srs)
                || (listFilter === 'basic' && c.type !== 'cloze') || (listFilter === 'cloze' && c.type === 'cloze'))
              && (!q || [cardPreview(c), c.back, lessons.find(x => x.id === c.lessonId)?.title].filter(Boolean).join(' ').toLowerCase().includes(q)));
            const page = shown.slice(0, listLimit);
            return (
              <>
                <div className="fc-list-head">
                  <span>Cards · {list.length}</span>
                  {list.length > 6 && (
                    <input type="search" value={listQuery} onChange={e => { setListQuery(e.target.value); setListLimit(12); }}
                      placeholder="Search cards…" aria-label="Search cards" className="fc-list-search"/>
                  )}
                </div>
                {list.length > 6 && (
                  <div className="fc-list-filters" role="group" aria-label="Filter cards">
                    {[['all','All'],['due','Due'],['new','New'],['basic','Q&A'],['cloze','Blanks']].filter(([id]) => id === 'all' || counts[id] > 0).map(([id, label]) => (
                      <button key={id} type="button" className={`fc-filter${listFilter === id ? ' on' : ''}`} aria-pressed={listFilter === id}
                        onClick={() => { setListFilter(id); setListLimit(12); }}>{label} <span>{counts[id]}</span></button>
                    ))}
                  </div>
                )}
                {shown.length === 0 && <div style={{ fontSize:12.5, color:'var(--text-muted)', padding:'8px 0' }}>No cards match.</div>}
                {page.map(c => {
            const l = !lessonId && c.lessonId ? lessons.find(x => x.id === c.lessonId) : null;
            const due = isCardDue(c);
            return (
              <div key={c.id} className="fc-row" style={{ outline:editId === c.id ? '1.5px solid var(--accent)' : 'none' }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, color:'var(--text-primary)', wordBreak:'break-word' }}>{cardPreview(c)}</div>
                  <div style={{ fontSize:11, color:'var(--text-secondary)', marginTop:2 }}>
                    {c.type === 'cloze' ? 'Blanks' : 'Q&A'}
                    {l ? ` · ${l.title}` : ''}
                    {' · '}{!c.srs ? (due ? 'New · ready' : 'New · first review tomorrow') : due ? 'Due' : `Next ${new Date(cardDueMs(c)).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}`}
                  </div>
                </div>
                <button type="button" className="fc-mini" onClick={() => edit(c)}>Edit</button>
                <button type="button" className="fc-mini" style={{ color:'var(--danger)' }} onClick={() => del(c.id)} aria-label="Delete card">Delete</button>
              </div>
            );
                })}
                {shown.length > page.length && (
                  <button type="button" className="fc-more" onClick={() => setListLimit(n => n + 24)}>
                    Show {Math.min(24, shown.length - page.length)} more <span>({shown.length - page.length} hidden)</span>
                  </button>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

/* ── A study session: active recall, then rate; FSRS schedules the next review ── */
function FlashcardSession({ title, cardIds, cards, update, onClose }) {
  const [queue, setQueue]   = useState(cardIds);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped]   = useState('');
  const [blanks, setBlanks] = useState({});
  const [tally, setTally]   = useState({ again:0, hard:0, good:0, easy:0 });
  const [reviewed, setReviewed] = useState(0);
  const firstInput = useRef(null);
  const card = cards.find(c => c.id === queue[0]) || null;
  const engine = fsrsEngine();

  const preview = useMemo(() => {
    if (!card || !engine) return null;
    try { return engine.repeat(srsToFsrs(card.srs), new Date()); } catch { return null; }
  }, [card?.id, card?.updated, revealed]);

  const parts = card?.type === 'cloze' ? clozeParts(card.text) : null;
  const results = revealed && card ? (card.type === 'cloze'
    ? parts.filter(p => p.kind === 'blank').map(p => gradeAnswer(blanks[p.i], p.v))
    : (typed.trim() ? [gradeAnswer(typed, card.back)] : [])) : [];
  const suggested = !results.length ? null
    : results.every(r => r === 'right') ? 3
    : results.some(r => r === 'wrong') ? 1 : 2;

  useEffect(() => { setTimeout(() => firstInput.current?.focus(), 30); }, [card?.id]);

  const rate = r => {
    if (!card || !preview) return;
    const next = preview[r].card;
    const srs = fsrsToSrs(next);
    update('flashcards', prev => (prev || []).map(c => c.id === card.id ? { ...c, srs, updated:Date.now() } : c));
    setTally(t => ({ ...t, [RATINGS[r - 1].key]:t[RATINGS[r - 1].key] + 1 }));
    setReviewed(n => n + 1);
    /* Short learning steps (a minute, ten minutes) come back this sitting. */
    const again = srs.due <= Date.now() + 20 * 60000;
    setQueue(q => again ? [...q.slice(1), q[0]] : q.slice(1));
    setRevealed(false); setTyped(''); setBlanks({});
  };

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') { onClose(); return; }
      const inField = e.target && !e.target.disabled && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
      if (revealed && !inField && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); rate(Number(e.key)); }
      else if (revealed && e.key === 'Enter' && suggested && !inField) { e.preventDefault(); rate(suggested); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const reveal = () => { try { document.activeElement?.blur(); } catch {} setRevealed(true); };
  const done = !card;
  const total = reviewed + queue.length;

  return (
    <div className="modal-bg fc-session-bg">
      <div className="modal fadeUp fc-session" role="dialog" aria-label="Flashcard session">
        <div style={{ display:'flex', alignItems:'center', gap:10, padding:'14px 18px', borderBottom:'1px solid var(--border)' }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:15.5, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{title}</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>{done ? 'Session complete' : `${queue.length} left · ${reviewed} reviewed`}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="End session" className="cafe-icon-btn">{done ? 'Close' : 'End'}</button>
        </div>
        {!done && <div style={{ height:3, background:'var(--fill)' }}><div style={{ height:'100%', width:`${total ? reviewed / total * 100 : 0}%`, background:'var(--accent)', transition:'width .3s' }}/></div>}

        {!engine ? (
          <div style={{ padding:24, fontSize:13 }}>The scheduler didn't load — reload the app and try again.</div>
        ) : done ? (
          <div style={{ padding:'28px 22px', textAlign:'center' }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:22, fontWeight:600, marginBottom:6 }}>Nicely done ☕</div>
            <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:16 }}>
              {reviewed} review{reviewed !== 1 ? 's' : ''}. Each card is scheduled for when you're about to forget it.
            </div>
            <div style={{ display:'flex', justifyContent:'center', gap:14, flexWrap:'wrap', marginBottom:20 }}>
              {RATINGS.map(x => <span key={x.key} style={{ fontSize:12.5, color:x.color, fontWeight:600 }}>{x.label} {tally[x.key]}</span>)}
            </div>
            <button type="button" className="btn-primary" onClick={onClose}>Done</button>
          </div>
        ) : (
          <div style={{ padding:'20px 20px 18px', display:'flex', flexDirection:'column', gap:14 }}>
            <div className="fc-face">
              {card.type === 'cloze' ? (
                <>
                  <ClozeBody text={card.text} blanks={blanks} setBlanks={setBlanks} revealed={revealed} firstInput={firstInput} onEnter={() => reveal()}/>
                  <CardImgs images={card.frontImages}/>
                </>
              ) : (
                <>
                  <CardRich text={card.front} size={18}/>
                  <CardImgs images={card.frontImages}/>
                  {!revealed ? (
                    <input ref={firstInput} aria-label="Your answer" value={typed} onChange={e => setTyped(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); reveal(); } }}
                      placeholder="Type your answer (or just think it), then reveal" autoComplete="off" className="fc-typed"/>
                  ) : (
                    <div style={{ borderTop:'1px dashed var(--border)', paddingTop:12, marginTop:4 }}>
                      {typed.trim() && (
                        <div style={{ fontSize:13, marginBottom:8, color:results[0] === 'right' ? 'var(--success)' : results[0] === 'close' ? 'var(--warning)' : 'var(--danger)' }}>
                          You said: {typed} {results[0] === 'right' ? '✓' : results[0] === 'close' ? '(nearly)' : '✗'}
                        </div>
                      )}
                      <CardRich text={card.back}/>
                      <CardImgs images={card.backImages}/>
                    </div>
                  )}
                </>
              )}
              {revealed && card.type === 'cloze' && (card.back || (card.backImages || []).length > 0) && (
                <div style={{ marginTop:10, color:'var(--text-secondary)' }}>
                  <CardRich text={card.back} size={13}/>
                  <CardImgs images={card.backImages}/>
                </div>
              )}
            </div>

            {!revealed ? (
              <button type="button" className="btn-primary" onClick={reveal} style={{ alignSelf:'stretch', padding:'11px 18px' }}>
                {card.type === 'cloze' ? 'Check' : 'Show answer'}
              </button>
            ) : (
              <div>
                <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginBottom:6, textAlign:'center' }}>
                  How well did you recall it?{suggested ? ` Suggested: ${RATINGS[suggested - 1].label}.` : ''}
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4,minmax(0,1fr))', gap:6 }}>
                  {RATINGS.map(x => (
                    <button key={x.key} type="button" onClick={() => rate(x.r)} className={`fc-rate${suggested === x.r ? ' suggested' : ''}`}
                      style={{ '--rate':x.color }} aria-label={`${x.label}, next review in ${preview ? fmtInterval(+preview[x.r].card.due - Date.now()) : ''}`}>
                      <span style={{ fontWeight:700 }}>{x.label}</span>
                      <span style={{ fontSize:11, opacity:.8 }}>{preview ? fmtInterval(+preview[x.r].card.due - Date.now()) : ''}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Repeating assignments ──
   A repeating assignment becomes one entry per occurrence (each with its own
   tick, grade and due date), linked by seriesId — so the chalkboard, calendar
   and "due this week" counts all just work. */
const REPEAT_OPTS = [
  { id:'none',        label:'Doesn\'t repeat' },
  { id:'daily',       label:'Every day' },
  { id:'weekly',      label:'Every week' },
  { id:'days',        label:'On specific days' },
  { id:'fortnightly', label:'Every 2 weeks' },
  { id:'monthly',     label:'Every month' },
];
const MAX_REPEATS = 60;
function repeatDates(first, repeat, until, count, endDate, days) {
  if (!first || !repeat || repeat === 'none') return first ? [first] : [];
  if (repeat === 'days') {
    /* Every chosen weekday from the start date on (0 = Sunday … 6 = Saturday). */
    const want = new Set((days && days.length ? days : [parseKey(first).getDay()]).map(Number));
    const byEnd = until === 'end' && endDate;
    const n = byEnd ? 400 : Math.max(1, Math.min(MAX_REPEATS, Number(count) || 1));
    const out = []; const d = parseKey(first);
    for (let guard = 0; guard < 800 && out.length < n; guard++, d.setDate(d.getDate() + 1)) {
      const k = fmtKey(d);
      if (byEnd && k > endDate) break;
      if (want.has(d.getDay())) out.push(k);
    }
    return out.length ? out.slice(0, byEnd ? 200 : n) : [first];
  }
  const step = k => {
    const d = parseKey(first);
    if (repeat === 'monthly') {
      const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + k);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    } else d.setDate(d.getDate() + k * ({ daily:1, weekly:7, fortnightly:14 })[repeat]);
    return fmtKey(d);
  };
  const out = [];
  const byEnd = until === 'end' && endDate;
  const n = byEnd ? MAX_REPEATS : Math.max(1, Math.min(MAX_REPEATS, Number(count) || 1));
  for (let k = 0; k < n; k++) {
    const key = step(k);
    if (byEnd && key > endDate) break;
    out.push(key);
  }
  return out.length ? out : [first];
}
const repeatUnit = r => ({ daily:'Day', weekly:'Week', fortnightly:'Fortnight', monthly:'Month' })[r] || '';
const WEEKDAYS = [{ d:1, s:'Mon' }, { d:2, s:'Tue' }, { d:3, s:'Wed' }, { d:4, s:'Thu' }, { d:5, s:'Fri' }, { d:6, s:'Sat' }, { d:0, s:'Sun' }];
const occurrenceTitle = (title, repeat, k, due) => repeat === 'days'
  ? `${title} · ${parseKey(due).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' })}`
  : `${title} · ${repeatUnit(repeat)} ${k + 1}`;

const PENCIL_ICON = (
  <svg className="rename-pencil" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>
  </svg>
);

/* ── Edit an assignment ──
   Name, due date, weight, grade, done. For a repeating one, the name and
   weight can go to the whole series (each occurrence keeps its "· Week n"). */
function AssignmentModal({ course, assignId, update, onClose }) {
  const a = (course.assignments || []).find(x => x.id === assignId);
  const series = a?.seriesId ? (course.assignments || []).filter(x => x.seriesId === a.seriesId) : [];
  const [form, setForm] = useState(() => a ? {
    title: a.seriesId ? (a.seriesTitle || a.title) : a.title, due:a.due || '', weight:a.weight || '', grade:a.grade || '', done:!!a.done,
    scope: a.seriesId ? 'all' : 'one',
  } : null);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!a || !form) return null;
  const set = patch => setForm(f => ({ ...f, ...patch }));
  const save = () => {
    const name = form.title.trim();
    if (!name) return;
    const now = Date.now();
    update('courses', prev => (prev || []).map(c => c.id !== course.id ? c : { ...c, updated:now, assignments:(c.assignments || []).map(x => {
      if (x.id === a.id) {
        const title = x.seriesId ? occurrenceTitle(name, x.repeat, (x.seriesN || 1) - 1, form.due || x.due) : name;
        return { ...x, title, ...(x.seriesId && form.scope === 'all' ? { seriesTitle:name } : {}),
          due:form.due, weight:form.weight, grade:form.grade, done:form.done };
      }
      if (form.scope === 'all' && a.seriesId && x.seriesId === a.seriesId)
        return { ...x, seriesTitle:name, title:occurrenceTitle(name, x.repeat, (x.seriesN || 1) - 1, x.due), weight:form.weight };
      return x;
    }) }));
    onClose();
  };
  const inp = { background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:8, color:'var(--text-primary)', fontSize:14, padding:'8px 10px', outline:'none', fontFamily:'Manrope,sans-serif', width:'100%', boxSizing:'border-box', minWidth:0 };
  const label = { fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)', marginBottom:5 };
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp" role="dialog" aria-label="Edit assignment" style={{ width:440 }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:17, fontWeight:600 }}>Edit assignment</div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{course.title}{a.seriesId ? ` · ${a.seriesN} of ${a.seriesTotal} in a series` : ''}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:22, lineHeight:1 }}>×</button>
        </div>
        <form onSubmit={e => { e.preventDefault(); save(); }} style={{ padding:'16px 20px', display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <div style={label}>{a.seriesId ? 'Name' : 'Name'}</div>
            <input autoFocus aria-label="Assignment name" value={form.title} onChange={e => set({ title:e.target.value })} style={inp}/>
            {a.seriesId && (
              <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:5 }}>
                Shows as “{occurrenceTitle(form.title.trim() || '…', a.repeat, (a.seriesN || 1) - 1, form.due || a.due)}”
              </div>
            )}
          </div>
          {a.seriesId && (
            <div role="radiogroup" aria-label="Apply to" className="assign-scope">
              <label><input type="radio" name="scope" checked={form.scope === 'all'} onChange={() => set({ scope:'all' })}/> Name & weight for all {series.length} in the series</label>
              <label><input type="radio" name="scope" checked={form.scope === 'one'} onChange={() => set({ scope:'one' })}/> Just this one</label>
            </div>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'minmax(0,1.4fr) minmax(0,1fr)', gap:10 }}>
            <div>
              <div style={label}>Due date</div>
              <DateField value={form.due} onChange={k => set({ due:k })} placeholder="No due date" ariaLabel="Due date"/>
            </div>
            <div>
              <div style={label}>Weight (%)</div>
              <input type="number" aria-label="Weight" value={form.weight} onChange={e => set({ weight:e.target.value })} placeholder="e.g. 20" style={inp}/>
            </div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)', gap:10, alignItems:'end' }}>
            <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13.5, cursor:'pointer', color:'var(--text-primary)', paddingBottom:8 }}>
              <input type="checkbox" checked={form.done} onChange={e => set({ done:e.target.checked })}/> Done
            </label>
            <div>
              <div style={label}>Grade</div>
              <input aria-label="Grade" value={form.grade} onChange={e => set({ grade:e.target.value })} placeholder="e.g. A, 72%" style={inp}/>
            </div>
          </div>
          <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
            <button type="button" className="cafe-icon-btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={!form.title.trim()} style={{ opacity:form.title.trim() ? 1 : .5 }}>Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Lessons: schedule, completion time, notes ──
   lesson: { id, title, done, doneAt(ms), revisions, lastRevised,
             planDate:'YYYY-MM-DD', planTime:'HH:MM' } — all optional. */
function patchLesson(update, courseId, lessonId, patch) {
  update('courses', prev => (prev || []).map(c => c.id !== courseId ? c : {
    ...c, updated:Date.now(),
    modules:(c.modules || []).map(m => ({ ...m, lessons:(m.lessons || []).map(l => {
      if (l.id !== lessonId) return l;
      const next = typeof patch === 'function' ? patch(l) : patch;
      return { ...l, ...next };
    }) })),
  }));
}
/* Move a lesson within its module or to another one. `to` is { before: lessonId }
   or { index } (end of the module when neither is given). */
function moveLesson(update, courseId, lessonId, toModId, to = {}) {
  update('courses', prev => (prev || []).map(c => {
    if (c.id !== courseId) return c;
    let moving = null;
    const mods = (c.modules || []).map(m => {
      const ls = m.lessons || []; const i = ls.findIndex(l => l.id === lessonId);
      if (i < 0) return m;
      moving = ls[i];
      return { ...m, lessons:[...ls.slice(0, i), ...ls.slice(i + 1)] };
    });
    if (!moving || !mods.some(m => m.id === toModId)) return c;
    return { ...c, updated:Date.now(), modules:mods.map(m => {
      if (m.id !== toModId) return m;
      const ls = [...(m.lessons || [])];
      let at = to.before ? ls.findIndex(l => l.id === to.before) : Number.isFinite(to.index) ? to.index : ls.length;
      if (at < 0) at = ls.length;
      ls.splice(Math.max(0, Math.min(ls.length, at)), 0, moving);
      return { ...m, lessons:ls };
    }) };
  }));
}
/* Every tag used on any lesson, for suggestions. */
const allLessonTags = courses => [...new Set((courses || []).flatMap(c => (c.modules || []).flatMap(m => (m.lessons || []).flatMap(l => l.tags || []))))].sort();

const msToDate = ms => ms ? fmtKey(new Date(ms)) : '';
const msToTime = ms => { if (!ms) return ''; const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dateTimeToMs = (date, time) => { if (!date) return null; const d = parseKey(date); const [h, m] = (time || '12:00').split(':').map(Number); d.setHours(h || 0, m || 0, 0, 0); return d.getTime(); };
const fmtLessonWhen = (date, time) => {
  if (!date) return '';
  const t = todayKey();
  const day = date === t ? 'Today' : date === addDaysKey(t, 1) ? 'Tomorrow' : parseKey(date).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' });
  return time ? `${day} ${time}` : day;
};
/* Undone lessons planned for `key` or earlier (earlier = missed). A completed
   course's leftovers were let go, so they're never "missed". */
function plannedLessons(state, key = todayKey()) {
  const out = [];
  for (const course of state.courses || []) if (course.status !== 'completed') for (const mod of course.modules || []) for (const lesson of mod.lessons || [])
    if (!lesson.done && lesson.planDate && lesson.planDate <= key) out.push({ course, mod, lesson });
  return out.sort((a, b) => (a.lesson.planDate + (a.lesson.planTime || '99')).localeCompare(b.lesson.planDate + (b.lesson.planTime || '99')));
}
/* Notes made from a lesson are tagged with its course and module, e.g.
   #Learn-Git-The-Hard-Way #Branching-and-Merging (a tag can't hold spaces). */
const tagFromName = name => {
  const t = String(name || '').trim().replace(/\s*&\s*/g, ' and ').replace(/[^\p{L}\p{N}\s-]+/gu, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return t ? '#' + t : '';
};
const lessonNoteTags = (course, mod) => [...new Set([tagFromName(course?.title), tagFromName(mod?.title)].filter(Boolean))];
const lessonModuleOf = (course, lessonId) => (course?.modules || []).find(m => (m.lessons || []).some(l => l.id === lessonId)) || null;
const lessonNoteOf = (state, courseId, lessonId) => (state.notes || []).find(n => n.courseId === courseId && n.lessonId === lessonId);

function LessonModal({ course, lessonId, state, update, onCards, onNotes, onClose }) {
  const mod    = (course.modules || []).find(m => (m.lessons || []).some(l => l.id === lessonId));
  const lesson = mod?.lessons.find(l => l.id === lessonId);
  const [title, setTitle] = useState(lesson?.title || '');
  const [tagInput, setTagInput] = useState('');
  const cancelTitle = useRef(false);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!lesson) return null;
  const set = patch => patchLesson(update, course.id, lesson.id, patch);
  const cards = (state.flashcards || []).filter(c => c.lessonId === lesson.id);
  const note  = lessonNoteOf(state, course.id, lesson.id);
  const rev   = cards.length ? null : lessonRevisionKey(lesson, course);
  const inp = { background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:8, color:'var(--text-primary)', fontSize:14, padding:'8px 10px', outline:'none', fontFamily:'Manrope,sans-serif', minWidth:0, boxSizing:'border-box' };
  const label = { fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)', marginBottom:6 };
  const saveTitle = () => {
    if (cancelTitle.current) { cancelTitle.current = false; setTitle(lesson.title); return; }
    const t = title.trim(); if (t && t !== lesson.title) set({ title:t }); else setTitle(lesson.title);
  };
  const remove = () => {
    if (!confirm(`Delete the lesson "${lesson.title}"?`)) return;
    update('courses', prev => (prev || []).map(c => c.id !== course.id ? c : { ...c, updated:Date.now(),
      modules:(c.modules || []).map(m => ({ ...m, lessons:(m.lessons || []).filter(l => l.id !== lesson.id) })) }));
    onClose();
  };
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp" role="dialog" aria-label="Lesson" style={{ width:460 }}>
        <div style={{ padding:'16px 20px 12px', borderBottom:'1px solid var(--border)', display:'flex', gap:10, alignItems:'flex-start' }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginBottom:4, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{course.title} › {mod.title}</div>
            <label className="rename-field" title="Click to rename">
              <input aria-label="Lesson title" value={title} onChange={e => setTitle(e.target.value)} onBlur={saveTitle}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.preventDefault(); cancelTitle.current = true; e.currentTarget.blur(); } }}
                style={{ fontFamily:'Fraunces,serif', fontSize:18, fontWeight:600 }}/>
              {PENCIL_ICON}
            </label>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:22, lineHeight:1 }}>×</button>
        </div>
        <div style={{ padding:'16px 20px', display:'flex', flexDirection:'column', gap:18 }}>
          <div>
            <div style={label}>Scheduled for</div>
            <div className="lesson-when">
              <DateField value={lesson.planDate || ''} placeholder="Pick a day" ariaLabel="Scheduled date"
                onChange={k => set({ planDate:k || '', ...(k ? {} : { planTime:'' }) })}/>
              <input type="time" aria-label="Scheduled time" value={lesson.planTime || ''} style={inp} disabled={!lesson.planDate}
                onChange={e => set({ planTime:e.target.value || '' })}/>
              {lesson.planDate && <button type="button" className="fc-mini" onClick={() => set({ planDate:'', planTime:'' })}>Clear</button>}
            </div>
            <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:6 }}>
              {lesson.planDate ? 'Shows on the calendar and on the chalkboard that day.' : 'Pick a day (and time) to study it — it goes on your calendar.'}
            </div>
          </div>
          <div>
            <div style={label}>Completed</div>
            <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13.5, cursor:'pointer', marginBottom:8, color:'var(--text-primary)' }}>
              <input type="checkbox" checked={!!lesson.done}
                onChange={e => set(e.target.checked ? { done:true, doneAt:Date.now(), revisions:0, lastRevised:null } : { done:false, doneAt:null, revisions:0, lastRevised:null })}/>
              {lesson.done ? 'Done' : 'Not done yet'}
            </label>
            {lesson.done && (
              <div className="lesson-when">
                <DateField value={msToDate(lesson.doneAt)} max={todayKey()} allowClear={false} ariaLabel="Completed date" tone="var(--text-primary)"
                  onChange={k => k && set({ doneAt:dateTimeToMs(k, msToTime(lesson.doneAt) || '12:00') })}/>
                <input type="time" aria-label="Completed time" value={msToTime(lesson.doneAt)} style={inp}
                  onChange={e => e.target.value && set({ doneAt:dateTimeToMs(msToDate(lesson.doneAt) || todayKey(), e.target.value) })}/>
              </div>
            )}
            {lesson.done && (
              <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:6 }}>
                {cards.length ? 'Revision follows its flashcards.'
                  : rev && rev <= todayKey() ? null
                  : rev ? `Next revision: ${fmtLessonWhen(rev)} — worked out from when you finished it.`
                  : 'Revision schedule complete.'}
              </div>
            )}
            {lesson.done && !cards.length && rev && rev <= todayKey() && (
              <div className="lesson-rev-due">
                <span>Revision {(Number(lesson.revisions) || 0) + 1} of {LESSON_REVISE_DAYS.length} is due {rev < todayKey() ? `since ${fmtLessonWhen(rev)}` : 'today'}.</span>
                <button type="button" className="btn-primary" style={{ fontSize:12, padding:'5px 12px' }} onClick={() => markLessonRevised(update, course.id, lesson.id)}>Mark revised</button>
              </div>
            )}
          </div>
          <div>
            <div style={label}>Tags</div>
            {(() => {
              const tags = lesson.tags || [];
              const add = raw => {
                const add = String(raw).split(',').map(normTag).filter(Boolean).filter(t => !tags.includes(t));
                if (add.length) set({ tags:[...tags, ...add] });
                setTagInput('');
              };
              const suggestions = allLessonTags(state.courses).filter(t => !tags.includes(t));
              return (
                <div className="lesson-tags-edit">
                  {tags.map(t => (
                    <span key={t} className="lesson-tag" style={{ '--tag':tagColor(t) }}>
                      {t}
                      <button type="button" aria-label={`Remove tag ${t}`} onClick={() => set({ tags:tags.filter(x => x !== t) })}>×</button>
                    </span>
                  ))}
                  <input aria-label="Add a tag" list="lesson-tag-list" value={tagInput} placeholder={tags.length ? 'Add tag…' : 'e.g. exam, hard, revisit'}
                    onChange={e => { const v = e.target.value; if (/,$/.test(v)) add(v); else setTagInput(v); }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') { e.preventDefault(); add(tagInput); }
                      else if (e.key === 'Backspace' && !tagInput && tags.length) set({ tags:tags.slice(0, -1) });
                    }}
                    onBlur={() => tagInput.trim() && add(tagInput)}/>
                  <datalist id="lesson-tag-list">{suggestions.map(t => <option key={t} value={t}/>)}</datalist>
                </div>
              );
            })()}
          </div>
          <div>
            <div style={label}>Position</div>
            {(() => {
              const idx = mod.lessons.findIndex(l => l.id === lesson.id);
              const mods = course.modules || [];
              return (
                <div className="lesson-when">
                  <button type="button" className="cafe-icon-btn" disabled={idx === 0} style={{ opacity:idx === 0 ? .4 : 1 }}
                    onClick={() => moveLesson(update, course.id, lesson.id, mod.id, { index:idx - 1 })} aria-label="Move lesson up">↑ Up</button>
                  <button type="button" className="cafe-icon-btn" disabled={idx === mod.lessons.length - 1} style={{ opacity:idx === mod.lessons.length - 1 ? .4 : 1 }}
                    onClick={() => moveLesson(update, course.id, lesson.id, mod.id, { index:idx + 1 })} aria-label="Move lesson down">↓ Down</button>
                  {mods.length > 1 && (
                    <select aria-label="Move to module" value={mod.id} style={{ ...inp, flex:'1 1 160px' }}
                      onChange={e => moveLesson(update, course.id, lesson.id, e.target.value)}>
                      {mods.map(m => <option key={m.id} value={m.id}>{m.id === mod.id ? `In: ${m.title}` : `Move to: ${m.title}`}</option>)}
                    </select>
                  )}
                </div>
              );
            })()}
            <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:6 }}>Lesson {mod.lessons.findIndex(l => l.id === lesson.id) + 1} of {mod.lessons.length} in {mod.title}{' — or drag lessons in the list on a computer.'}</div>
          </div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button type="button" className="btn-primary" onClick={onNotes}>{note ? 'Open notes' : 'Write notes'}</button>
            <button type="button" className="cafe-icon-btn" onClick={onCards}>{cards.length ? `Flashcards (${cards.length})` : '+ Flashcards'}</button>
            <span style={{ flex:1 }}/>
            <button type="button" className="fc-mini" style={{ color:'var(--danger)', alignSelf:'center' }} onClick={remove}>Delete lesson</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Lesson notes are ordinary notes (they show in Notes and search too), tagged
   with courseId/lessonId, edited here in the full note editor — code blocks,
   images (paste from the Snipping Tool), PDFs, links. */
function LessonNoteModal({ noteId, course, state, update, isMobile, onClose }) {
  const note = (state.notes || []).find(n => n.id === noteId);
  const lesson = (course?.modules || []).flatMap(m => m.lessons || []).find(l => l.id === note?.lessonId);
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!note) return null;
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal fadeUp lesson-note-modal" role="dialog" aria-label="Lesson notes">
        <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 16px', borderBottom:'1px solid var(--border)', flexShrink:0 }}>
          <div style={{ flex:1, minWidth:0, fontSize:12, color:'var(--text-secondary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            Lesson notes · {course?.title}{lesson ? ` › ${lesson.title}` : ''}
          </div>
          <span style={{ fontSize:11, color:'var(--text-muted)' }} className="lesson-note-hint">Paste screenshots with Ctrl+V</span>
          <button type="button" className="cafe-icon-btn" onClick={onClose}>Done</button>
        </div>
        <NoteEditor note={note} state={state} update={update} isMobile={isMobile}/>
      </div>
    </div>
  );
}

/* ── Course materials: PDFs stored in R2, like note attachments ──
   A course can be a website (course.url), a PDF, or both. Only the small
   {id,key,name,size,type} record goes in the course; bytes stay in R2. */
const PDF_ICON = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink:0, color:'var(--danger)' }} aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/>
  </svg>
);
function CourseFiles({ files, onAdd, onRemove, viewer = true }) {
  const [busy, setBusy]     = useState(null);   /* { label, error? } */
  const [openId, setOpenId] = useState(null);
  const inputRef = useRef(null);
  const pick = async e => {
    const list = [...(e.target.files || [])];
    e.target.value = '';
    for (const file of list) {
      if (file.type !== 'application/pdf') { setBusy({ label:`${file.name}: not a PDF`, error:true }); continue; }
      if (file.size > MAX_PDF_BYTES) { setBusy({ label:`${file.name}: too large — max ${fmtBytes(MAX_PDF_BYTES)}`, error:true }); continue; }
      try {
        setBusy({ label:`Uploading ${file.name}…` });
        const meta = await Files.upload(file);
        onAdd({ id:uid(), key:meta.key, name:meta.name || file.name, size:meta.size || file.size, type:meta.type || 'application/pdf', uploadedAt:Date.now() });
        setBusy(null);
      } catch (err) { setBusy({ label:pdfErrorLabel(err), error:true }); }
    }
  };
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
      {(files || []).map(f => (
        <div key={f.id}>
          {viewer && openId === f.id ? (
            <PdfView file={f} onRemove={onRemove ? () => { setOpenId(null); onRemove(f); } : undefined}/>
          ) : (
            <div className="course-file-row">
              {PDF_ICON}
              <span style={{ flex:1, minWidth:0, fontSize:12.5, fontWeight:600, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }} title={f.name}>{f.name}</span>
              {f.size ? <span style={{ fontSize:10.5, color:'var(--text-muted)', flexShrink:0 }}>{fmtBytes(f.size)}</span> : null}
              {viewer && <button type="button" className="fc-mini" onClick={() => setOpenId(f.id)}>Open</button>}
              {onRemove && <button type="button" className="fc-mini" style={{ color:'var(--danger)' }} aria-label={`Remove ${f.name}`} onClick={() => onRemove(f)}>Remove</button>}
            </div>
          )}
          {viewer && openId === f.id && (
            <button type="button" className="fc-mini" style={{ marginTop:4 }} onClick={() => setOpenId(null)}>Close PDF</button>
          )}
        </div>
      ))}
      <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
        <button type="button" className="fc-mini" onClick={() => inputRef.current?.click()} disabled={busy && !busy.error}>+ Add PDF</button>
        <input ref={inputRef} type="file" accept="application/pdf" multiple hidden onChange={pick} aria-label="Add course PDF"/>
        {busy && <span style={{ fontSize:11.5, color:busy.error ? 'var(--danger)' : 'var(--text-secondary)' }} aria-live="polite">{busy.label}</span>}
      </div>
    </div>
  );
}

/* ── Handwriting lab (beta) ──
   A test bench for writing with Apple Pencil beside a YouTube video, before it
   becomes part of notes. Everything is saved on this device only.

   - Pages are a fixed logical size (A4 ratio, 1000 × 1414 units) scaled to the
     column, so ink stays where it was written at any screen size; the ruling is
     an SVG behind the canvas.
   - Strokes are vectors {pts:[[x,y,pressure]], color, size, tool, t}: `t` is the
     video time when the stroke began, so writing can jump back to its moment.
   - Pencil vs finger: with "Pencil only" on, only pointerType 'pen' draws and
     fingers scroll (stylus touches are kept from scrolling), so a resting palm
     doesn't draw. Pressure comes from the Pencil; mice get simulated pressure.
   - Strokes are smoothed with perfect-freehand (vendor/perfect-freehand.min.js). */
const INK_W = 1000, INK_H = 1414, INK_H_PAGE = 1414;
const INK_KEY = 'folio_inklab_v1';
const INK_TEMPLATES = [
  { id:'blank',   label:'Blank' },
  { id:'ruled',   label:'Ruled' },
  { id:'narrow',  label:'Narrow ruled' },
  { id:'grid',    label:'Grid' },
  { id:'dots',    label:'Dots' },
  { id:'cornell', label:'Cornell' },
];
const INK_COLORS = ['#1f2430', '#2456c9', '#c2372d', '#1f8a52'];
const INK_HL     = ['#ffd84d', '#7ee0a1', '#8ec5ff', '#ff9ccf'];
const INK_SIZES  = [3, 5, 8];
/* Cornell layout (logical units): header band, cue column, summary box. */
const CORNELL = { head:120, cue:300, summary:1170 };

function InkTemplate({ id, h = INK_H }) {
  const INK_H = h;   /* a page, or a handwriting block's own height */
  const line = '#bccbe0', faint = '#d6e0ee', margin = '#e8a3a3';
  const rows = (from, to, gap, x1 = 0, x2 = INK_W) => {
    const out = [];
    for (let y = from; y <= to; y += gap) out.push(<line key={y} x1={x1} y1={y} x2={x2} y2={y} stroke={line} strokeWidth="1.4"/>);
    return out;
  };
  let body = null;
  if (id === 'ruled' || id === 'narrow') {
    const gap = id === 'narrow' ? 44 : 58;
    body = <>{rows(h < INK_H_PAGE ? gap : 140, INK_H - 20, gap)}<line x1="110" y1="0" x2="110" y2={INK_H} stroke={margin} strokeWidth="1.6"/></>;
  } else if (id === 'grid') {
    const g = [];
    for (let x = 40; x < INK_W; x += 40) g.push(<line key={'x' + x} x1={x} y1="0" x2={x} y2={INK_H} stroke={faint} strokeWidth="1"/>);
    for (let y = 40; y < INK_H; y += 40) g.push(<line key={'y' + y} x1="0" y1={y} x2={INK_W} y2={y} stroke={faint} strokeWidth="1"/>);
    body = g;
  } else if (id === 'dots') {
    const d = [];
    for (let y = 40; y < INK_H; y += 40) for (let x = 40; x < INK_W; x += 40) d.push(<circle key={x + '-' + y} cx={x} cy={y} r="2" fill="#b3c1d6"/>);
    body = d;
  } else if (id === 'cornell') {
    body = <>
      {rows(CORNELL.head + 50, CORNELL.summary - 30, 52, CORNELL.cue, INK_W)}
      <line x1="0" y1={CORNELL.head} x2={INK_W} y2={CORNELL.head} stroke="#7d93b5" strokeWidth="2.5"/>
      <line x1={CORNELL.cue} y1={CORNELL.head} x2={CORNELL.cue} y2={CORNELL.summary} stroke="#7d93b5" strokeWidth="2.5"/>
      <line x1="0" y1={CORNELL.summary} x2={INK_W} y2={CORNELL.summary} stroke="#7d93b5" strokeWidth="2.5"/>
      <text x="24" y="70" fontSize="26" fill="#93a4bf" fontFamily="Manrope,sans-serif">Topic / date</text>
      <text x="24" y={CORNELL.head + 44} fontSize="24" fill="#93a4bf" fontFamily="Manrope,sans-serif">Cues · questions</text>
      <text x={CORNELL.cue + 24} y={CORNELL.head + 44} fontSize="24" fill="#93a4bf" fontFamily="Manrope,sans-serif">Notes</text>
      <text x="24" y={CORNELL.summary + 44} fontSize="24" fill="#93a4bf" fontFamily="Manrope,sans-serif">Summary</text>
    </>;
  }
  return (
    <svg className="ink-template" viewBox={`0 0 ${INK_W} ${INK_H}`} preserveAspectRatio="none" aria-hidden="true">
      <rect width={INK_W} height={INK_H} fill="#fdfaf3"/>
      {body}
    </svg>
  );
}

/* perfect-freehand outline → canvas path (quadratic curves through midpoints). */
function inkPath(stroke) {
  const PF = window.PerfectFreehand;
  if (!PF) return null;
  const hl = stroke.tool === 'hl';
  const outline = PF.getStroke(stroke.pts, {
    size: hl ? stroke.size * 4 : stroke.size * 1.6,
    thinning: hl ? 0 : 0.6, smoothing: 0.55, streamline: 0.45,
    simulatePressure: !stroke.pen, last: true,
    start: { taper: hl ? 0 : 6, cap: true }, end: { taper: hl ? 0 : 10, cap: true },
  });
  if (outline.length < 2) return null;
  const p = new Path2D();
  p.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1], [x1, y1] = outline[i];
    p.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  p.closePath();
  return p;
}
/* drawn outlines cached beside the strokes, never on them — stroke objects get
   saved (notes, journal) and a cached Path2D would be written out as junk */
const _inkPaths = new WeakMap();
function drawStroke(ctx, stroke) {
  let path = _inkPaths.get(stroke);
  if (!path) { path = inkPath(stroke); if (path) _inkPaths.set(stroke, path); }
  if (!path) return;
  ctx.save();
  if (stroke.tool === 'hl') { ctx.globalAlpha = 0.38; ctx.globalCompositeOperation = 'multiply'; }
  ctx.fillStyle = stroke.color;
  ctx.fill(path);
  ctx.restore();
}
const fmtVideoTime = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
/* Saved form: rounded numbers, no cached paths. */
const inkSave = pages => pages.map(pg => ({ id:pg.id, strokes:pg.strokes.map(({ _path, ...s }) => ({ ...s, pts:s.pts.map(([x, y, p]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round((p ?? .5) * 100) / 100]) })) }));
const loadInkLab = () => { try { return JSON.parse(localStorage.getItem(INK_KEY) || 'null'); } catch { return null; } };

function InkPage({ page, template, tool, color, size, pencilOnly, videoTime, showTimes, onAdd, onErase, onJump, ph = INK_H, inert = false }) {
  const wrap = useRef(null), canvas = useRef(null), base = useRef(null);
  const live = useRef(null);          /* stroke being drawn */
  const scale = useRef(1);
  const raf = useRef(0);
  const [w, setW] = useState(0);

  /* size the canvas to the column at device resolution */
  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const redrawBase = useCallback(() => {
    const c = canvas.current; if (!c || !w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const s = w / INK_W; scale.current = s;
    const pw = Math.round(w * dpr), pxh = Math.round(w * ph / INK_W * dpr);
    if (!base.current) base.current = document.createElement('canvas');
    const b = base.current; b.width = pw; b.height = pxh;
    const bx = b.getContext('2d');
    bx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
    page.strokes.forEach(st => drawStroke(bx, st));
    c.width = pw; c.height = pxh;
    paint();
  }, [w, page.strokes, ph]);
  const paint = () => {
    const c = canvas.current; if (!c || !base.current) return;
    const cx = c.getContext('2d');
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, c.width, c.height);
    cx.drawImage(base.current, 0, 0);
    if (live.current && live.current.tool !== 'eraser') {
      const dpr = c.width / (w || 1);
      cx.setTransform(scale.current * dpr, 0, 0, scale.current * dpr, 0, 0);
      _inkPaths.delete(live.current);
      drawStroke(cx, live.current);
    }
  };
  useLayoutEffect(() => { redrawBase(); }, [redrawBase]);

  /* Keep a Pencil touch from scrolling the page while fingers still scroll. */
  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const stop = e => { if ([...e.touches].some(t => t.touchType === 'stylus')) e.preventDefault(); };
    c.addEventListener('touchstart', stop, { passive:false });
    c.addEventListener('touchmove', stop, { passive:false });
    return () => { c.removeEventListener('touchstart', stop); c.removeEventListener('touchmove', stop); };
  }, []);

  const toLogical = e => {
    const r = canvas.current.getBoundingClientRect();
    const s = r.width / INK_W;
    return [(e.clientX - r.left) / s, (e.clientY - r.top) / s, e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5];
  };
  const eraseAt = ([x, y]) => {
    const R = 14;
    const hit = page.strokes.filter(st => st.pts.some(([px, py]) => Math.abs(px - x) < R + st.size && Math.abs(py - y) < R + st.size && Math.hypot(px - x, py - y) < R + st.size));
    if (hit.length) onErase(hit.map(h => h.id));
  };
  const allowed = e => !(pencilOnly && e.pointerType === 'touch');

  const onDown = e => {
    if (!allowed(e)) return;
    if (e.button > 0) return;
    if (live.current) return;                 /* a second pointer (palm) while writing */
    e.preventDefault();
    try { canvas.current.setPointerCapture(e.pointerId); } catch {}
    const pt = toLogical(e);
    if (tool === 'jump') { onJump(pt); return; }
    if (tool === 'eraser') { live.current = { tool:'eraser', pid:e.pointerId }; eraseAt(pt); return; }
    live.current = { id:uid() + uid(), tool, color, size, pen:e.pointerType === 'pen', pts:[pt], t:videoTime, at:Date.now(), pid:e.pointerId };
    paint();
  };
  const onMove = e => {
    const s = live.current;
    if (!s || e.pointerId !== s.pid) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (s.tool === 'eraser') { eraseAt(toLogical(e)); return; }
    for (const ev of (evs.length ? evs : [e])) s.pts.push(toLogical(ev));
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(paint);
  };
  const onUp = e => {
    const s = live.current;
    if (!s || e.pointerId !== s.pid) return;
    live.current = null;
    if (s.tool !== 'eraser' && s.pts.length) {
      const { pid, _path, ...stroke } = s;
      if (stroke.pts.length === 1) stroke.pts.push([stroke.pts[0][0] + .5, stroke.pts[0][1] + .5, stroke.pts[0][2]]);
      onAdd(stroke);
    }
  };

  /* time chips: one per written line, at the earliest time on it */
  const chips = useMemo(() => {
    if (!showTimes) return [];
    const rows = new Map();
    for (const st of page.strokes) {
      if (st.t == null || st.tool === 'hl') continue;
      const y0 = Math.min(...st.pts.map(p => p[1]));
      const row = Math.round(y0 / 52);
      const cur = rows.get(row);
      if (!cur || st.t < cur.t) rows.set(row, { t:st.t, y:y0 });
    }
    return [...rows.values()].sort((a, b) => a.y - b.y);
  }, [page.strokes, showTimes]);

  const h = w * ph / INK_W;
  return (
    <div ref={wrap} className="ink-page" style={{ height:h || undefined }}>
      <InkTemplate id={template} h={ph}/>
      <canvas ref={canvas} className={`ink-canvas tool-${tool}`} style={{ touchAction:pencilOnly ? 'pan-x pan-y pinch-zoom' : 'none', pointerEvents:inert ? 'none' : undefined }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onMouseDown={e => e.preventDefault()}   /* a mouse drag would otherwise select the page's text */
        onContextMenu={e => e.preventDefault()}/>
      {chips.map((c, i) => (
        <button key={i} type="button" className="ink-time" style={{ top:c.y * (w / INK_W) - 4, left:template === 'cornell' ? 6 : 4 }}
          onClick={() => onJump(null, c.t)} title="Play from here">▶︎ {fmtVideoTime(c.t)}</button>
      ))}
    </div>
  );
}

/* ── Handwriting blocks (notes, journal) ──
   Apple Pencil writing kept as handwriting: a block of paper inside a note or
   journal entry that the Pencil draws on (Scribble doesn't turn it into text —
   that only happens in text boxes). Saved as vector strokes, like the
   Handwriting lab. With sync on the strokes are stored as a file (R2, like
   images) so a lot of handwriting doesn't swell the synced notes; otherwise
   they stay inline. Each block can also have a typed version ("both"):
   Scribble or type into it, and it's searchable.
   ink: { id, h, template, strokes? | key?, text, updated } */
const INK_BLOCK_H = 520, INK_BLOCK_GROW = 300, INK_BLOCK_MAX = 8000;
const INK_BLOCK_TEMPLATES = INK_TEMPLATES.filter(t => t.id !== 'cornell');
const INK_PENCIL_KEY = 'folio_ink_pencil_only';
const _inkStrokes = new Map();   /* R2 key → strokes, per session */
const inkCompact = strokes => inkSave([{ id:'x', strokes }])[0].strokes;
async function loadInkStrokes(ink) {
  if (Array.isArray(ink.strokes)) return ink.strokes;
  if (!ink.key) return [];
  if (_inkStrokes.has(ink.key)) return _inkStrokes.get(ink.key);
  const url = await Files.url(ink.key);
  const data = JSON.parse(await (await fetch(url)).text());
  const strokes = Array.isArray(data?.strokes) ? data.strokes : [];
  _inkStrokes.set(ink.key, strokes);
  return strokes;
}
/* Save strokes: to R2 when sync is set up (falls back to inline), returns the
   fields to store on the ink record. */
async function storeInkStrokes(strokes, oldKey) {
  const compact = inkCompact(strokes);
  if (Sync.getToken()) {
    try {
      const blob = new Blob([JSON.stringify({ v:1, w:INK_W, strokes:compact })], { type:'text/plain' });
      blob.name = 'handwriting.json';
      const meta = await Files.upload(blob);
      _inkStrokes.set(meta.key, compact);
      if (oldKey && oldKey !== meta.key) Files.remove(oldKey);
      return { key:meta.key, strokes:undefined };
    } catch { /* offline or no storage: keep it inline */ }
  }
  if (oldKey) Files.remove(oldKey);
  return { key:undefined, strokes:compact };
}
const newInk = () => ({ id:uid() + uid(), h:INK_BLOCK_H, template:'ruled', strokes:[], text:'', updated:Date.now() });

/* `draft` (journal composer): nothing is stored yet — every change is handed
   up as raw strokes, and the entry stores them when it's saved. */
function InkBlock({ ink, onChange, onRemove, startEditing = false, readOnly = false, draft = false }) {
  const [strokes, setStrokes] = useState(Array.isArray(ink.strokes) ? ink.strokes : null);
  const [err, setErr]         = useState(false);
  const [editing, setEditing] = useState(startEditing && !readOnly);
  const [tool, setTool]       = useState('pen');
  const [penColor, setPenColor] = useState(INK_COLORS[0]);
  const [hlColor, setHlColor]   = useState(INK_HL[0]);
  const color = tool === 'hl' ? hlColor : penColor;
  const setColor = c => (tool === 'hl' ? setHlColor : setPenColor)(c);
  const [size, setSize]       = useState(INK_SIZES[1]);
  const [h, setH]             = useState(ink.h || INK_BLOCK_H);
  const [template, setTemplate] = useState(ink.template || 'ruled');
  const [pencilOnly, setPencilOnlyRaw] = useState(() => { try { return localStorage.getItem(INK_PENCIL_KEY) !== '0'; } catch { return true; } });
  const setPencilOnly = v => { setPencilOnlyRaw(v); try { localStorage.setItem(INK_PENCIL_KEY, v ? '1' : '0'); } catch {} };
  const [saving, setSaving]   = useState(false);
  const undo = useRef([]);
  const dirty = useRef(false);

  useEffect(() => {
    if (Array.isArray(ink.strokes)) { setStrokes(ink.strokes); return; }
    let dead = false; setErr(false);
    loadInkStrokes(ink).then(st => { if (!dead) setStrokes(st); }).catch(() => { if (!dead) setErr(true); });
    return () => { dead = true; };
  }, [ink.key, ink.strokes]);
  useEffect(() => { if (!editing) { setH(ink.h || INK_BLOCK_H); setTemplate(ink.template || 'ruled'); } }, [ink.h, ink.template, editing]);

  const change = next => { undo.current.push(strokes || []); dirty.current = true; setStrokes(next); };
  const onAdd = st => {
    change([...(strokes || []), st]);
    /* writing near the bottom: more paper */
    const low = Math.max(...st.pts.map(p => p[1]));
    if (low > h - 140 && h < INK_BLOCK_MAX) setH(x => Math.min(INK_BLOCK_MAX, x + INK_BLOCK_GROW));
  };
  const onErase = ids => change((strokes || []).filter(x => !ids.includes(x.id)));
  const doUndo = () => { if (!undo.current.length) return; dirty.current = true; setStrokes(undo.current.pop()); };
  /* draft: hand every change straight up */
  const firstDraft = useRef(true);
  useEffect(() => {
    if (!draft || !strokes) return;
    if (firstDraft.current) { firstDraft.current = false; return; }
    onChange({ strokes, h, template });
  }, [strokes, h, template]);
  const done = async () => {
    if (draft) { setEditing(false); return; }
    if (!dirty.current && h === ink.h && template === ink.template) { setEditing(false); return; }
    setSaving(true);
    const stored = await storeInkStrokes(strokes || [], ink.key);
    setSaving(false);
    dirty.current = false; undo.current = [];
    onChange({ ...stored, h, template, updated:Date.now() });
    setEditing(false);
  };
  /* leaving the note mid-edit still saves what was written */
  const latest = useRef(null);
  latest.current = { strokes, h, template, ink, onChange, editing };
  useEffect(() => () => {
    const L = latest.current;
    if (!draft && L?.editing && dirty.current) storeInkStrokes(L.strokes || [], L.ink.key).then(stored => L.onChange({ ...stored, h:L.h, template:L.template, updated:Date.now() }));
  }, []);

  const empty = strokes && !strokes.length;
  return (
    <div className={`ink-block${editing ? ' editing' : ''}`} data-ink={ink.id}>
      {editing && (
        <div className="ink-block-bar" role="toolbar" aria-label="Handwriting tools">
          {[['pen', 'Pen'], ['hl', 'Highlighter'], ['eraser', 'Eraser']].map(([id, label]) => (
            <button key={id} type="button" className={`ink-tool${tool === id ? ' on' : ''}`} aria-pressed={tool === id} onClick={() => setTool(id)}>{label}</button>
          ))}
          <span className="ink-sep"/>
          {(tool === 'hl' ? INK_HL : INK_COLORS).map(c => (
            <button key={c} type="button" className={`ink-swatch${color === c ? ' on' : ''}`} style={{ background:c }} aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}/>
          ))}
          {INK_SIZES.map(sz => (
            <button key={sz} type="button" className={`ink-size${size === sz ? ' on' : ''}`} aria-label={`Size ${sz}`} aria-pressed={size === sz} onClick={() => setSize(sz)}><span style={{ width:sz + 3, height:sz + 3 }}/></button>
          ))}
          <span className="ink-sep"/>
          <button type="button" className="ink-tool" onClick={doUndo} disabled={!undo.current.length}>Undo</button>
          <select className="ink-select" value={template} onChange={e => setTemplate(e.target.value)} aria-label="Paper">
            {INK_BLOCK_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <button type="button" className="ink-tool" onClick={() => setH(x => Math.min(INK_BLOCK_MAX, x + INK_BLOCK_GROW))}>+ Space</button>
          <label className="ink-check" title="On: only the Apple Pencil (or a mouse) writes, so your hand can rest on the screen and fingers scroll">
            <input type="checkbox" checked={pencilOnly} onChange={e => setPencilOnly(e.target.checked)}/> Pencil only
          </label>
          <span style={{ flex:1 }}/>
          <button type="button" className="btn-primary ink-done" onClick={done} disabled={saving}>{saving ? 'Saving…' : 'Done'}</button>
        </div>
      )}
      <div className="ink-block-paper" onDoubleClick={() => { if (!editing && !readOnly) setEditing(true); }}>
        {err ? <div className="ink-block-msg">Handwriting unavailable — check your connection</div>
          : !strokes ? <div className="ink-block-msg">Loading handwriting…</div>
          : <InkPage page={{ id:ink.id, strokes }} template={template} tool={tool} color={color} inert={!editing}
              size={size} pencilOnly={pencilOnly} ph={h} onAdd={onAdd} onErase={onErase} onJump={() => {}}/>}
        {!editing && empty && !readOnly && <button type="button" className="ink-block-empty" onClick={() => setEditing(true)}>Tap to write with your Pencil</button>}
      </div>
      {!editing && !readOnly && (
        <div className="ink-block-actions">
          <button type="button" className="ink-tool" onClick={() => setEditing(true)}>✎ Write</button>
          <button type="button" className="ink-tool danger" onClick={onRemove}>Remove handwriting</button>
        </div>
      )}
      {(!readOnly || (ink.text || '').trim()) && (
        <textarea className="ink-block-text" rows={Math.max(1, (ink.text || '').split('\n').length)} value={ink.text || ''} readOnly={readOnly}
          onChange={e => onChange({ text:e.target.value })} aria-label="Typed version of this handwriting"
          placeholder="Typed version (optional) — write here with the Pencil and Scribble turns it into text, or type. It's searchable."/>
      )}
    </div>
  );
}

function InkLabView({ state, update, isMobile }) {
  const saved = useMemo(loadInkLab, []);
  const [pages, setPages]       = useState(() => saved?.pages?.length ? saved.pages : [{ id:uid(), strokes:[] }]);
  const [template, setTemplate] = useState(saved?.template || 'cornell');
  const [videoUrl, setVideoUrl] = useState(saved?.videoUrl || '');
  const [urlInput, setUrlInput] = useState(saved?.videoUrl || '');
  const [tool, setTool]   = useState('pen');
  const [color, setColor] = useState(INK_COLORS[0]);
  const [hlColor, setHl]  = useState(INK_HL[0]);
  const [size, setSize]   = useState(INK_SIZES[0]);
  const [pencilOnly, setPencilOnly] = useState(() => (navigator.maxTouchPoints || 0) > 0);
  const [showTimes, setShowTimes]   = useState(true);
  const [videoTime, setVideoTime]   = useState(null);
  const [seekReq, setSeekReq] = useState(null);
  const [miniVideo, setMiniVideo] = useState(false);
  const [landscape, setLandscape] = useState(() => window.innerWidth >= 900 && window.innerWidth > window.innerHeight);
  const undo = useRef([]), redo = useRef([]);
  const [, bump] = useState(0);
  const videoId = parseYouTubeId(videoUrl);
  const cafeUI = useContext(CafeCtx);
  const onScene = !!cafeUI?.onScene;
  const btn = cafeSecondaryCls(cafeUI);

  useEffect(() => {
    const on = () => setLandscape(window.innerWidth >= 900 && window.innerWidth > window.innerHeight);
    window.addEventListener('resize', on); return () => window.removeEventListener('resize', on);
  }, []);
  /* save on this device (debounced) */
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(INK_KEY, JSON.stringify({ pages:inkSave(pages), template, videoUrl })); } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [pages, template, videoUrl]);

  const setPage = (pid, fn) => setPages(ps => ps.map(p => p.id === pid ? { ...p, strokes:fn(p.strokes) } : p));
  const record = a => { undo.current.push(a); if (undo.current.length > 200) undo.current.shift(); redo.current = []; bump(n => n + 1); };
  const addStroke = pid => st => { setPage(pid, ss => [...ss, st]); record({ type:'add', pid, strokes:[st] }); };
  const eraseIds = pid => ids => {
    const gone = (pages.find(p => p.id === pid)?.strokes || []).filter(s => ids.includes(s.id));
    if (!gone.length) return;
    setPage(pid, ss => ss.filter(s => !ids.includes(s.id)));
    record({ type:'erase', pid, strokes:gone });
  };
  const apply = (a, reverse) => {
    const adding = (a.type === 'add') !== reverse;
    const ids = a.strokes.map(s => s.id);
    setPage(a.pid, ss => adding ? [...ss.filter(s => !ids.includes(s.id)), ...a.strokes] : ss.filter(s => !ids.includes(s.id)));
  };
  const doUndo = () => { const a = undo.current.pop(); if (!a) return; apply(a, true); redo.current.push(a); bump(n => n + 1); };
  const doRedo = () => { const a = redo.current.pop(); if (!a) return; apply(a, false); undo.current.push(a); bump(n => n + 1); };
  const jump = pid => (pt, t) => {
    if (t == null && pt) {
      const pg = pages.find(p => p.id === pid);
      let best = null, bd = 40;
      for (const st of pg?.strokes || []) for (const [x, y] of st.pts) { const d = Math.hypot(x - pt[0], y - pt[1]); if (d < bd && st.t != null) { bd = d; best = st; } }
      t = best?.t;
    }
    if (t != null) setSeekReq({ t, nonce:Date.now() });
  };
  useEffect(() => {
    const onKey = e => {
      const tag = e.target?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
    };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  });
  const clearPage = pid => {
    const pg = pages.find(p => p.id === pid);
    if (!pg?.strokes.length || !confirm('Clear everything on this page?')) return;
    record({ type:'erase', pid, strokes:pg.strokes }); setPage(pid, () => []);
  };

  const toolBtn = (id, label, extra) => (
    <button type="button" className={`ink-tool${tool === id ? ' on' : ''}`} aria-pressed={tool === id} onClick={() => setTool(id)} {...extra}>{label}</button>
  );
  const toolbar = (
    <div className="ink-toolbar">
      {toolBtn('pen', 'Pen')}
      {toolBtn('hl', 'Highlight')}
      {toolBtn('eraser', 'Eraser')}
      {videoId && toolBtn('jump', '▶︎ Jump', { title:'Tap your writing to play the video from when you wrote it' })}
      <span className="ink-sep"/>
      {(tool === 'hl' ? INK_HL : INK_COLORS).map(c => (
        <button key={c} type="button" className={`ink-swatch${(tool === 'hl' ? hlColor : color) === c ? ' on' : ''}`} style={{ background:c }}
          aria-label={`Colour ${c}`} onClick={() => { tool === 'hl' ? setHl(c) : setColor(c); if (tool !== 'hl' && tool !== 'pen') setTool('pen'); }}/>
      ))}
      <span className="ink-sep"/>
      {INK_SIZES.map(s => (
        <button key={s} type="button" className={`ink-size${size === s ? ' on' : ''}`} aria-label={`Size ${s}`} onClick={() => setSize(s)}>
          <span style={{ width:s + 3, height:s + 3 }}/>
        </button>
      ))}
      <span className="ink-sep"/>
      <button type="button" className="ink-tool" onClick={doUndo} disabled={!undo.current.length} aria-label="Undo">↶</button>
      <button type="button" className="ink-tool" onClick={doRedo} disabled={!redo.current.length} aria-label="Redo">↷</button>
      <span className="ink-sep"/>
      <select aria-label="Page style" value={template} onChange={e => setTemplate(e.target.value)} className="ink-select">
        {INK_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <label className="ink-check"><input type="checkbox" checked={pencilOnly} onChange={e => setPencilOnly(e.target.checked)}/> Pencil only</label>
      {videoId && <label className="ink-check"><input type="checkbox" checked={showTimes} onChange={e => setShowTimes(e.target.checked)}/> Times</label>}
    </div>
  );

  const video = (
    <div className={`ink-video${miniVideo ? ' mini' : ''}`}>
      <form className="ink-url" onSubmit={e => { e.preventDefault(); setVideoUrl(urlInput.trim()); }}>
        <input value={urlInput} onChange={e => setUrlInput(e.target.value)} placeholder="Paste a YouTube link" aria-label="YouTube link"/>
        <button type="submit" className={btn}>Load</button>
        {videoId && <button type="button" className={btn} onClick={() => setMiniVideo(v => !v)}>{miniVideo ? 'Bigger' : 'Smaller'}</button>}
      </form>
      {videoId
        ? <YouTubePlayer videoId={videoId} seekReq={seekReq} onTime={setVideoTime}/>
        : <div className={`ink-video-empty${onScene ? ' cafe-on-scene' : ''}`}>Paste a YouTube link to write alongside it — each stroke remembers the moment in the video.</div>}
      {videoId && videoTime != null && <div className={`ink-now${onScene ? ' cafe-on-scene' : ''}`}>Writing at {fmtVideoTime(videoTime)}</div>}
    </div>
  );

  const pagesCol = (
    <div className="ink-pages">
      {pages.map((pg, i) => (
        <div key={pg.id}>
          <div className={`ink-page-head${onScene ? ' cafe-on-scene' : ''}`}>
            <span>Page {i + 1}</span>
            <button type="button" className="fc-mini" onClick={() => clearPage(pg.id)}>Clear</button>
            {pages.length > 1 && <button type="button" className="fc-mini" style={{ color:'var(--danger)' }}
              onClick={() => { if (confirm('Delete this page?')) setPages(ps => ps.filter(p => p.id !== pg.id)); }}>Delete</button>}
          </div>
          <InkPage page={pg} template={template} tool={tool} color={tool === 'hl' ? hlColor : color} size={size}
            pencilOnly={pencilOnly} videoTime={videoId ? videoTime : null} showTimes={showTimes && !!videoId}
            onAdd={addStroke(pg.id)} onErase={eraseIds(pg.id)} onJump={jump(pg.id)}/>
        </div>
      ))}
      <button type="button" className="cafe-icon-btn" style={{ alignSelf:'center', margin:'6px 0 40px' }}
        onClick={() => setPages(ps => [...ps, { id:uid(), strokes:[] }])}>+ Add page</button>
    </div>
  );

  return (
    <div className={`ink-lab${landscape ? ' landscape' : ''}`}>
      <CafeHero isMobile={isMobile} style={{ marginBottom:12 }}
        title={<>Handwriting lab <span className="ink-beta">beta</span></>}
        subtitle="Write with Apple Pencil beside a video. Saved on this device only for now."
        actions={<button type="button" className={btn} onClick={() => update('ui', { ...state.ui, view:'student' })}>Done</button>}/>
      <div className="ink-lab-body">
        {video}
        <div className="ink-right">
          {toolbar}
          {pagesCol}
        </div>
      </div>
    </div>
  );
}

/* ── StudentView ── */
function StudentView({ state, update, isMobile, pom, setPom }) {
  const courses = state.courses || [];
  const [selectedId, setSelectedId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [expandedMods, setExpandedMods] = useState(new Set());
  const [addingModule, setAddingModule] = useState(false);
  const startWithModules = useRef(false);   /* a just-created course opens on "add modules" */
  const [moduleInput, setModuleInput] = useState('');
  const [addingLesson, setAddingLesson] = useState(null);
  const [lessonInput, setLessonInput] = useState('');
  const [showAddAssign, setShowAddAssign] = useState(false);
  const [assignDelAsk, setAssignDelAsk]   = useState(null);
  const [editAssign, setEditAssign]       = useState(null);            /* assignment id being edited */
  const [renamingMod, setRenamingMod]     = useState(null);            /* { id, title } */            /* assignment id asking "this one or all?" */
  const [openSeries, setOpenSeries]       = useState(() => new Set()); /* series showing every upcoming occurrence */
  const [allRevisions, setAllRevisions]   = useState(false);           /* show revisions due more than a week out */
  const [assignForm, setAssignForm] = useState({});
  const [cardsModal, setCardsModal] = useState(null);   /* { courseId, lessonId|null } */
  const [session, setSession] = useState(null);         /* { title, ids } */
  const [lessonModal, setLessonModal] = useState(null); /* lessonId */
  const [noteModal, setNoteModal]     = useState(null); /* noteId */
  const [lessonQuery, setLessonQuery] = useState('');
  const [showDoneIn, setShowDoneIn]   = useState(() => new Set());  /* modules showing their completed lessons */
  const [showAllIn, setShowAllIn]     = useState(() => new Set());  /* modules showing past the cap */
  const [showFinishedMods, setShowFinishedMods] = useState(false);
  /* The course list and a course's page share one scroll area: opening (or
     leaving) a course starts at the top, not wherever the list was scrolled to. */
  const scrollRef = useRef(null);
  useLayoutEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [selectedId]);
  const flashcards = state.flashcards || [];

  const cafe    = studyCafePrefs(state);
  const cafeUI  = useContext(CafeCtx);
  const onScene = !!cafeUI?.onScene;

  const courseStudySecs = id => courseStudySecsOf(state, pom, id);

  const selected = courses.find(c => c.id === selectedId) || null;

  const colorHex = id => COURSE_HEX[id] || COURSE_HEX.purple;

  /* ── Paths: a course that holds courses ──
     A big "path" (several courses sold as one) is a course with kind 'path';
     each course in it is a full course of its own (modules, lessons, cards,
     files, study time) with pathId pointing at the path. One level deep. The
     path's card on the hub adds up everything inside it. */
  const childrenOf = id => courses.filter(c => c.pathId === id && c.id !== id)
    .sort((a, b) => (a.pathOrder ?? 1e9) - (b.pathOrder ?? 1e9) || (a.created || 0) - (b.created || 0));
  const parentOf = c => c?.pathId ? courses.find(p => p.id === c.pathId && p.id !== c.id) || null : null;
  const isPath = c => !!c && !c.pathId && (c.kind === 'path' || courses.some(x => x.pathId === c.id));
  const ownLessons  = c => (c.modules || []).flatMap(m => m.lessons || []);
  const treeLessons = c => [...ownLessons(c), ...(isPath(c) ? childrenOf(c.id).flatMap(ownLessons) : [])];
  const courseProgress = c => {
    const lessons = treeLessons(c);
    if (!lessons.length) {
      if (isPath(c)) { const kids = childrenOf(c.id); return kids.length ? Math.round(kids.filter(k => k.status === 'completed').length / kids.length * 100) : 0; }
      const mods = c.modules || [];
      return mods.length ? Math.round(mods.filter(m => m.completed).length / mods.length * 100) : 0;
    }
    return Math.round(lessons.filter(l => l.done).length / lessons.length * 100);
  };

  const daysLeft = endDate => {
    if (!endDate) return null;
    return Math.ceil((new Date(endDate) - new Date()) / 86400000);
  };

  const totalLessons = c => treeLessons(c).length;
  const doneLessons  = c => treeLessons(c).filter(l => l.done).length;
  const treeIds = c => [c.id, ...(isPath(c) ? childrenOf(c.id).map(k => k.id) : [])];

  const updateCourse = (id, patch) =>
    update('courses', prev => (prev || []).map(c => c.id === id ? { ...c, ...patch, updated: Date.now() } : c));

  /* Close a course (or a path, with the courses still open in it) whatever the
     dates say and whatever is left in it. Nothing inside changes: lessons left
     stay unticked, and what's done keeps coming up for revision. Reopening a
     path reopens only the courses that were closed along with it. */
  const completeCourse = c => {
    const now = Date.now();
    const kids = isPath(c) ? childrenOf(c.id).filter(k => k.status !== 'completed').map(k => k.id) : [];
    update('courses', prev => (prev || []).map(x => x.id === c.id ? { ...x, status:'completed', completedAt:now, updated:now }
      : kids.includes(x.id) ? { ...x, status:'completed', completedAt:now, completedWith:c.id, statusBefore:x.status || 'active', updated:now } : x));
    const ids = new Set(treeIds(c));
    const left = totalLessons(c) - doneLessons(c);
    const plan = revisionPlan(state);
    const revising = plan.lessons.some(x => ids.has(x.course.id)) || plan.cards.some(x => ids.has(x.courseId));
    folioNotice(`“${c.title}” completed${left ? ` with ${left} lesson${left !== 1 ? 's' : ''} left` : ''}${revising ? ' — revision carries on' : ''}`);
  };
  const reopenCourse = c => {
    const now = Date.now();
    update('courses', prev => (prev || []).map(x => x.id === c.id ? { ...x, status:'active', completedAt:null, completedWith:null, statusBefore:null, updated:now }
      : x.completedWith === c.id && x.status === 'completed' ? { ...x, status:x.statusBefore || 'active', completedAt:null, completedWith:null, statusBefore:null, updated:now } : x));
    folioNotice(`“${c.title}” reopened`);
  };

  /* Uploads made in the course form are only kept if the form is saved, and
     removals only hit R2 once it is — so Cancel really means cancel. */
  const formUploads  = useRef([]);
  const formRemovals = useRef([]);
  const resetFormFiles = () => { formUploads.current = []; formRemovals.current = []; };
  const openAdd = (inPath = null) => {
    resetFormFiles();
    setForm({ emoji:'📚', title:'', description:'', instructor:'', platform:inPath?.platform || '', url:'', startDate:'', endDate:'', status:'active',
      color:inPath ? inPath.color : nextCourseColor(courses), ...(inPath ? { pathId:inPath.id, pathOrder:childrenOf(inPath.id).length } : {}) });
    setEditingId(null); setShowForm(true);
  };
  const openEdit = c => { resetFormFiles(); setForm({ ...c }); setEditingId(c.id); setShowForm(true); };
  const closeForm = () => {
    formUploads.current.forEach(k => Files.remove(k));
    resetFormFiles();
    setShowForm(false); setEditingId(null);
  };

  const saveForm = () => {
    if (!form.title?.trim()) return;
    if (form.timing === 'flex' && !(form.aimMonths > 0)) return;
    const timing = form.timing === 'flex'
      ? { timing:'flex', aimMonths:Number(form.aimMonths), startDate:form.startDate || todayKey(), endDate:'',
          aimDate:addMonthsKey(form.startDate || todayKey(), Number(form.aimMonths)) }
      : { timing:'fixed', aimMonths:null, aimDate:'' };
    if (editingId) {
      const closed = form.status === 'completed';
      updateCourse(editingId, { ...form, ...timing, title: form.title.trim(),
        completedAt: closed ? form.completedAt || Date.now() : null, ...(closed ? {} : { completedWith:null, statusBefore:null }) });
    } else {
      const c = { ...form, ...timing, id: uid(), title: form.title.trim(), modules: [], assignments: [], notes: '', created: Date.now(), updated: Date.now() };
      update('courses', prev => [c, ...(prev || [])]);
      /* straight into the new course, ready to add its modules (then lessons in
         each) — a new path opens on adding its courses instead */
      startWithModules.current = c.kind !== 'path';
      setSelectedId(c.id); setModuleInput('');
    }
    formRemovals.current.forEach(k => Files.remove(k));
    resetFormFiles();
    setShowForm(false); setEditingId(null);
  };

  const deleteCourse = id => {
    const kids = courses.filter(c => c.pathId === id).length;
    if (!confirm(kids ? `Delete this path? Its ${kids} course${kids !== 1 ? 's' : ''} stay — they move back out to your courses.` : 'Delete this course and all its data?')) return;
    update('courses', prev => (prev || []).filter(c => c.id !== id).map(c => c.pathId === id ? { ...c, pathId:null, updated:Date.now() } : c));
    update('coursesDeleted', prev => [...(prev || []), { id, deletedAt: Date.now() }]);
    for (const f of courses.find(c => c.id === id)?.files || []) Files.remove(f.key);
    const cardIds = flashcards.filter(c => c.courseId === id).map(c => c.id);
    flashcards.filter(c => c.courseId === id).forEach(c => cardImageKeys(c).forEach(k => Files.remove(k)));
    if (cardIds.length) {
      update('flashcards', prev => (prev || []).filter(c => c.courseId !== id));
      update('flashcardsDeleted', prev => [...(prev || []), ...cardIds.map(cid => ({ id:cid, deletedAt:Date.now() }))]);
    }
    if (selectedId === id) setSelectedId(null);
  };

  const toggleLesson = (cid, mid, lid) =>
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : {
      ...c, updated: Date.now(),
      modules: (c.modules || []).map(m => m.id !== mid ? m : {
        /* doneAt starts the automatic revision schedule (see lessonRevisionKey) */
        ...m, lessons: (m.lessons || []).map(l => l.id !== lid ? l : l.done
          ? { ...l, done:false, doneAt:null, revisions:0, lastRevised:null }
          : { ...l, done:true, doneAt:Date.now(), revisions:0, lastRevised:null }),
      }),
    }));

  const addModule = (cid, text = moduleInput) => {
    const titles = String(text).split(/\r?\n/).map(t => t.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    if (!titles.length) return;
    const ms = titles.map(t => ({ id: uid(), title: t, completed: false, lessons: [] }));
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : { ...c, modules: [...(c.modules || []), ...ms], updated: Date.now() }));
    /* the box stays open so a big course's modules can go in one after another */
    setModuleInput('');
    if (ms.length === 1) setExpandedMods(prev => new Set([...prev, ms[0].id]));
  };
  const openLessonNote = (courseId, lessonId) => {
    const existing = lessonNoteOf(state, courseId, lessonId);
    if (existing) { setLessonModal(null); setNoteModal(existing.id); return; }
    const course = courses.find(c => c.id === courseId), mod = lessonModuleOf(course, lessonId);
    const lesson = (mod?.lessons || []).find(l => l.id === lessonId);
    const tags = lessonNoteTags(course, mod);
    const n = { id:uid(), emoji:'📝', title:lesson?.title || 'Lesson notes', body:'', tags, links:[], images:[], files:[],
      folderId:null, courseId, lessonId, autoTagged:true, created:Date.now(), updated:Date.now() };
    update('notes', prev => [n, ...(prev || [])]);
    if (tags.some(t => !(state.tags || []).includes(t))) update('tags', prev => [...new Set([...(prev || []), ...tags])]);
    setLessonModal(null); setNoteModal(n.id);
  };
  /* Opening a course lands on the module you're up to. */
  useEffect(() => {
    if (!selectedId) return;
    const c = courses.find(x => x.id === selectedId);
    const cur = (c?.modules || []).find(m => (m.lessons || []).some(l => !l.done));
    setExpandedMods(new Set(cur ? [cur.id] : []));
    setLessonQuery(''); setShowDoneIn(new Set()); setShowAllIn(new Set()); setShowFinishedMods(false);
    setAddingModule(startWithModules.current); startWithModules.current = false;
  }, [selectedId]);

  /* Several lines pasted at once (e.g. a course's syllabus) become one lesson
     each. The box stays open so a long module can be typed in one go. */
  const addLesson = (cid, mid, text = lessonInput) => {
    const titles = String(text).split(/\r?\n/).map(t => t.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    if (!titles.length) return;
    const ls = titles.map(t => ({ id: uid(), title: t, done: false }));
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : {
      ...c, updated: Date.now(),
      modules: (c.modules || []).map(m => m.id !== mid ? m : { ...m, lessons: [...(m.lessons || []), ...ls] }),
    }));
    setLessonInput('');
  };

  const toggleAssign = (cid, aid) =>
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : {
      ...c, updated: Date.now(),
      assignments: (c.assignments || []).map(a => a.id === aid ? { ...a, done: !a.done } : a),
    }));

  const addAssignment = cid => {
    const title = assignForm.title?.trim();
    if (!title) return;
    const repeat = assignForm.repeat || 'none';
    const course = courses.find(c => c.id === cid);
    const base = { weight: assignForm.weight || '', grade: '', done: false };
    let list;
    if (repeat === 'none' || !assignForm.due) {
      list = [{ id: uid(), title, due: assignForm.due || '', ...base }];
    } else {
      const dates = repeatDates(assignForm.due, repeat, assignForm.until || (course?.endDate ? 'end' : 'count'), assignForm.count || 4, course?.endDate, assignForm.days);
      const seriesId = uid() + uid();
      list = dates.map((due, k) => ({ id: uid(), title: occurrenceTitle(title, repeat, k, due), due, ...base,
        seriesId, seriesTitle: title, seriesN: k + 1, seriesTotal: dates.length, repeat, ...(repeat === 'days' ? { days:assignForm.days || [] } : {}) }));
    }
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : { ...c, assignments: [...(c.assignments || []), ...list], updated: Date.now() }));
    setAssignForm({}); setShowAddAssign(false);
  };
  const deleteAssignments = (cid, ids) => {
    const set = new Set(ids);
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : { ...c, assignments: (c.assignments || []).filter(a => !set.has(a.id)), updated: Date.now() }));
    setAssignDelAsk(null);
  };

  const setGrade = (cid, aid, grade) =>
    update('courses', prev => (prev || []).map(c => c.id !== cid ? c : {
      ...c, updated: Date.now(),
      assignments: (c.assignments || []).map(a => a.id === aid ? { ...a, grade } : a),
    }));

  const cardsFor = (courseId, lessonId) => flashcards.filter(c => c.courseId === courseId && (!lessonId || c.lessonId === lessonId));
  const startSession = (courseId, lessonId = null, mode = 'due') => {
    const course = courses.find(c => c.id === courseId);
    if (!course) return;
    const pool = cardsFor(courseId, lessonId);
    const ids = (mode === 'all' ? pool : pool.filter(c => isCardDue(c)))
      .sort((a, b) => cardDueMs(a) - cardDueMs(b)).map(c => c.id);
    if (!ids.length) return;
    const lesson = lessonId ? (course.modules || []).flatMap(m => m.lessons || []).find(l => l.id === lessonId) : null;
    setCardsModal(null);
    setSession({ title: lesson ? `${lesson.title} · ${course.title}` : course.title, ids });
  };
  /* A revision in Assignments → that lesson: its window opens, and behind it
     the module opens (completed lessons showing) with the lesson scrolled
     to and flashed, so it's right there when the window closes. */
  const openRevLesson = r => {
    setExpandedMods(p => new Set([...p, r.mod.id]));
    setShowDoneIn(p => new Set([...p, r.mod.id]));
    setLessonModal(r.lesson.id);
    setTimeout(() => {
      const el = document.querySelector(`[data-lesson="${CSS.escape(r.lesson.id)}"]`);
      if (!el) return;
      el.scrollIntoView({ block:'center', behavior:'smooth' });
      el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2000);
    }, 80);
  };
  /* Arrived from Today / Calendar with "revise this" */
  useEffect(() => {
    if (!pendingStudy) return;
    const { courseId, lessonId, study } = pendingStudy; pendingStudy = null;
    setSelectedId(courseId);
    if (!study) { if (lessonId) setLessonModal(lessonId); return; }
    if (cardsFor(courseId, lessonId).some(c => isCardDue(c))) startSession(courseId, lessonId, 'due');
  }, []);
  const flashJsx = (
    <>
      {cardsModal && courses.find(c => c.id === cardsModal.courseId) && (
        <FlashcardsModal course={courses.find(c => c.id === cardsModal.courseId)} lessonId={cardsModal.lessonId}
          cards={flashcards} update={update} onClose={() => setCardsModal(null)}
          onStudy={mode => startSession(cardsModal.courseId, cardsModal.lessonId, mode)}/>
      )}
      {session && <FlashcardSession title={session.title} cardIds={session.ids} cards={flashcards} update={update} onClose={() => setSession(null)}/>}
      {editAssign && selected && (
        <AssignmentModal key={editAssign} course={selected} assignId={editAssign} update={update} onClose={() => setEditAssign(null)}/>
      )}
      {lessonModal && selected && (
        <LessonModal course={selected} lessonId={lessonModal} state={state} update={update} onClose={() => setLessonModal(null)}
          onCards={() => { setLessonModal(null); setCardsModal({ courseId:selected.id, lessonId:lessonModal }); }}
          onNotes={() => openLessonNote(selected.id, lessonModal)}/>
      )}
      {noteModal && (
        <LessonNoteModal noteId={noteModal} course={courses.find(c => c.id === (state.notes || []).find(n => n.id === noteModal)?.courseId)}
          state={state} update={update} isMobile={isMobile} onClose={() => setNoteModal(null)}/>
      )}
    </>
  );

  const STATUS_INFO = {
    active:    { label:'Active',    color:'var(--success)',  bg:'rgba(52,211,153,.12)'   },
    paused:    { label:'Paused',    color:'var(--warning)',  bg:'rgba(251,191,36,.12)'   },
    completed: { label:'Completed', color:'var(--accent)',   bg:'rgba(167,139,250,.15)'  },
  };

  const effectiveStatusInfo = c => {
    if (c.status === 'completed') return STATUS_INFO.completed;   /* closed is closed, whatever the dates */
    const phase = coursePhase(c);
    if (phase === 'upcoming')
      return { label:'Not started', color:'var(--text-secondary)', bg:'rgba(148,163,184,.12)' };
    if (phase === 'overdue')
      return { label:'Reschedule', color:'var(--danger)', bg:'rgba(239,68,68,.12)' };
    return STATUS_INFO[c.status] || STATUS_INFO.active;
  };

  const inp = { background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:7, color:'var(--text-primary)', fontSize:13, padding:'7px 11px', outline:'none', fontFamily:'Manrope,sans-serif', width:'100%', boxSizing:'border-box' };
  const pad = isMobile ? '20px 16px' : '32px 36px';

  const courseModalJsx = !showForm ? null : (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) closeForm(); }}>
      <div className="modal fadeUp" style={{ width:460, maxWidth:'95vw', maxHeight:'90vh', overflowY:'auto' }}>
        <div style={{ padding:'18px 22px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', position:'sticky', top:0, background:'var(--modal-bg)', zIndex:1 }}>
          <div style={{ fontFamily:'Fraunces,serif', fontSize:16, fontWeight:600 }}>
            {editingId ? (form.kind === 'path' ? 'Edit path' : 'Edit Course') : form.pathId ? `New course in “${courses.find(c => c.id === form.pathId)?.title || 'path'}”` : form.kind === 'path' ? 'New path' : 'New Course'}
          </div>
          <button onClick={closeForm} style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:20, lineHeight:1 }}>×</button>
        </div>
        <div style={{ padding:'18px 22px', display:'flex', flexDirection:'column', gap:12 }}>
          <div style={{ display:'flex', gap:8 }}>
            <input value={form.emoji||'📚'} onChange={e => setForm(f => ({ ...f, emoji:e.target.value }))}
              style={{ width:48, textAlign:'center', fontSize:20, background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:7, color:'var(--text-primary)', padding:'5px 4px', outline:'none', fontFamily:'Manrope,sans-serif' }}/>
            <input value={form.title||''} onChange={e => setForm(f => ({ ...f, title:e.target.value }))}
              placeholder="Course title *" onKeyDown={e => e.key==='Enter' && saveForm()}
              style={{ ...inp, flex:1, width:'auto' }}/>
          </div>
          <input value={form.description||''} onChange={e => setForm(f => ({ ...f, description:e.target.value }))} placeholder="Description (optional)" style={inp}/>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            <input value={form.instructor||''} onChange={e => setForm(f => ({ ...f, instructor:e.target.value }))} placeholder="Instructor" style={inp}/>
            <input value={form.platform||''} onChange={e => setForm(f => ({ ...f, platform:e.target.value }))} placeholder="Platform (e.g. Udemy)" style={inp}/>
          </div>
          <div>
            <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Course material — a link, a PDF, or both</div>
            <input value={form.url||''} onChange={e => setForm(f => ({ ...f, url:e.target.value }))} placeholder="Course link (optional)" style={inp}/>
            <div style={{ marginTop:8 }}>
              <CourseFiles files={form.files || []} viewer={false}
                onAdd={rec => { formUploads.current.push(rec.key); setForm(f => ({ ...f, files:[...(f.files || []), rec] })); }}
                onRemove={rec => {
                  if (formUploads.current.includes(rec.key)) { formUploads.current = formUploads.current.filter(k => k !== rec.key); Files.remove(rec.key); }
                  else formRemovals.current.push(rec.key);
                  setForm(f => ({ ...f, files:(f.files || []).filter(x => x.id !== rec.id) }));
                }}/>
            </div>
          </div>
          <div>
            {!form.pathId && (
              <div style={{ marginBottom:12 }}>
                <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:6 }}>Type</div>
                <div className="course-timing" role="radiogroup" aria-label="Type">
                  <button type="button" role="radio" aria-checked={form.kind !== 'path'} className={`cafe-chip${form.kind !== 'path' ? ' sel' : ''}`}
                    onClick={() => setForm(f => ({ ...f, kind:'course' }))} disabled={!!editingId && courses.some(c => c.pathId === editingId)}>Course</button>
                  <button type="button" role="radio" aria-checked={form.kind === 'path'} className={`cafe-chip${form.kind === 'path' ? ' sel' : ''}`}
                    onClick={() => setForm(f => ({ ...f, kind:'path' }))}>Path — several courses in one</button>
                </div>
              </div>
            )}
            <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:6 }}>Timing</div>
            <div className="course-timing" role="radiogroup" aria-label="Timing">
              <button type="button" role="radio" aria-checked={form.timing !== 'flex'} className={`cafe-chip${form.timing !== 'flex' ? ' sel' : ''}`}
                onClick={() => setForm(f => ({ ...f, timing:'fixed' }))}>Fixed dates</button>
              <button type="button" role="radio" aria-checked={form.timing === 'flex'} className={`cafe-chip${form.timing === 'flex' ? ' sel' : ''}`}
                onClick={() => setForm(f => ({ ...f, timing:'flex', aimMonths:f.aimMonths || 12, startDate:f.startDate || todayKey(), endDate:'' }))}>Flexible — no fixed end</button>
            </div>
          </div>
          {form.timing === 'flex' ? (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                <div>
                  <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Start date</div>
                  <DateField value={form.startDate||''} onChange={k => setForm(f => ({ ...f, startDate:k || todayKey() }))} placeholder="Today" ariaLabel="Start date" tone="var(--text-primary)" allowClear={false}/>
                </div>
                <div>
                  <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Aim to finish within</div>
                  <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:'var(--text-primary)' }}>
                    <input type="number" min="1" max="120" inputMode="numeric" value={form.aimMonths || ''} aria-label="Months to finish within"
                      onChange={e => setForm(f => ({ ...f, aimMonths:Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))) }))}
                      style={{ ...inp, width:70, textAlign:'center', fontWeight:700 }}/> months
                  </div>
                </div>
              </div>
              <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                {AIM_PRESETS.map(([m, label]) => (
                  <button key={m} type="button" className={`cafe-chip${Number(form.aimMonths) === m ? ' sel' : ''}`} onClick={() => setForm(f => ({ ...f, aimMonths:m }))}>{label}</button>
                ))}
              </div>
              {form.aimMonths > 0 && (
                <div style={{ fontSize:11.5, color:'var(--text-secondary)' }}>
                  Aiming to finish by {parseKey(addMonthsKey(form.startDate || todayKey(), Number(form.aimMonths))).toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' })} — a guide, not a deadline.
                </div>
              )}
            </div>
          ) : (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            <div>
              <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Start date</div>
              <DateField value={form.startDate||''} onChange={k => setForm(f => ({ ...f, startDate:k }))} placeholder="No start date" ariaLabel="Start date" tone="var(--text-primary)"/>
            </div>
            <div>
              <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Expected end date</div>
              <DateField value={form.endDate||''} onChange={k => setForm(f => ({ ...f, endDate:k }))} placeholder="No end date" ariaLabel="Expected end date"/>
            </div>
          </div>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            <div>
              <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Status</div>
              <select value={form.status||'active'} onChange={e => setForm(f => ({ ...f, status:e.target.value }))} style={{ ...inp, padding:'7px 11px' }}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <div style={{ fontSize:10.5, color:'var(--text-secondary)', marginBottom:4 }}>Colour</div>
              <div style={{ display:'flex', gap:7, paddingTop:6, flexWrap:'wrap' }}>
                {COURSE_COLORS.map(col => {
                  const n = courses.filter(c => c.id !== editingId && c.status !== 'completed' && c.color === col.id).length;
                  return (
                    <button key={col.id} type="button" onClick={() => setForm(f => ({ ...f, color:col.id }))}
                      aria-label={`${col.name}${n ? ` (used by ${n} other course${n !== 1 ? 's' : ''})` : ''}`} aria-pressed={form.color === col.id}
                      title={`${col.name}${n ? ` — used by ${n} other course${n !== 1 ? 's' : ''}` : ''}`}
                      className="course-swatch" style={{ background:col.hex, outline:form.color===col.id?'2.5px solid var(--text-primary)':'none' }}>
                      {n > 0 && <span className="course-swatch-n">{n}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div style={{ display:'flex', gap:8, justifyContent:'flex-end', paddingTop:4 }}>
            <button onClick={closeForm}
              style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:7, color:'var(--text-secondary)', cursor:'pointer', fontSize:12.5, padding:'7px 16px', fontFamily:'Manrope,sans-serif' }}>Cancel</button>
            <button onClick={saveForm} disabled={!form.title?.trim()}
              style={{ background:form.title?.trim()?'var(--accent)':'var(--fill)', border:'none', borderRadius:7, color:form.title?.trim()?'#fff':'var(--text-muted)', cursor:form.title?.trim()?'pointer':'not-allowed', fontSize:12.5, fontWeight:600, padding:'7px 20px', fontFamily:'Manrope,sans-serif' }}>
              {editingId ? 'Save changes' : 'Add course'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  /* Plain function, not a component — a nested component would remount (and
     drop input focus on iOS) on every keystroke, see CourseModal history.
     The scene, Ambience panel and photo credit come from the app-level CafeFrame. */
  const shell = content => (
    <>
      <div ref={scrollRef} className="scrollbar cafe-scroll" style={{ position:'relative', flex:1, overflowY:'auto', overflowX:'hidden', padding:pad }}>
        {content}
      </div>
      {courseModalJsx}
      {flashJsx}
    </>
  );

  const timerJsx = (compact, fixedCourseId) => (
    <StudyTimerCard state={state} update={update} pom={pom} setPom={setPom} compact={compact} fixedCourseId={fixedCourseId}/>
  );

  /* ── Detail view ── */
  if (selected) {
    const pct    = courseProgress(selected);
    const days   = daysLeft(courseDueKey(selected));
    const flex   = isFlexCourse(selected);
    const accent = colorHex(selected.color);
    const si     = effectiveStatusInfo(selected);
    const doneC  = doneLessons(selected);
    const totalC = totalLessons(selected);
    const upcoming   = (selected.assignments || []).filter(a => !a.done).sort((a, b) => (a.due||'').localeCompare(b.due||''));
    const revAssigns = (() => {
      const out = revisionPlan(state).lessons.filter(x => x.course.id === selected.id).map(x => ({
        kind:'lesson', id:'rev-' + x.lesson.id, title:`Revise: ${x.lesson.title}`, due:x.key, lesson:x.lesson, mod:x.mod, n:(Number(x.lesson.revisions) || 0) + 1 }));
      const cc = (state.flashcards || []).filter(c => c.courseId === selected.id);
      if (cc.length) {
        const nDue = cc.filter(c => isCardDue(c)).length;
        const next = cc.filter(c => !isCardDue(c)).reduce((m, c) => Math.min(m, cardDueMs(c)), Infinity);
        if (nDue || next < Infinity) out.push({ kind:'cards', id:'rev-cards', n:nDue, due:nDue ? todayKey() : fmtKey(new Date(next)),
          title:nDue ? `Review flashcards — ${nDue} due` : `Review flashcards (${cc.length} card${cc.length !== 1 ? 's' : ''})` });
      }
      return out.sort((a, b) => a.due.localeCompare(b.due));
    })();
    const doneAssigns = (selected.assignments || []).filter(a => a.done);

    return shell(
      <div className="cafe-sheet" style={{ padding:isMobile ? '18px 16px' : '26px 30px' }}>
        {/* Back row */}
        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:isMobile?16:24 }}>
          <button onClick={() => setSelectedId(parentOf(selected)?.id || null)}
            style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:7, color:'var(--text-secondary)', cursor:'pointer', padding:'5px 12px', fontSize:12, display:'flex', alignItems:'center', gap:5, fontFamily:'Manrope,sans-serif', maxWidth:'60%', minWidth:0 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width:12, height:12, flexShrink:0 }}><polyline points="15 18 9 12 15 6"/></svg>
            <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{parentOf(selected) ? parentOf(selected).title : 'Courses'}</span>
          </button>
          <div style={{ flex:1 }}/>
          {selected.status === 'completed'
            ? <button type="button" className="course-reopen" onClick={() => reopenCourse(selected)}>Reopen</button>
            : <button type="button" className="course-complete" title="Close it, whatever is left — revision carries on" aria-label="Mark completed" onClick={() => completeCourse(selected)}>✓ {isMobile ? 'Complete' : 'Mark completed'}</button>}
          <button onClick={() => openEdit(selected)}
            style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:7, color:'var(--text-secondary)', cursor:'pointer', padding:'5px 12px', fontSize:12, fontFamily:'Manrope,sans-serif' }}>Edit</button>
          <button onClick={() => deleteCourse(selected.id)}
            style={{ background:'none', border:'1px solid var(--danger)', borderRadius:7, color:'var(--danger)', cursor:'pointer', padding:'5px 12px', fontSize:12, fontFamily:'Manrope,sans-serif' }}>Delete</button>
        </div>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'flex-start', gap:16, marginBottom:24 }}>
          <span style={{ fontSize:36, lineHeight:1, flexShrink:0 }}>{selected.emoji||'📚'}</span>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:isMobile?20:26, fontWeight:600, wordBreak:'break-word', lineHeight:1.15 }}>{selected.title}</div>
            {(selected.instructor||selected.platform) && (
              <div style={{ color:'var(--text-secondary)', fontSize:13, marginTop:4 }}>{[selected.instructor,selected.platform].filter(Boolean).join(' · ')}</div>
            )}
            {selected.description && (
              <div style={{ color:'var(--text-tertiary)', fontSize:13, marginTop:6, lineHeight:1.55, maxWidth:600 }}>{selected.description}</div>
            )}
          </div>
        </div>

        {/* Stats cards */}
        <div style={{ display:'grid', gridTemplateColumns:isMobile?'1fr 1fr':'repeat(5,1fr)', gap:12, marginBottom:20 }}>
          {[
            { label:'Status',       val:<span style={{ color:si.color, background:si.bg, borderRadius:5, padding:'2px 8px', fontSize:12, fontWeight:600 }}>{si.label}</span> },
            { label:'Started',      val:selected.startDate ? new Date(selected.startDate).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—' },
            flex
              ? { label:'Aim', val:<span>Within {aimLabel(selected.aimMonths)}<span style={{ display:'block', fontSize:11.5, color:'var(--text-secondary)' }}>by {parseKey(selected.aimDate).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span></span> }
              : { label:'Target date',  val:selected.endDate   ? new Date(selected.endDate).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—' },
            selected.status === 'completed'
              ? { label:'Completed', val:selected.completedAt ? new Date(selected.completedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : `${pct}%` }
              : { label:days===null?'Progress':flex?(days<0?'Past aim':'To aim'):days<0?'Overdue':days===0?'Deadline':'Days left',
              val:days===null ? `${pct}%`
                : flex ? <span style={{ color:days<0?'var(--warning)':'var(--text-primary)', fontWeight:600 }}>{days<0 ? `${-days}d` : days > 90 ? `~${Math.round(days/30.44)} months` : `${days}d`}</span>
                : days<0  ? <span style={{ color:'var(--danger)',   fontWeight:600 }}>{Math.abs(days)}d overdue</span>
                : days===0? <span style={{ color:'var(--warning)',  fontWeight:600 }}>Today!</span>
                :           <span style={{ color:days<7?'var(--warning)':'var(--text-primary)', fontWeight:600 }}>{days}d</span> },
            (() => { const t = treeIds(selected).reduce((s2, id) => s2 + courseStudySecs(id), 0); return { label:'Studied', val:t > 0 ? fmtStudy(t) : '—' }; })(),
          ].map(({ label, val }) => (
            <div key={label} className="card" style={{ padding:'12px 16px' }}>
              <div style={{ fontSize:10, fontWeight:700, letterSpacing:'.07em', color:'var(--text-secondary)', textTransform:'uppercase', marginBottom:5 }}>{label}</div>
              <div style={{ fontSize:14, color:'var(--text-primary)' }}>{val}</div>
            </div>
          ))}
        </div>
        {(() => {
          /* the pace that gets you there: lessons left over the days left — by
             the day, since a course can be over in days rather than weeks. Today
             and the end date both count as study days. */
          const left = totalC - doneC;
          if (selected.status === 'completed' || days === null || days < 0 || left <= 0) return null;
          const studyDays = days + 1, per = left / studyDays;
          const pl = (n, w) => `${n} ${w}${n !== 1 ? 's' : ''}`;
          const gap = studyDays / left;
          const perTxt = studyDays === 1 ? `${left === 1 ? 'the last lesson' : `all ${left} lessons`} today`
            : per >= 1 ? `about ${pl(Math.ceil(per), 'lesson')} a day`
            : Math.round(gap) < 7 ? `about 1 lesson every ${Math.round(gap)} days`
            : per * 7 >= 1 ? `about ${pl(Math.round(per * 7), 'lesson')} a week`
            : `about 1 lesson every ${Math.round(gap / 7)} weeks`;
          const spanTxt = studyDays === 1 ? `${flex ? 'your aim' : 'the end date'} is today`
            : studyDays === 2 ? `today and tomorrow to ${flex ? 'your aim' : 'the end date'}`
            : studyDays > 90 ? `~${Math.round(studyDays / 30.44)} months to ${flex ? 'your aim' : 'the end date'}`
            : `${studyDays} days to ${flex ? 'your aim' : 'the end date'}, today included`;
          /* On track? Spread the course evenly from its start to its end date:
             by the end of today you'd have done total × (day / days) lessons.
             Today's share still counts as doable today, so you're only behind
             once you're short of where yesterday should have left you. */
          const startKey = (selected.startDate || '').slice(0, 10);
          const endKey = courseDueKey(selected);
          let verdict = null;
          if (/^\d{4}-\d{2}-\d{2}$/.test(startKey) && endKey && startKey <= todayKey()) {
            const dd = (a, b) => Math.round((parseKey(b) - parseKey(a)) / DAY_MS);
            const totalDays = dd(startKey, endKey) + 1, dayN = Math.min(totalDays, dd(startKey, todayKey()) + 1);
            if (totalDays >= 1) {
              const byToday = Math.ceil(totalC * dayN / totalDays - 1e-9);
              const byYesterday = Math.ceil(totalC * (dayN - 1) / totalDays - 1e-9);
              verdict = doneC > byToday ? { kind:'ahead', label:'Ahead', note:`${pl(doneC - byToday, 'lesson')} ahead of pace` }
                : doneC === byToday ? { kind:'on', label:'On track', note:'today\'s lessons done' }
                : doneC >= byYesterday ? { kind:'on', label:'On track', note:`${byToday - doneC} more today keeps you on pace` }
                : { kind:'behind', label:'Behind', note:`${pl(byYesterday - doneC, 'lesson')} behind schedule` };
            }
          }
          return (
            <div className={`course-pace${verdict ? ' pace-' + verdict.kind : ''}`}>
              {verdict && <span className="pace-status" title={`Spread evenly from the start to ${flex ? 'your aim' : 'the end date'}, about ${Math.round(totalC / Math.max(1, Math.round((parseKey(endKey) - parseKey(startKey)) / DAY_MS) + 1) * 10) / 10} lessons a day`}>{verdict.label}</span>}
              <span className="pace-text"><b>Pace:</b> {perTxt} — {studyDays === 1 ? '' : `${pl(left, 'lesson')} left, `}{spanTxt}</span>
              {verdict && <span className="pace-note">{verdict.note}</span>}
            </div>
          );
        })()}

        {/* Progress bar */}
        <div className="card" style={{ padding:'14px 18px', marginBottom:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
            <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.06em', color:'var(--text-secondary)', textTransform:'uppercase' }}>Overall progress</div>
            <div style={{ fontSize:13, fontWeight:600, color:accent }}>{pct}% · {doneC}/{totalC} lessons</div>
          </div>
          <div style={{ height:8, background:'var(--fill)', borderRadius:99, overflow:'hidden' }}>
            <div style={{ height:'100%', width:`${pct}%`, background:`linear-gradient(90deg,${accent}99,${accent})`, borderRadius:99, transition:'width .4s var(--ease)' }}/>
          </div>
        </div>

        {isPath(selected) && (() => {
          const kids = childrenOf(selected.id);
          const movable = courses.filter(c => c.id !== selected.id && !c.pathId && !isPath(c));
          const reorder = (id, dir) => {
            const ids = kids.map(k => k.id), i = ids.indexOf(id), j = i + dir;
            if (j < 0 || j >= ids.length) return;
            [ids[i], ids[j]] = [ids[j], ids[i]];
            update('courses', prev => (prev || []).map(c => ids.includes(c.id) ? { ...c, pathOrder:ids.indexOf(c.id), updated:Date.now() } : c));
          };
          const doneKids = kids.filter(k => k.status === 'completed' || (totalLessons(k) > 0 && doneLessons(k) === totalLessons(k))).length;
          return (
            <div className="card path-courses" aria-label="Courses in this path">
              <div className="path-head">
                <div style={{ flex:1, fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--accent)', textTransform:'uppercase' }}>
                  Courses in this path{kids.length ? ` · ${doneKids}/${kids.length} done` : ''}
                </div>
                <button type="button" className="btn-primary" style={{ fontSize:12, padding:'6px 12px' }} onClick={() => openAdd(selected)}>+ Add course</button>
              </div>
              {kids.length === 0 && <div className="path-empty">No courses yet — add each course in this path, then modules and lessons inside each.</div>}
              <ol className="path-list">
                {kids.map((k, i) => {
                  const pct = courseProgress(k), tl = totalLessons(k), d = daysLeft(courseDueKey(k)), st = courseStamp(k, d);
                  return (
                    <li key={k.id} className="path-row">
                      <span className="path-n" style={{ background:colorHex(k.color) }}>{i + 1}</span>
                      <button type="button" className="path-main" onClick={() => setSelectedId(k.id)}>
                        <span className="path-title">{k.title}</span>
                        <span className="path-bar"><i style={{ width:`${pct}%`, background:colorHex(k.color) }}/></span>
                        <span className="path-meta">{k.status === 'completed' ? 'Finished' : `${pct}%`}{tl ? ` · ${doneLessons(k)}/${tl} lessons` : (k.modules || []).length ? ` · ${(k.modules || []).length} modules` : ' · no modules yet'}{st && k.status !== 'completed' ? ` · ${st.text}` : ''}</span>
                      </button>
                      <span className="path-ctl">
                        <button type="button" aria-label={`Move ${k.title} earlier`} disabled={i === 0} onClick={() => reorder(k.id, -1)}>↑</button>
                        <button type="button" aria-label={`Move ${k.title} later`} disabled={i === kids.length - 1} onClick={() => reorder(k.id, 1)}>↓</button>
                        <button type="button" aria-label={`Take ${k.title} out of this path`} title="Take out of this path (the course stays)"
                          onClick={() => updateCourse(k.id, { pathId:null, pathOrder:null })}>×</button>
                      </span>
                    </li>
                  );
                })}
              </ol>
              {movable.length > 0 && (
                <select className="path-move" value="" aria-label="Move an existing course into this path"
                  onChange={e => { const id = e.target.value; if (id) updateCourse(id, { pathId:selected.id, pathOrder:kids.length }); }}>
                  <option value="">Move an existing course into this path…</option>
                  {movable.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              )}
            </div>
          );
        })()}

        {timerJsx(true, selected.id)}

        {(() => {
          const cc = cardsFor(selected.id);
          const due = cc.filter(c => isCardDue(c)).length;
          const fresh = cc.filter(c => !c.srs).length;
          const nextDue = cc.filter(c => !isCardDue(c)).reduce((m, c) => Math.min(m, cardDueMs(c)), Infinity);
          const revLessons = revisionPlan(state).lessons.filter(x => x.course.id === selected.id).sort((a, b) => a.key.localeCompare(b.key));
          return (
            <div className="card fc-course-card">
              <div style={{ flex:1, minWidth:200 }}>
                <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--accent)', textTransform:'uppercase', marginBottom:4 }}>Flashcards & revision</div>
                <div style={{ fontSize:13.5, color:'var(--text-primary)' }}>
                  {cc.length === 0 ? 'No cards yet — add them per lesson, or for the whole course.'
                    : <><b>{due}</b> due now · {cc.length} card{cc.length !== 1 ? 's' : ''}{fresh ? ` (${fresh} new)` : ''}</>}
                </div>
                <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:3 }}>
                  {cc.length > 0 && !due && nextDue < Infinity && `Next review ${new Date(nextDue).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' })}. `}
                  {revLessons.length > 0 && `${revLessons.filter(x => x.key <= todayKey()).length} lesson${revLessons.filter(x => x.key <= todayKey()).length !== 1 ? 's' : ''} to revise today · next: ${revLessons.find(x => x.key > todayKey()) ? parseKey(revLessons.find(x => x.key > todayKey()).key).toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : '—'}`}
                </div>
              </div>
              <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                {due > 0 && <button type="button" className="btn-primary" onClick={() => startSession(selected.id, null, 'due')}>Study course ({due})</button>}
                {due === 0 && cc.length > 0 && <button type="button" className="cafe-icon-btn" onClick={() => startSession(selected.id, null, 'all')}>Review all anyway</button>}
                <button type="button" className="cafe-icon-btn" onClick={() => setCardsModal({ courseId:selected.id, lessonId:null })}>{cc.length ? 'Manage cards' : 'Add cards'}</button>
              </div>
            </div>
          );
        })()}

        <div style={{ display:'grid', gridTemplateColumns:isMobile?'1fr':'1fr 1fr', gap:20, alignItems:'start' }}>
          {/* Modules — built to stay usable with long courses: search, the
              current module open, completed lessons folded away, long lists
              capped, finished modules grouped. */}
          <div style={{ minWidth:0 }}>
            {(() => {
              const mods = selected.modules || [];
              const allLessons = mods.flatMap(m => m.lessons || []);
              const q = lessonQuery.trim().toLowerCase();
              const LESSON_CAP = 8;
              const toggleIn = (setter, id) => setter(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
              const finished = m => (m.lessons || []).length > 0 && (m.lessons || []).every(l => l.done);
              const lessonRow = (mod, lesson) => {
                const lc = cardsFor(selected.id, lesson.id);
                const ld = lc.filter(c => isCardDue(c)).length;
                const rk = lc.length ? null : lessonRevisionKey(lesson, selected);
                const hasNote = !!lessonNoteOf(state, selected.id, lesson.id);
                const missed = !lesson.done && lesson.planDate && lesson.planDate < todayKey() && selected.status !== 'completed';
                return (
                  <div key={lesson.id} className="lesson-row" data-lesson={lesson.id}
                    draggable={!isMobile && !q}
                    onDragStart={e => { e.stopPropagation(); e.dataTransfer.setData('text/x-lesson', lesson.id); e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('dragging'); }}
                    onDragEnd={e => e.currentTarget.classList.remove('dragging')}
                    onDragOver={e => { if ([...e.dataTransfer.types].includes('text/x-lesson')) { e.preventDefault(); e.currentTarget.classList.add('drop-before'); } }}
                    onDragLeave={e => e.currentTarget.classList.remove('drop-before')}
                    onDrop={e => { e.currentTarget.classList.remove('drop-before'); const id = e.dataTransfer.getData('text/x-lesson'); if (id && id !== lesson.id) { e.preventDefault(); moveLesson(update, selected.id, id, mod.id, { before:lesson.id }); } }}>
                    {!isMobile && !q && <span className="lesson-grip" aria-hidden="true" title="Drag to reorder">⋮⋮</span>}
                    <button type="button" className={`tick${lesson.done ? ' on' : ''}`} aria-label={`${lesson.done ? 'Untick' : 'Tick'} ${lesson.title}`}
                      onClick={() => toggleLesson(selected.id, mod.id, lesson.id)}
                      style={{ width:16, height:16, borderRadius:4, flexShrink:0, padding:0, cursor:'pointer' }}>
                      {lesson.done && <svg style={{ width:8, height:8 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                    </button>
                    <button type="button" className="lesson-title" onClick={() => setLessonModal(lesson.id)} title="Schedule, notes, flashcards"
                      style={{ color:lesson.done ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration:lesson.done ? 'line-through' : 'none' }}>
                      {lesson.title}
                      {(lesson.planDate && !lesson.done) && <span className="lesson-meta" style={{ color:missed ? 'var(--danger)' : 'var(--accent)' }}>{missed ? 'Missed · ' : ''}{fmtLessonWhen(lesson.planDate, lesson.planTime)}</span>}
                      {lesson.done && lesson.doneAt && <span className="lesson-meta">Done {fmtLessonWhen(msToDate(lesson.doneAt), msToTime(lesson.doneAt))}</span>}
                    </button>
                    {(lesson.tags || []).length > 0 && (
                      <span className="lesson-row-tags">
                        {lesson.tags.slice(0, 3).map(t => (
                          <button key={t} type="button" className="lesson-tag small" style={{ '--tag':tagColor(t) }} title={`Show lessons tagged ${t}`}
                            onClick={() => setLessonQuery(t)}>{t}</button>
                        ))}
                        {lesson.tags.length > 3 && <span className="lesson-meta">+{lesson.tags.length - 3}</span>}
                      </span>
                    )}
                    {rk && <span className="fc-rev-chip" title="Next revision, worked out automatically">{rk <= todayKey() ? 'Revise' : parseKey(rk).toLocaleDateString('en-GB',{ day:'numeric', month:'short' })}</span>}
                    <button type="button" className={`fc-lesson-btn${hasNote ? ' has' : ''}`} aria-label={`Notes for ${lesson.title}`}
                      onClick={() => openLessonNote(selected.id, lesson.id)}>{hasNote ? 'Notes' : '+ Notes'}</button>
                    <button type="button" className={`fc-lesson-btn${ld ? ' due' : ''}`} aria-label={`Flashcards for ${lesson.title}`}
                      onClick={() => setCardsModal({ courseId:selected.id, lessonId:lesson.id })}>
                      {lc.length ? (ld ? `${ld} due` : `${lc.length} card${lc.length !== 1 ? 's' : ''}`) : '+ Cards'}
                    </button>
                  </div>
                );
              };
              const moduleCard = mod => {
                const modLessons = mod.lessons || [];
                const hit = l => l.title.toLowerCase().includes(q) || (l.tags || []).some(t => t.toLowerCase().includes(q.replace(/^#/, '')));
                const matches = q ? modLessons.filter(hit) : null;
                if (q && !matches.length && !mod.title.toLowerCase().includes(q)) return null;
                const isExpanded = q ? true : expandedMods.has(mod.id);
                const modDone = modLessons.filter(l => l.done).length;
                const isAddingHere = addingLesson === mod.id;
                const fold = !q && modDone > 0 && modLessons.length > 4 && !showDoneIn.has(mod.id);
                const visible = q ? (matches.length ? matches : modLessons) : fold ? modLessons.filter(l => !l.done) : modLessons;
                const capped = !q && !showAllIn.has(mod.id) && visible.length > LESSON_CAP;
                const shown = capped ? visible.slice(0, LESSON_CAP) : visible;
                return (
                  <div key={mod.id} className="card" style={{ marginBottom:8, overflow:'hidden' }}>
                    <div role="button" tabIndex={0} aria-expanded={isExpanded}
                      onDragOver={e => { if ([...e.dataTransfer.types].includes('text/x-lesson')) { e.preventDefault(); e.currentTarget.classList.add('drop-into'); } }}
                      onDragLeave={e => e.currentTarget.classList.remove('drop-into')}
                      onDrop={e => { e.currentTarget.classList.remove('drop-into'); const id = e.dataTransfer.getData('text/x-lesson'); if (id) { e.preventDefault(); moveLesson(update, selected.id, id, mod.id); setExpandedMods(p => new Set([...p, mod.id])); } }}
                      onClick={() => toggleIn(setExpandedMods, mod.id)} onKeyDown={e => { if (e.key === 'Enter') toggleIn(setExpandedMods, mod.id); }}
                      style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', cursor:'pointer' }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width:11, height:11, color:'var(--text-secondary)', flexShrink:0, transform:isExpanded?'rotate(90deg)':'none', transition:'transform .15s' }}><polyline points="9 18 15 12 9 6"/></svg>
                      {renamingMod?.id === mod.id ? (
                        <input autoFocus aria-label="Module name" value={renamingMod.title} className="module-rename"
                          onClick={e => e.stopPropagation()}
                          onChange={e => setRenamingMod({ id:mod.id, title:e.target.value })}
                          onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenamingMod(null); }}
                          onBlur={() => {
                            const t = (renamingMod?.title || '').trim();
                            if (t && t !== mod.title) update('courses', prev => (prev || []).map(c => c.id !== selected.id ? c : { ...c, updated:Date.now(),
                              modules:(c.modules || []).map(m => m.id === mod.id ? { ...m, title:t } : m) }));
                            setRenamingMod(null);
                          }}/>
                      ) : (
                        <span style={{ flex:1, minWidth:0, fontSize:13, fontWeight:600, color:'var(--text-primary)', wordBreak:'break-word' }}>{mod.title}</span>
                      )}
                      {renamingMod?.id !== mod.id && (
                        <button type="button" className="module-rename-btn" aria-label={`Rename module ${mod.title}`} title="Rename"
                          onClick={e => { e.stopPropagation(); setRenamingMod({ id:mod.id, title:mod.title }); }}>{PENCIL_ICON}</button>
                      )}
                      <span style={{ fontSize:11, color:'var(--text-secondary)', flexShrink:0 }}>{modDone}/{modLessons.length}</span>
                      {modLessons.length>0 && (
                        <div style={{ width:36, height:4, background:'var(--fill)', borderRadius:99, overflow:'hidden', flexShrink:0 }}>
                          <div style={{ height:'100%', width:`${Math.round(modDone/modLessons.length*100)}%`, background:accent, borderRadius:99 }}/>
                        </div>
                      )}
                    </div>
                    {isExpanded && (
                      <div style={{ borderTop:'1px solid var(--border)', padding:'4px 0 6px' }}>
                        {fold && <button type="button" className="lesson-fold" onClick={() => toggleIn(setShowDoneIn, mod.id)}>✓ {modDone} completed — show</button>}
                        {shown.map(l => lessonRow(mod, l))}
                        {capped && <button type="button" className="lesson-fold" onClick={() => toggleIn(setShowAllIn, mod.id)}>Show all {visible.length} lessons</button>}
                        {!q && showAllIn.has(mod.id) && visible.length > LESSON_CAP && <button type="button" className="lesson-fold" onClick={() => toggleIn(setShowAllIn, mod.id)}>Show fewer</button>}
                        {!q && showDoneIn.has(mod.id) && modDone > 0 && modLessons.length > 4 && <button type="button" className="lesson-fold" onClick={() => toggleIn(setShowDoneIn, mod.id)}>Hide completed</button>}
                        {!q && (isAddingHere ? (
                          <div style={{ display:'flex', gap:6, padding:'4px 10px 0' }}>
                            <input autoFocus value={lessonInput} onChange={e => setLessonInput(e.target.value)} aria-label="New lesson"
                              onPaste={e => { const t = e.clipboardData?.getData('text') || ''; if (/\n/.test(t.trim())) { e.preventDefault(); addLesson(selected.id, mod.id, t); } }}
                              onKeyDown={e => { if(e.key==='Enter') addLesson(selected.id,mod.id); if(e.key==='Escape'){setAddingLesson(null);setLessonInput('');} }}
                              placeholder="Lesson name — or paste a list"
                              style={{ flex:1, minWidth:0, background:'var(--bg-surface-2)', border:'1px solid var(--accent-ring)', borderRadius:5, color:'var(--text-primary)', fontSize:13, padding:'5px 8px', outline:'none', fontFamily:'Manrope,sans-serif' }}/>
                            <button onClick={() => addLesson(selected.id,mod.id)} style={{ background:'var(--accent)', border:'none', borderRadius:5, color:'#fff', fontSize:11, padding:'4px 8px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>Add</button>
                            <button onClick={() => { setAddingLesson(null); setLessonInput(''); }} style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:5, color:'var(--text-secondary)', fontSize:11, padding:'4px 8px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>Done</button>
                          </div>
                        ) : (
                          <button onClick={e => { e.stopPropagation(); setAddingLesson(mod.id); setLessonInput(''); }}
                            style={{ background:'none', border:'none', color:'var(--text-secondary)', cursor:'pointer', fontSize:11.5, padding:'4px 14px', fontFamily:'Manrope,sans-serif' }}>+ Add lesson</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              };
              const groupFinished = !q && mods.length > 6 && mods.filter(finished).length >= 2;
              const mainMods = groupFinished ? mods.filter(m => !finished(m)) : mods;
              const doneMods = groupFinished ? mods.filter(finished) : [];
              return (
                <>
                  <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10, flexWrap:'wrap' }}>
                    <div style={{ flex:1, fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--accent)', textTransform:'uppercase' }}>
                      Modules & Lessons{allLessons.length ? ` · ${allLessons.filter(l => l.done).length}/${allLessons.length}` : ''}
                    </div>
                    {mods.length > 1 && (
                      <button type="button" className="lesson-link" onClick={() => setExpandedMods(expandedMods.size >= mods.length ? new Set() : new Set(mods.map(m => m.id)))}>
                        {expandedMods.size >= mods.length ? 'Collapse all' : 'Expand all'}
                      </button>
                    )}
                    <button type="button" className="lesson-link" onClick={() => setAddingModule(v => !v)}>+ Module</button>
                  </div>
                  {(allLessons.length > 8 || allLessons.some(l => (l.tags || []).length)) && (
                    <input type="search" value={lessonQuery} onChange={e => setLessonQuery(e.target.value)} aria-label="Find a lesson"
                      placeholder={`Find a lesson or #tag (${allLessons.length})…`} className="lesson-search"/>
                  )}

                  {addingModule && (
                    <div style={{ display:'flex', gap:6, marginBottom:10 }}>
                      <input autoFocus value={moduleInput} onChange={e => setModuleInput(e.target.value)} aria-label="New module"
                        onPaste={e => { const t = e.clipboardData?.getData('text') || ''; if (/\n/.test(t.trim())) { e.preventDefault(); addModule(selected.id, t); } }}
                        onKeyDown={e => { if(e.key==='Enter') addModule(selected.id); if(e.key==='Escape'){setAddingModule(false);setModuleInput('');} }}
                        placeholder={mods.length ? 'Next module — or paste a list' : 'First module — or paste the whole syllabus, one per line'}
                        style={{ flex:1, minWidth:0, background:'var(--bg-surface-2)', border:'1px solid var(--accent-ring)', borderRadius:6, color:'var(--text-primary)', fontSize:13, padding:'5px 9px', outline:'none', fontFamily:'Manrope,sans-serif' }}/>
                      <button onClick={() => addModule(selected.id)} style={{ background:'var(--accent)', border:'none', borderRadius:6, color:'#fff', fontSize:11, padding:'5px 10px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>Add</button>
                      <button onClick={() => { setAddingModule(false); setModuleInput(''); }} style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:6, color:'var(--text-secondary)', fontSize:11, padding:'5px 10px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>Done</button>
                    </div>
                  )}
                  {addingModule && mods.length > 0 && (
                    <div style={{ fontSize:11.5, color:'var(--text-muted)', margin:'-4px 0 10px' }}>Then open a module and use “+ Add lesson” — you can paste a list of lessons there too.</div>
                  )}

                  {mods.length===0 && !addingModule && (
                    isPath(selected)
                      ? <div className="course-empty-mods"><div>Modules and lessons live inside each course in the path, above. Use “+ Module” only for anything that belongs to the path as a whole.</div></div>
                      : <div className="course-empty-mods">
                          <div>No modules yet — break the course into modules, then add lessons to each.</div>
                          <button type="button" className="btn-primary" onClick={() => { setAddingModule(true); setModuleInput(''); }}>+ Add modules</button>
                        </div>
                  )}
                  {q && !mods.some(m => m.title.toLowerCase().includes(q) || (m.lessons || []).some(l => l.title.toLowerCase().includes(q) || (l.tags || []).some(t => t.toLowerCase().includes(q.replace(/^#/, ''))))) && (
                    <div style={{ color:'var(--text-muted)', fontSize:13, padding:'8px 0' }}>No lessons match “{lessonQuery}”.</div>
                  )}

                  <div className={mods.length > 6 ? 'module-scroll scrollbar' : undefined}>
                    {mainMods.map(moduleCard)}
                    {doneMods.length > 0 && (
                      <>
                        <button type="button" className="lesson-fold" style={{ padding:'6px 2px' }} onClick={() => setShowFinishedMods(v => !v)}>
                          ✓ {doneMods.length} finished module{doneMods.length !== 1 ? 's' : ''} — {showFinishedMods ? 'hide' : 'show'}
                        </button>
                        {showFinishedMods && doneMods.map(moduleCard)}
                      </>
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          {/* Assignments */}
          <div>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
              <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--warning)', textTransform:'uppercase' }}>Assignments</div>
              <button onClick={() => { setShowAddAssign(v => !v); setAssignForm({}); }}
                style={{ background:'none', border:'none', color:'var(--warning)', cursor:'pointer', fontSize:12, fontFamily:'Manrope,sans-serif', padding:0 }}>+ Add</button>
            </div>

            {showAddAssign && (
              <div className="card" style={{ padding:'12px 14px', marginBottom:10 }}>
                <input autoFocus value={assignForm.title||''} onChange={e => setAssignForm(f => ({ ...f, title:e.target.value }))}
                  placeholder="Assignment title *"
                  style={{ ...inp, marginBottom:8, fontSize:12 }}/>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:10 }}>
                  <div>
                    <div style={{ fontSize:10, color:'var(--text-secondary)', marginBottom:3 }}>{(assignForm.repeat || 'none') === 'none' ? 'Due date' : 'First due / starts'}</div>
                    <DateField value={assignForm.due||''} onChange={k => setAssignForm(f => ({ ...f, due:k }))} placeholder="Pick a date" ariaLabel="Due date"/>
                  </div>
                  <div>
                    <div style={{ fontSize:10, color:'var(--text-secondary)', marginBottom:3 }}>Weight (%)</div>
                    <input type="number" value={assignForm.weight||''} onChange={e => setAssignForm(f => ({ ...f, weight:e.target.value }))} placeholder="e.g. 20" style={{ ...inp, fontSize:12 }}/>
                  </div>
                </div>
                {(() => {
                  const repeat = assignForm.repeat || 'none';
                  const until = assignForm.until || (selected.endDate ? 'end' : 'count');
                  const dates = repeat !== 'none' && assignForm.due ? repeatDates(assignForm.due, repeat, until, assignForm.count || 4, selected.endDate, assignForm.days) : [];
                  const pickedDays = assignForm.days || [];
                  const fmt = k => parseKey(k).toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' });
                  /* "end of week 1" of the course: six days after it starts */
                  const weekEnd = selected.startDate ? addDaysKey(selected.startDate, 6) : null;
                  return (
                    <div style={{ marginBottom:10 }}>
                      <div style={{ display:'grid', gridTemplateColumns:repeat === 'none' ? '1fr' : '1fr 1fr', gap:8 }}>
                        <div>
                          <div style={{ fontSize:10, color:'var(--text-secondary)', marginBottom:3 }}>Repeat</div>
                          <select aria-label="Repeat" value={repeat} style={{ ...inp, fontSize:12 }}
                            onChange={e => {
                              const r = e.target.value;
                              setAssignForm(f => {
                                if (r === 'days') {
                                  /* starts from the course start (or today, if it's already underway) */
                                  const start = f.due || [selected.startDate, todayKey()].filter(Boolean).sort().pop();
                                  return { ...f, repeat:r, due:start, days:f.days?.length ? f.days : [parseKey(start).getDay()] };
                                }
                                return { ...f, repeat:r, due:f.due || (r !== 'none' && r !== 'daily' && weekEnd ? weekEnd : f.due) };
                              });
                            }}>
                            {REPEAT_OPTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                          </select>
                        </div>
                        {repeat !== 'none' && (
                          <div>
                            <div style={{ fontSize:10, color:'var(--text-secondary)', marginBottom:3 }}>Until</div>
                            <div style={{ display:'flex', gap:6 }}>
                              <select aria-label="Repeat until" value={until} style={{ ...inp, fontSize:12, flex:1, minWidth:0 }} onChange={e => setAssignForm(f => ({ ...f, until:e.target.value }))}>
                                {selected.endDate && <option value="end">Course ends</option>}
                                <option value="count">Number of times</option>
                              </select>
                              {until === 'count' && <input type="number" aria-label="Times" min={1} max={MAX_REPEATS} value={assignForm.count ?? 4}
                                onChange={e => setAssignForm(f => ({ ...f, count:e.target.value }))} style={{ ...inp, fontSize:12, width:60, flex:'none' }}/>}
                            </div>
                          </div>
                        )}
                      </div>
                      {repeat === 'days' && (
                        <div className="weekday-pick" role="group" aria-label="Repeat on">
                          {WEEKDAYS.map(w => {
                            const on = pickedDays.includes(w.d);
                            return (
                              <button key={w.d} type="button" aria-pressed={on} className={`weekday-btn${on ? ' on' : ''}`}
                                onClick={() => setAssignForm(f => { const cur = f.days || []; const next = on ? cur.filter(x => x !== w.d) : [...cur, w.d]; return { ...f, days:next.length ? next : cur }; })}>
                                {w.s}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {repeat !== 'none' && (
                        <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:6, lineHeight:1.5 }} aria-live="polite">
                          {!assignForm.due ? 'Pick the first due date — the rest follow from it.'
                            : <>{dates.length} assignment{dates.length !== 1 ? 's' : ''}: {fmt(dates[0])}{dates.length > 1 ? ` → ${fmt(dates[dates.length - 1])}` : ''}
                                {until === 'end' && selected.endDate ? ' (until the course ends)' : ''}</>}
                          {weekEnd && assignForm.due !== weekEnd && repeat !== 'daily' && repeat !== 'days' && (
                            <> · <button type="button" className="lesson-link" style={{ fontSize:11.5 }} onClick={() => setAssignForm(f => ({ ...f, due:weekEnd }))}>Start at the end of week 1</button></>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div style={{ display:'flex', gap:6 }}>
                  <button onClick={() => addAssignment(selected.id)} style={{ background:'var(--accent)', border:'none', borderRadius:6, color:'#fff', fontSize:11, padding:'5px 12px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>
                    {(assignForm.repeat || 'none') !== 'none' && assignForm.due ? 'Add series' : 'Save'}
                  </button>
                  <button onClick={() => { setShowAddAssign(false); setAssignForm({}); }} style={{ background:'var(--fill)', border:'1px solid var(--border)', borderRadius:6, color:'var(--text-secondary)', fontSize:11, padding:'5px 12px', cursor:'pointer', fontFamily:'Manrope,sans-serif' }}>Cancel</button>
                </div>
              </div>
            )}

            {upcoming.length===0 && revAssigns.length===0 && !showAddAssign && (
              <div style={{ color:'var(--text-muted)', fontSize:13, padding:'12px 0' }}>No upcoming assignments.</div>
            )}

            {(() => {
              /* A series shows only its next occurrence unless opened. */
              const seen = new Set();
              const rows = upcoming.filter(a => {
                if (!a.seriesId || openSeries.has(a.seriesId)) return true;
                if (seen.has(a.seriesId)) return false;
                seen.add(a.seriesId); return true;
              });
              const delAsk = a => {
                const rest = a.seriesId ? upcoming.filter(x => x.seriesId === a.seriesId) : [];
                return (
                  <div className="assign-del" role="group" aria-label="Delete assignment">
                    <button type="button" className="fc-mini" style={{ color:'var(--danger)' }} onClick={() => deleteAssignments(selected.id, [a.id])}>Delete this one</button>
                    {rest.length > 1 && <button type="button" className="fc-mini" style={{ color:'var(--danger)' }} onClick={() => deleteAssignments(selected.id, rest.map(x => x.id))}>Delete all {rest.length} upcoming</button>}
                    <button type="button" className="fc-mini" onClick={() => setAssignDelAsk(null)}>Keep</button>
                  </div>
                );
              };
              /* Revision comes in as assignments on its own: each lesson's next
                 revision on the day it's due, and the course's flashcards on
                 their next review. Ticking one marks it revised and the next
                 one takes its place. Revisions more than a week out wait
                 behind "show". */
              const soon = addDaysKey(todayKey(), 7);
              const revShown = allRevisions ? revAssigns : revAssigns.filter(r => r.kind === 'cards' || r.due <= soon);
              const revLater = revAssigns.length - revShown.length;
              const dueTxt = k => parseKey(k).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
              const revRow = r => {
                const isOver = r.due < todayKey(), isToday = r.due === todayKey();
                const when = <span style={{ fontSize:11, color:isOver?'var(--danger)':isToday?'var(--warning)':'var(--text-secondary)', display:'inline-flex', alignItems:'center', gap:4 }}>{isOver && CAFE_ALERT}{isToday ? 'Today' : dueTxt(r.due)}</span>;
                if (r.kind === 'cards') return (
                  <div key={r.id} className="card assign-rev" style={{ padding:'10px 14px', marginBottom:8 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <span aria-hidden="true" style={{ width:15, flexShrink:0, textAlign:'center', fontSize:12, color:'var(--accent)' }}>◆</span>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div className="assign-title" style={{ cursor:'default' }}>{r.title}</div>
                        <div style={{ display:'flex', gap:8, marginTop:3, flexWrap:'wrap', alignItems:'center' }}>{when}<span className="assign-series">Revision</span></div>
                      </div>
                      <button type="button" className="fc-mini" onClick={() => startSession(selected.id, null, r.n > 0 ? 'due' : 'all')}>{r.n > 0 ? 'Study' : 'Review'}</button>
                    </div>
                  </div>
                );
                return (
                  <div key={r.id} className="card assign-rev" style={{ padding:'10px 14px', marginBottom:8 }}>
                    <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
                      <span className="tick" role="checkbox" aria-checked="false" aria-label={`Mark ${r.lesson.title} revised`} tabIndex={0}
                        onClick={() => markLessonRevised(update, selected.id, r.lesson.id)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); markLessonRevised(update, selected.id, r.lesson.id); } }}
                        style={{ width:15, height:15, borderRadius:4, flexShrink:0, cursor:'pointer', marginTop:2 }}/>
                      <div style={{ flex:1, minWidth:0 }}>
                        <button type="button" className="assign-title" aria-label={`Open ${r.lesson.title}`} title="Open this lesson" onClick={() => openRevLesson(r)}>{r.title}</button>
                        <div style={{ display:'flex', gap:8, marginTop:3, flexWrap:'wrap', alignItems:'center' }}>
                          {when}
                          <span className="assign-series" title="Revised on a spreading schedule: 1, 3, 7, 14 and 30 days apart">Revision {r.n} of {LESSON_REVISE_DAYS.length}</span>
                          {r.mod?.title && <span style={{ fontSize:11, color:'var(--text-muted)' }}>{r.mod.title}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              };
              const all = [...rows.map(a => ({ a, due:a.due || '9999' })), ...revShown.map(r => ({ r, due:r.due }))]
                .sort((x, y) => x.due.localeCompare(y.due) || (x.r ? 1 : 0) - (y.r ? 1 : 0));
              return (<>{all.map(({ a, r }) => r ? revRow(r) : (() => {
                const isOver = a.due && a.due < todayKey();
                const more = a.seriesId && !openSeries.has(a.seriesId) ? upcoming.filter(x => x.seriesId === a.seriesId).length - 1 : 0;
                return (
                  <div key={a.id} className="card" style={{ padding:'10px 14px', marginBottom:8 }}>
                    <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
                      <span className="tick" role="checkbox" aria-checked="false" aria-label={`Mark ${a.title} done`} tabIndex={0}
                        onClick={() => toggleAssign(selected.id,a.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleAssign(selected.id, a.id); } }}
                        style={{ width:15, height:15, borderRadius:4, flexShrink:0, cursor:'pointer', marginTop:2 }}/>
                      <div style={{ flex:1, minWidth:0 }}>
                        <button type="button" className="assign-title" aria-label={`Edit ${a.title}`} onClick={() => setEditAssign(a.id)}>
                          {a.title}{PENCIL_ICON}
                        </button>
                        <div style={{ display:'flex', gap:8, marginTop:3, flexWrap:'wrap', alignItems:'center' }}>
                          {a.due && <span style={{ fontSize:11, color:isOver?'var(--danger)':'var(--text-secondary)', display:'inline-flex', alignItems:'center', gap:4 }}>{isOver && CAFE_ALERT}{new Date(a.due+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span>}
                          {a.weight && <span style={{ fontSize:11, color:'var(--text-muted)' }}>{a.weight}% weight</span>}
                          {a.seriesId && <span className="assign-series">↻ {a.seriesN} of {a.seriesTotal}</span>}
                          {more > 0 && <button type="button" className="lesson-link" style={{ fontSize:11 }} onClick={() => setOpenSeries(p => new Set([...p, a.seriesId]))}>+{more} more</button>}
                          {a.seriesId && openSeries.has(a.seriesId) && upcoming.find(x => x.seriesId === a.seriesId)?.id === a.id && (
                            <button type="button" className="lesson-link" style={{ fontSize:11 }} onClick={() => setOpenSeries(p => { const n = new Set(p); n.delete(a.seriesId); return n; })}>Show next only</button>
                          )}
                        </div>
                      </div>
                      <button type="button" className="del-btn" aria-label={`Delete ${a.title}`} onClick={() => setAssignDelAsk(assignDelAsk === a.id ? null : a.id)}
                        style={{ background:'none', border:'none', color:'var(--text-muted)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'0 2px' }}>×</button>
                    </div>
                    {assignDelAsk === a.id && delAsk(a)}
                  </div>
                );
              })())}
              {(revLater > 0 || (allRevisions && revAssigns.some(r => r.kind !== 'cards' && r.due > soon))) && (
                <button type="button" className="lesson-link" style={{ fontSize:11.5 }} onClick={() => setAllRevisions(v => !v)}>
                  {allRevisions ? 'Hide revisions more than a week away' : `+${revLater} revision${revLater !== 1 ? 's' : ''} later — show`}
                </button>
              )}
              </>);
            })()}

            {doneAssigns.length>0 && (
              <div style={{ marginTop:16 }}>
                <div style={{ fontSize:10, fontWeight:700, letterSpacing:'.07em', color:'var(--text-secondary)', textTransform:'uppercase', marginBottom:8 }}>Completed</div>
                {doneAssigns.map(a => (
                  <div key={a.id} className="card" style={{ padding:'8px 14px', marginBottom:6, display:'flex', alignItems:'center', gap:10 }}>
                    <span className="tick on" onClick={() => toggleAssign(selected.id,a.id)} style={{ width:15, height:15, borderRadius:4, flexShrink:0, cursor:'pointer' }}>
                      <svg style={{ width:8, height:8 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                    </span>
                    <button type="button" className="assign-title done" aria-label={`Edit ${a.title}`} onClick={() => setEditAssign(a.id)}>
                      {a.title}{PENCIL_ICON}
                    </button>
                    <input value={a.grade||''} onChange={e => setGrade(selected.id,a.id,e.target.value)}
                      placeholder="Grade"
                      style={{ width:58, background:'var(--bg-surface-2)', border:'1px solid var(--border)', borderRadius:5, color:'var(--success)', fontSize:11, padding:'3px 7px', outline:'none', fontFamily:'Manrope,sans-serif', fontWeight:600, textAlign:'center' }}/>
                    <button type="button" aria-label={`Delete ${a.title}`} onClick={() => { if (confirm(`Delete "${a.title}"?`)) deleteAssignments(selected.id, [a.id]); }}
                      style={{ background:'none', border:'none', color:'var(--text-muted)', cursor:'pointer', fontSize:16, lineHeight:1, padding:'0 2px' }}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Course notes */}
        <div style={{ marginTop:24 }}>
          <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--text-secondary)', textTransform:'uppercase', marginBottom:10 }}>Course Notes</div>
          <div className="card" style={{ padding:2 }}>
            <textarea value={selected.notes||''} onChange={e => updateCourse(selected.id,{notes:e.target.value})}
              placeholder="Notes, resources, links…"
              style={{ width:'100%', boxSizing:'border-box', minHeight:90, background:'transparent', border:'none', color:'var(--text-primary)', fontSize:13, padding:'12px 15px', outline:'none', fontFamily:'Manrope,sans-serif', lineHeight:1.6, resize:'vertical' }}/>
          </div>
        </div>

        {/* Course materials: link and/or PDFs */}
        <div style={{ marginTop:24 }}>
          <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.08em', color:'var(--text-secondary)', textTransform:'uppercase', marginBottom:10 }}>Course material</div>
          <div className="card" style={{ padding:'12px 14px', display:'flex', flexDirection:'column', gap:10 }}>
            {safeTypedUrl(selected.url) ? (
              <a href={safeTypedUrl(selected.url)} target="_blank" rel="noopener noreferrer" className="course-file-row" style={{ textDecoration:'none' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" style={{ width:14, height:14, flexShrink:0, color:'var(--accent)' }} aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                <span style={{ flex:1, minWidth:0, fontSize:12.5, fontWeight:600, color:'var(--accent)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>Open course link</span>
                <span style={{ fontSize:10.5, color:'var(--text-muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'45%' }}>{safeTypedUrl(selected.url).replace(/^https?:\/\//, '')}</span>
              </a>
            ) : (
              <button type="button" className="fc-mini" style={{ alignSelf:'flex-start' }} onClick={() => openEdit(selected)}>+ Add link</button>
            )}
            <CourseFiles files={selected.files || []}
              onAdd={rec => updateCourse(selected.id, { files:[...((courses.find(c => c.id === selected.id) || {}).files || []), rec] })}
              onRemove={rec => {
                if (!confirm(`Remove ${rec.name} from this course?`)) return;
                update('courses', prev => (prev || []).map(c => c.id !== selected.id ? c : { ...c, files:(c.files || []).filter(f => f.id !== rec.id), updated:Date.now() }));
                Files.remove(rec.key);
              }}/>
          </div>
        </div>
      </div>
    );
  }

  /* ── Home: course grid ── */
  /* Active and underway first, then not started yet, then past their end date
     (reschedule), then paused; days left decides within each group. */
  const courseRank = c => (c.status || 'active') === 'paused' ? 3
    : ({ underway:0, upcoming:1, overdue:2 })[coursePhase(c)] ?? 0;
  /* courses inside a path are shown in the path, not on their own */
  const topLevel = c => !parentOf(c);
  const active = courses
    .filter(c => c.status !== 'completed')
    .sort((a, b) => {
      const ra = courseRank(a), rb = courseRank(b);
      if (ra !== rb) return ra - rb;
      const da = daysLeft(courseDueKey(a)), db = daysLeft(courseDueKey(b));
      if (da === null && db === null) return 0;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  const completed = courses.filter(c => c.status === 'completed' && topLevel(c));

  const today       = todayKey();
  const weekAhead   = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return fmtKey(d); })();
  const openAssigns = active.flatMap(c => (c.assignments || []).filter(a => !a.done && a.due).map(a => ({ a, c })));
  const upNext      = [...openAssigns].sort((x, y) => x.a.due.localeCompare(y.a.due)).slice(0, 4);
  const dueSoon     = openAssigns.filter(x => x.a.due <= weekAhead).length;
  const lessonsDone = courses.reduce((s, c) => s + ownLessons(c).filter(l => l.done).length, 0);
  const showBoard   = cafe.showUpNext && courses.length > 0;
  const revDueNow   = revisionDue(state);
  const hasRevision = revDueNow.courses.length + revDueNow.lessons.length + plannedLessons(state, today).length > 0;
  const gridCols    = isMobile ? '1fr' : 'repeat(auto-fill,minmax(290px,1fr))';

  /* Courses actually underway live on their own bookshelf, off the desk, in the
     order you set (most important first). New ones join at the end. */
  const underway = active.filter(c => topLevel(c) && (c.status || 'active') === 'active' && coursePhase(c) === 'underway');
  const useShelf = underway.length >= 1;
  const shelf = useShelf ? [...underway].sort((a, b) => {
    const ia = Number.isFinite(a.importance) ? a.importance : Infinity, ib = Number.isFinite(b.importance) ? b.importance : Infinity;
    return ia !== ib ? ia - ib : underway.indexOf(a) - underway.indexOf(b);
  }) : [];
  /* The desk (coming up, on hold, needing a reschedule) goes purely by days
     left, fewest first — no dates last, then by start date and name. */
  const desk = active.filter(c => topLevel(c) && !underway.includes(c)).sort((a, b) => {
    const da = daysLeft(courseDueKey(a)), db = daysLeft(courseDueKey(b));
    if (da !== db) return da === null ? 1 : db === null ? -1 : da - db;
    return (a.startDate || '9999').localeCompare(b.startDate || '9999') || (a.title || '').localeCompare(b.title || '');
  });
  const setShelfOrder = ids => {
    const pos = new Map(ids.map((id, i) => [id, i]));
    update('courses', prev => (prev || []).map(c => pos.has(c.id) && c.importance !== pos.get(c.id) ? { ...c, importance:pos.get(c.id), updated:Date.now() } : c));
  };
  const moveOnShelf = (id, dir) => {
    const ids = shelf.map(c => c.id); const i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setShelfOrder(ids);
    /* keep the moved book in view on a narrow shelf */
    setTimeout(() => { try { document.querySelector(`[data-book="${CSS.escape(id)}"]`)?.scrollIntoView({ block:'nearest', inline:'nearest', behavior:'smooth' }); } catch {} }, 60);
  };
  const dropOnShelf = (dragId, targetId) => {
    if (!dragId || dragId === targetId) return;
    const ids = shelf.map(c => c.id).filter(x => x !== dragId);
    const at = ids.indexOf(targetId);
    if (at < 0) return;
    ids.splice(at, 0, dragId);
    setShelfOrder(ids);
  };
  const focusLine = c => {
    const ids = treeIds(c);
    const total = ids.reduce((s, id) => s + courseStudySecs(id), 0), week = ids.reduce((s, id) => s + courseWeekSecsOf(state, pom, id), 0);
    return (
      <div className="course-focus" title="Focus time from Study timer sessions">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M9.5 2.5h5"/></svg>
        {total > 0
          ? <span><b>{fmtStudy(total)}</b> focus{week > 0 ? <> · <b>{fmtStudy(week)}</b> this week</> : ' · none this week'}</span>
          : <span>No focus time yet</span>}
      </div>
    );
  };

  /* On the desk cards (coming up / on hold — the ones you'll pick from next):
     what the course is made of — a link (opens in a new tab), PDFs — and its
     description. The bookshelf cards stay compact. */
  const courseMaterial = c => {
    const url = safeTypedUrl(c.url);
    const pdfs = (c.files || []).length;
    if (!url && !pdfs) return null;
    let host = '';
    try { host = url ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch {}
    return (
      <div className="course-mat" onClick={e => e.stopPropagation()}>
        {url && (
          <a className="course-mat-chip link" href={url} target="_blank" rel="noopener noreferrer" title={`Open ${url}`} aria-label={`Course link: ${host || url} (opens in a new tab)`}>
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>{host || 'Link'}</span>
          </a>
        )}
        {pdfs > 0 && (
          <button type="button" className="course-mat-chip pdf" title={(c.files || []).map(f => f.name).join('\n')} onClick={() => setSelectedId(c.id)}
            aria-label={`${pdfs} PDF${pdfs !== 1 ? 's' : ''} — open the course`}>
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
            <span>{pdfs === 1 ? 'PDF' : `${pdfs} PDFs`}</span>
          </button>
        )}
      </div>
    );
  };
  const courseDesc = c => (c.description || '').trim()
    ? <div className="course-desc" title={c.description.trim()}>{c.description.trim()}</div> : null;

  const courseCard = c => {
    const done = c.status === 'completed';
    const pct  = courseProgress(c);
    const days = daysLeft(courseDueKey(c));
    const acc  = colorHex(c.color);
    const si   = effectiveStatusInfo(c);
    const tl   = totalLessons(c);
    const stamp = done ? { text:'Finished', color:'var(--success)' } : courseStamp(c, days);
    return (
      <div key={c.id} className={`card cafe-course${done ? ' done' : ''}`} onClick={() => setSelectedId(c.id)}>
        <span className="cafe-spine" style={{ background:acc }}/>
        <div style={{ display:'flex', alignItems:'flex-start', gap:12, marginBottom:14 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,serif', fontWeight:600, fontSize:16, lineHeight:1.25, color:'var(--text-primary)', wordBreak:'break-word' }}>{c.title}</div>
            {(c.instructor || c.platform) && (
              <div style={{ fontSize:11.5, color:'var(--text-secondary)', marginTop:3 }}>{[c.instructor, c.platform].filter(Boolean).join(' · ')}</div>
            )}
          </div>
          {!done && (
            <span style={{ fontSize:10.5, color:si.color, background:si.bg, borderRadius:5, padding:'2px 8px', fontWeight:600, flexShrink:0 }}>{si.label}</span>
          )}
        </div>
        {courseDesc(c)}
        {courseMaterial(c)}
        <div style={{ height:6, background:'var(--fill)', borderRadius:99, overflow:'hidden', marginBottom:10 }}>
          <div style={{ height:'100%', width:`${pct}%`, background:`linear-gradient(90deg,${acc}aa,${acc})`, borderRadius:99, transition:'width .4s var(--ease)' }}/>
        </div>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:11.5, color:'var(--text-secondary)' }}>
            <b style={{ color:'var(--text-primary)', fontWeight:700 }}>{pct}%</b>
            {tl > 0 && ` · ${doneLessons(c)}/${tl} lessons`}
          </span>
          {stamp && <span className="cafe-stamp" style={{ color:stamp.color }}>{stamp.text}</span>}
        </div>
        {!done && days !== null && days < 0 && (
          <button type="button" className="course-complete card-complete" aria-label={`Mark ${c.title} completed`}
            onClick={e => { e.stopPropagation(); completeCourse(c); }}>✓ Mark completed</button>
        )}
        {focusLine(c)}
        {done && (() => {
          const ids = treeIds(c), n = revDueNow.lessons.filter(x => ids.includes(x.course.id)).length;
          return n > 0 && <div className="card-revise">{n} lesson{n !== 1 ? 's' : ''} to revise</div>;
        })()}
        {(() => {
          const cc = treeIds(c).flatMap(id => cardsFor(id)); const due = cc.filter(x => isCardDue(x)).length;
          return cc.length > 0 && (
            <div style={{ marginTop:4, fontSize:11.5, color:due ? 'var(--warning)' : 'var(--text-secondary)' }}>
              {due ? <><b style={{ fontWeight:700 }}>{due}</b> card{due !== 1 ? 's' : ''} due</> : `${cc.length} cards · all caught up`}
            </div>
          );
        })()}
      </div>
    );
  };

  const bookCard = (c, idx) => {
    const pct  = courseProgress(c);
    const days = daysLeft(courseDueKey(c));
    const acc  = colorHex(c.color);
    const tl   = totalLessons(c);
    const due  = treeIds(c).flatMap(id => cardsFor(id)).filter(x => isCardDue(x)).length;
    const stamp = courseStamp(c, days);
    return (
      <div key={c.id} data-book={c.id} className="card cafe-course cafe-book" role="listitem" draggable={!isMobile}
        style={{ '--book':acc }}
        onClick={() => setSelectedId(c.id)}
        onDragStart={e => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('dragging'); }}
        onDragEnd={e => e.currentTarget.classList.remove('dragging')}
        onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; e.currentTarget.classList.add('drop'); }}
        onDragLeave={e => e.currentTarget.classList.remove('drop')}
        onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('drop'); dropOnShelf(e.dataTransfer.getData('text/plain'), c.id); }}>
        <span className="cafe-spine" style={{ background:acc }}/>
        {shelf.length > 1 && <div className="cafe-book-rank" title="Importance — 1 is most important">No. {idx + 1}</div>}
        <div style={{ fontFamily:'Fraunces,serif', fontWeight:600, fontSize:16.5, lineHeight:1.22, color:'var(--text-primary)', wordBreak:'break-word', marginBottom:4 }}>{c.title}</div>
        {(c.instructor || c.platform) && (
          <div style={{ fontSize:11, color:'var(--text-secondary)', marginBottom:8 }}>{[c.instructor, c.platform].filter(Boolean).join(' · ')}</div>
        )}
        <div style={{ flex:1 }}/>
        <div style={{ height:5, background:'var(--fill)', borderRadius:99, overflow:'hidden', margin:'10px 0 8px' }}>
          <div style={{ height:'100%', width:`${pct}%`, background:acc, borderRadius:99 }}/>
        </div>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:6, fontSize:11.5, color:'var(--text-secondary)' }}>
          <span><b style={{ color:'var(--text-primary)' }}>{pct}%</b>{tl > 0 && ` · ${doneLessons(c)}/${tl}`}</span>
          {stamp && <span className="cafe-stamp" style={{ color:stamp.color }}>{stamp.text}</span>}
        </div>
        {focusLine(c)}
        {due > 0 && <div style={{ marginTop:3, fontSize:11.5, color:'var(--warning)' }}><b>{due}</b> card{due !== 1 ? 's' : ''} due</div>}
        {shelf.length > 1 && <div className="cafe-book-move" onClick={e => e.stopPropagation()}>
          <button type="button" aria-label={`Move ${c.title} up in importance`} disabled={idx === 0} onClick={() => moveOnShelf(c.id, -1)}>‹</button>
          <span>{idx === 0 ? 'Most important' : 'Importance'}</span>
          <button type="button" aria-label={`Move ${c.title} down in importance`} disabled={idx === shelf.length - 1} onClick={() => moveOnShelf(c.id, 1)}>›</button>
        </div>}
      </div>
    );
  };

  const boardJsx = !showBoard ? null : (
    <div className="cafe-board">
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:8, marginBottom:6 }}>
        <div style={{ fontFamily:'Fraunces,serif', fontSize:18, fontWeight:600 }}>Up next</div>
        <div style={{ fontSize:10, letterSpacing:'.14em', textTransform:'uppercase', opacity:.6 }}>Today's menu</div>
      </div>
      {upNext.length === 0 && !hasRevision ? (
        <div style={{ fontSize:13, opacity:.75, padding:'8px 0 4px' }}>Nothing due — enjoy your coffee ☕</div>
      ) : upNext.map(({ a, c }) => {
        const over    = a.due < today;
        const isToday = a.due === today;
        return (
          <div key={`${c.id}-${a.id}`} className="cafe-board-row" onClick={() => setSelectedId(c.id)}>
            <span style={{ flexShrink:0 }}>{c.emoji || '📚'}</span>
            <span className="cafe-board-title" style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.title}</span>
            <span className="cafe-board-leader"/>
            <span style={{ flexShrink:0, fontSize:12, color:over ? '#f4a28c' : isToday ? '#f3cf7a' : 'rgba(243,239,230,.8)' }}>
              {over ? 'Overdue' : isToday ? 'Today' : new Date(a.due + 'T00:00:00').toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' })}
            </span>
          </div>
        );
      })}
      <RevisionBoardRows state={state} update={update} max={5}
        onStudyCourse={id => { setSelectedId(id); startSession(id, null, 'due'); }}
        onOpenCourse={(id, lid) => { setSelectedId(id); if (lid) setLessonModal(lid); }}/>
    </div>
  );

  const stats = [
    { n:underway.length, label:'Underway' },   /* matches the 'Currently studying' shelf */
    { n:lessonsDone,   label:'Lessons done' },
    { n:dueSoon,       label:'Due this week' },
    { n:revDueNow.courses.reduce((s, x) => s + x.n, 0) + revDueNow.lessons.length, label:'To revise' },
  ];

  return shell(
    <div style={{ maxWidth:1120, margin:'0 auto' }}>
      <CafeHero isMobile={isMobile}
        eyebrow={<GreetingEyebrow state={state} update={update} isMobile={isMobile}/>}
        title="Student Hub"
        subtitle="Pull up a chair — your courses, lessons and deadlines."
        actions={<>
          <AmbienceButton/>
          <button type="button" className={cafeSecondaryCls(cafeUI)} onClick={() => update('ui', { ...state.ui, view:'ink' })} title="Write with Apple Pencil beside a video (beta)">
            Handwriting lab
          </button>
          <button onClick={openAdd} className="btn-primary" style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width:13, height:13 }} aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Add course
          </button>
        </>}/>

      {courses.length === 0 ? (
        <div className="cafe-top no-board">
          <div className="card" style={{ textAlign:'center', padding:'48px 20px' }}>
            <div style={{ fontSize:44, marginBottom:10 }}>☕</div>
            <div style={{ fontFamily:'Fraunces,serif', fontSize:19, fontWeight:600, color:'var(--text-primary)', marginBottom:6 }}>Your table's free</div>
            <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:20 }}>Add a course to start tracking lessons, assignments and deadlines.</div>
            <button onClick={openAdd} className="btn-primary">Add first course</button>
          </div>
          {timerJsx(false)}
        </div>
      ) : (
        <div className={`cafe-top${showBoard ? '' : ' no-board'}`}>
          <div className="cafe-stats">
            {stats.map(s => (
              <div key={s.label} className="card cafe-stat">
                <span style={{ fontFamily:'Fraunces,serif', fontSize:22, fontWeight:600, color:'var(--text-primary)', lineHeight:1.1 }}>{s.n}</span>
                <span style={{ fontSize:10.5, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--text-secondary)' }}>{s.label}</span>
              </div>
            ))}
          </div>
          {boardJsx}
          {timerJsx(false)}
        </div>
      )}

      {courses.length > 0 && <WeeklyStudyCard state={state} update={update} pom={pom}/>}

      {useShelf && (
        <>
          <ShelfLabel action={shelf.length > 1 ? <span className="cafe-shelf-hint">{isMobile ? 'Use ‹ › to reorder' : 'Drag to reorder by importance'}</span> : null}>
            Currently studying · {shelf.length}
          </ShelfLabel>
          <div className="cafe-bookcase">
            <div className="cafe-bookshelf scrollbar" role="list" aria-label="Courses underway, most important first">
              {shelf.map(bookCard)}
            </div>
            <div className="cafe-plank" aria-hidden="true"/>
          </div>
        </>
      )}

      {desk.length > 0 && (
        <>
          <ShelfLabel>{useShelf ? 'On the desk — coming up & on hold' : 'On the desk'}</ShelfLabel>
          <div style={{ display:'grid', gridTemplateColumns:gridCols, gap:14, marginBottom:30 }}>
            {desk.map(courseCard)}
          </div>
        </>
      )}

      {completed.length > 0 && (
        <>
          <ShelfLabel>Finished — back on the shelf</ShelfLabel>
          <div style={{ display:'grid', gridTemplateColumns:gridCols, gap:12 }}>
            {completed.map(courseCard)}
          </div>
        </>
      )}
    </div>
  );
}

/* ── App ── */
/* The app redraws for things most pages don't show: the focus timer's every
   second, "Saving…/Synced", a notice. These pages skip those and redraw only
   when something they use changed. `day` and
   `minute` are passed so "Today"/"Overdue" and anything that goes by the time
   of day still move on by themselves. A running timer is the same timer whatever its seconds —
   everything reads the time left from endsAt. */
const samePom = (a, b) => a === b || (!!a && !!b && !!a.endsAt && !a.paused && !a.awaitingStart
  && Object.keys({ ...a, ...b }).every(k => k === 'remaining' || a[k] === b[k]));
const redrawsFor = (C, ...keys) => React.memo(C, (a, b) => keys.every(k => k === 'pom' ? samePom(a.pom, b.pom) : a[k] === b[k]));
const VIEWS = {
  today:TodayView, student:StudentView, admin:AdminView,
  notes:redrawsFor(NotesView, 'state', 'isMobile', 'fullView', 'day', 'minute'),
  tasks:redrawsFor(TasksView, 'state', 'isMobile', 'pom', 'day', 'minute'),
  journal:redrawsFor(JournalView, 'state', 'isMobile', 'day', 'minute'),
  work:redrawsFor(WorkLogView, 'state', 'isMobile', 'day', 'minute'),
  calendar:redrawsFor(CalendarView, 'state', 'isMobile', 'day', 'minute'),
  tags:redrawsFor(TagsView, 'state', 'isMobile', 'day', 'minute'),
  folders:redrawsFor(FoldersView, 'state', 'isMobile', 'day', 'minute'),
  ink:redrawsFor(InkLabView, 'state', 'isMobile', 'minute'),
};
const SidebarBar = redrawsFor(Sidebar, 'state', 'syncStatus', 'collapsed');
const MobileNavBar = redrawsFor(MobileNav, 'state', 'syncStatus', 'day', 'minute');
function App() {
  const [state, setStateRaw]   = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle'); /* idle|saving|synced|offline|unauth|local */
  const [theme, setTheme]           = useState(() => ThemePref.get());
  const [glass, setGlass]           = useState(() => GlassPref.get());
  const [background, setBackground] = useState(() => BackgroundPref.get());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  /* Full view for the notes editor. Owned here because it also hides the
     sidebar and cover banner, which are rendered at this level. */
  const [fullView, setFullViewRaw] = useState(() => FullViewPref.get());
  const setFullView = useCallback(v => {
    setFullViewRaw(prev => { const next = typeof v === 'function' ? v(prev) : v; FullViewPref.set(next); return next; });
  }, []);

  /* Escape leaves full view. It hides every other navigation affordance, so
     without this a stuck state would need a page reload to escape. Ignored
     while typing, so it can't fire mid-edit. */
  useEffect(() => {
    if (!fullView) return;
    const onKey = e => {
      if (e.key !== 'Escape') return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      setFullView(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [fullView, setFullView]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const saveTimer    = useRef(null);
  const pendingFlush = useRef(null); /* latest unsaved state, cleared on successful D1 write */
  const stateRef     = useRef(null); /* always-current state for syncNow closure */
  const syncingRef   = useRef(false);
  const lastSyncRef  = useRef(0);
  stateRef.current = state;
  const [installBanner, setInstallBanner] = useState(!!window._installPrompt);
  /* A new deploy has taken over in the background (see boot.js). */
  const [updateReady, setUpdateReady] = useState(!!window._folioUpdateReady);
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const on = e => setNotice({ text:String(e.detail || ''), id:Date.now() });
    window.addEventListener('folio-notice', on);
    return () => window.removeEventListener('folio-notice', on);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3800);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const on = () => setUpdateReady(true);
    window.addEventListener('folio-update-ready', on);
    return () => window.removeEventListener('folio-update-ready', on);
  }, []);
  /* The focus timer and any open debriefs live through a reload: saved on this
     device as they change. A timer that ran out while the page was away is
     caught up on (its time banked, the break offered) as soon as it's back. */
  const [pom, setPom] = useState(loadPom);
  const [debriefs, setDebriefs] = useState(loadDebriefs);   /* [{ id, taskId, title, focus, sessions, stopped, endsAt, text }] */
  const [debriefOn, setDebriefOn] = useState(null);        /* which one is open; the newest by default */
  useEffect(() => { try { pom ? localStorage.setItem(POM_SAVE_KEY, JSON.stringify(pom)) : localStorage.removeItem(POM_SAVE_KEY); } catch {} }, [pom]);
  useEffect(() => { try { debriefs.length ? localStorage.setItem(DEBRIEF_SAVE_KEY, JSON.stringify(debriefs)) : localStorage.removeItem(DEBRIEF_SAVE_KEY); } catch {} }, [debriefs]);
  /* a restored running timer: book its chime and notification again */
  const pomRearmed = useRef(false);
  useEffect(() => {
    if (pomRearmed.current || !pom || !state) return;
    pomRearmed.current = true;
    if (!pom.paused && !pom.awaitingStart && pom.endsAt > Date.now())
      schedulePomodoroNotification(buildPomNotif(pom, (state.tasks || []).find(t => t.id === pom.taskId)));
  }, [!!state]);
  const timerCardOnScreen = useTimerCardOnScreen(!!pom);
  /* Floating media player: any view can ask for it with openMedia(). Device-
     local and never synced; lives here so it survives view changes. */
  const [mediaReq, setMediaReq] = useState(null);
  /* "Send to Folio" bookmarklet lands here with #yt-transcript=… */
  const [ytImportError, setYtImportError] = useState(null);
  useEffect(() => {
    if (!state) return;
    /* On load (the bookmarklet opens a new tab) and on a hash change (it fell
       back to navigating a tab Folio was already open in). */
    const take = () => {
      if (!location.hash.startsWith('#yt-transcript=')) return;
      const raw = location.hash.slice('#yt-transcript='.length);
      history.replaceState(null, '', location.pathname + location.search);
      /* The video and its transcript become a note, opened with the player ready. */
      decodeYtImport(raw).then(async p => {
        const item = { id: uid(), kind:'youtube', videoId:p.videoId, title:p.title || 'YouTube video', author:p.author || '', embeddable:true, createdAt: Date.now() };
        const note = await createTranscriptNote({ update, title:item.title, lines:p.lines || [], emoji:'📺', media:[item] });
        update('ui', ui => ({ ...ui, view:'notes', noteId:note.id }));
        openMedia({ noteId:note.id, itemId:item.id });
      }).catch(e => setYtImportError(e.message || 'Couldn’t read that transcript link'));
    };
    take();
    window.addEventListener('hashchange', take);
    return () => window.removeEventListener('hashchange', take);
  }, [!!state]);
  useEffect(() => {
    const h = e => { if (e.detail?.noteId && e.detail?.itemId) setMediaReq({ ...e.detail, nonce: Date.now() }); };
    window.addEventListener('folio-media', h);
    return () => window.removeEventListener('folio-media', h);
  }, []);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  /* ── theme: device-local, applied via data-theme attribute + CSS vars ── */
  useEffect(() => { applyTheme(theme); }, [theme]);
  const changeTheme = id => { ThemePref.set(id); setTheme(id); };
  useEffect(() => { applyGlass(glass); }, [glass]);
  const changeGlass = n => { GlassPref.set(n); setGlass(n); };

  /* ── background image/gif: device-local, applied via CSS vars ── */
  /* In Study Café each section's scene replaces the background image. */
  useEffect(() => { applyBackground(theme === 'cafe' ? null : background); }, [background, theme]);
  const changeBackground = pref => { BackgroundPref.set(pref); setBackground(pref); };

  /* ── section cover banners: synced via state.banners, one per main nav section ── */
  const changeBanner = (sectionId, val) => {
    update('banners', prev => {
      const next = { ...(prev || {}) };
      if (val == null) delete next[sectionId]; else next[sectionId] = val;
      return next;
    });
  };

  useEffect(() => {
    const onReady = () => setInstallBanner(true);
    const onDone  = () => setInstallBanner(false);
    window.addEventListener('installpromptready', onReady);
    window.addEventListener('appinstalled_done', onDone);
    return () => {
      window.removeEventListener('installpromptready', onReady);
      window.removeEventListener('appinstalled_done', onDone);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('pwa-install-banner', installBanner);
    return () => document.body.classList.remove('pwa-install-banner');
  }, [installBanner]);

  /* Full view hides the fixed mobile nav, and #app reserves the tab bar's height
     as bottom padding for it — this class reclaims that space (see the CSS). */
  useEffect(() => {
    document.body.classList.toggle('notes-full-view', isNotesFullView(fullView, state, isMobile));
    return () => document.body.classList.remove('notes-full-view');
  }, [fullView, state?.ui?.view, state?.ui?.noteId, state?.notes, isMobile]);

  /* Respect ?view= from manifest shortcuts */
  const VALID_VIEWS = ['today','notes','journal','work','tasks','calendar','tags','folders','admin','ink','student'];
  const urlView = new URLSearchParams(location.search).get('view');
  const startView = VALID_VIEWS.includes(urlView) ? urlView : null;

  /* Merge new SEED keys in when DB shape evolves. ui and salah are merged a
     level deeper so newly-added sub-keys (e.g. salah.offsets) reach state
     saved before they existed. */
  const hydrate = d => {
    const seed = SEED();
    const merged = {
      ...seed, ...d,
      ui:    { ...seed.ui,    ...(d?.ui    || {}) },
      salah: { ...seed.salah, ...(d?.salah || {}),
               offsets: { ...seed.salah.offsets, ...(d?.salah?.offsets || {}) } },
    };
    if (startView) merged.ui = { ...merged.ui, view: startView };
    if (Array.isArray(merged.tasks)) merged.tasks = merged.tasks.map(withSubtasks);
    /* one-time migration: banners used to live in a device-local key before they synced */
    if (!merged.banners || Object.keys(merged.banners).length === 0) {
      const legacy = LegacyBannerPrefs.get();
      if (legacy && Object.keys(legacy).length) merged.banners = legacy;
    }
    return merged;
  };

  /* ── merge a local snapshot against a freshly-pulled remote one ──
     Per-item last-write-wins for notes/tasks/meetings/journal (via mergeById, which
     also folds in tombstones so deletions survive a stale save from another device),
     simple "keep local-only extras" for folders (no delete-tracking needed there),
     and a plain union for tags (flat strings, no delete concept at all). */
  const mergeState = (local, remote) => {
    const merged = hydrate(remote);
    TOMBSTONE_COLLECTIONS.forEach(key => {
      const tKey = key + 'Deleted';
      const { items, tombstones } = mergeById(local?.[key], remote?.[key], local?.[tKey], remote?.[tKey]);
      merged[key] = items;
      merged[tKey] = tombstones;
    });
    merged.tasks = (merged.tasks || []).map(withSubtasks);
    const remoteFolderIds = new Set((remote?.folders||[]).map(x => x.id));
    const folderExtras = (local?.folders||[]).filter(x => !remoteFolderIds.has(x.id));
    if (folderExtras.length) merged.folders = [...merged.folders, ...folderExtras];
    const tagTombs = mergeTagTombstones(local?.tagsDeleted, remote?.tagsDeleted);
    if (tagTombs.length || local?.tagsDeleted || remote?.tagsDeleted) merged.tagsDeleted = tagTombs;
    merged.tags = liveTagList([...new Set([...(remote?.tags||[]), ...(local?.tags||[])])], tagTombs, merged);
    const studyLog = mergeStudyLog(local?.studyLog, remote?.studyLog);
    if (studyLog) merged.studyLog = studyLog;
    merged.ui = { ...merged.ui, ...notesUiAfterSync(local?.ui, remote?.ui) };
    return merged;
  };

  /* A downloaded state folded into this device's. Where you are in the app
     (section, folder, day) stays put. */
  const applyRemote = (local, remote) => {
    const merged = mergeState(local, remote);
    const ui = local?.ui || {};
    for (const k of ['view', 'folderId', 'filterTag', 'calDate', 'taskFocus']) if (k in ui) merged.ui[k] = ui[k];
    return merged;
  };
  /* Opening from this device's copy means a note can be edited in the moment
     before the first sync answers. If another device had changed it too, keep
     both: theirs comes in as a copy instead of being overwritten. */
  const keepBothNotes = (opened, current, remote) => {
    const before = new Map((opened.notes || []).map(n => [n.id, n]));
    const theirs = new Map((remote.notes || []).map(n => [n.id, n]));
    const copies = [];
    for (const n of current.notes || []) {
      const b = before.get(n.id), t = theirs.get(n.id);
      if (b && t && n !== b && (t.updated || 0) > (b.updated || 0) && t.body !== n.body && t.body !== b.body)
        /* words only: its pictures and files stay with the original, so
           deleting this copy can't delete them */
        copies.push({ id:uid(), emoji:t.emoji, title:`${t.title || 'Untitled'} (from your other device)`,
          body:(t.body || '').replace(/\[(?:img|pdf|ink):[^\]]+\]/g, ''), tags:t.tags || [], links:[], images:[], files:[],
          folderId:t.folderId || null, created:Date.now(), updated:Date.now() });
    }
    return copies.length ? { ...current, notes:[...copies, ...current.notes] } : current;
  };

  /* ── initial load ──
     This device's copy goes on screen straight away; the server is asked
     whether it has anything newer (usually a tiny "no") and merged in if so.
     `settled` holds back edits Folio makes by itself until that's done — made
     to an old copy, they'd look newer than another device's real edit. */
  const [settled, setSettled] = useState(false);
  useEffect(() => { (async () => {
    const cache = Cache.read();
    if (!Sync.configured()) {
      setStateRaw(hydrate(cache));
      setSyncStatus('local');
      setSettled(true);
      return;
    }
    const cacheHasData = cache?.notes?.length > 0;
    const opened = cacheHasData ? hydrate(cache) : null;
    if (opened) { setStateRaw(opened); setSyncStatus('syncing'); }
    const now = () => stateRef.current || opened || hydrate(cache);
    try {
      const remote = await Sync.load({ conditional: cacheHasData });
      if (!remote) {
        /* nothing new: only edits the server never confirmed need sending */
        if (Sync._dirty) await Sync.save(now(), { full:true });
        else Sync._base = Sync._base || opened;
      } else if (!remote.notes || remote.notes.length === 0) {
        const mine = cacheHasData ? now() : hydrate(SEED());
        await Sync.save(mine, { full:true });
        if (!cacheHasData) { Cache.write(mine); setStateRaw(mine); }
      } else {
        // Per-item last-write-wins merge (with tombstones for deletes) between the local
        // copy and the freshly-pulled remote one
        const merged = opened ? applyRemote(keepBothNotes(opened, now(), remote), remote) : mergeState(cache, remote);
        const full = Sync._dirty, push = Sync.rebase(merged, remote) || full;
        Cache.write(merged);
        setStateRaw(merged);
        if (push) { Sync.markDirty(); await Sync.save(merged, { full }); }
      }
      if (!pendingFlush.current) Sync.commit({ clean:true }); else Sync.commit();
      lastSyncRef.current = Date.now();
      setSyncStatus(pendingFlush.current ? 'saving' : 'synced');
    } catch(e) {
      if (e.message === 'UNAUTHORIZED') {
        Sync.setToken(null);
        const mine = now();
        setStateRaw({ ...mine, ui: { ...mine.ui, view: 'admin' } });
        setSyncStatus('unauth');
      } else {
        if (!stateRef.current) setStateRaw(hydrate(cache));
        setSyncStatus('offline');
      }
    }
    setSettled(true);
  })(); }, []);

  /* ── reload state from server after token is saved in Admin → Sync ── */
  const handleSyncConnected = useCallback(async (remote) => {
    const cache = Cache.read();
    const remoteEmpty = !remote?.notes || remote.notes.length === 0;
    const cacheHasData = cache?.notes?.length > 0;
    if (remoteEmpty && cacheHasData) {
      const hydrated = hydrate(cache);
      await Sync.save(hydrated, { full:true });
      setStateRaw(hydrated);
    } else if (!remoteEmpty) {
      const merged = mergeState(cache, remote);
      await Sync.save(merged, { full:true });
      Cache.write(merged);
      setStateRaw(merged);
    }
    Sync.commit({ clean:true });
    setSyncStatus('synced');
  }, []);

  /* ── reschedule notifications whenever meetings or salah settings change ── */
  useEffect(() => {
    if (state?.meetings) scheduleNotifications(state);
  }, [state?.meetings, state?.salah]);
  /* …and when what's due to revise or a course's dates change (debounced:
     ticking through lessons shouldn't reschedule on every click) */
  useEffect(() => {
    if (!state?.courses) return;
    const t = setTimeout(() => scheduleNotifications(stateRef.current || state), 3000);
    return () => clearTimeout(t);
  }, [state?.courses, state?.flashcards, state?.studyNotify]);

  /* Back-fills the SW-readable token cache for devices that connected before
     mirrorTokenToSW existed (it's normally kept current by Sync.setToken). */
  useEffect(() => { mirrorTokenToSW(Sync.getToken()); }, []);

  /* ── keep ui.timezone current ──
     The cron Worker has no local timezone of its own, so it builds every
     reminder time in this zone. Detected rather than asked for, and refreshed
     when it changes (travel, or the first load after this field was added) so
     reminders follow you instead of staying pinned to where you set it up. */
  useEffect(() => {
    if (!settled || !state?.ui) return;
    let tz = null;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    if (tz && state.ui.timezone !== tz) update('ui', { ...state.ui, timezone: tz });
  }, [settled, state?.ui?.timezone]);

  /* ── adhan: play audio when SW messages PLAY_ADHAN (app in foreground) ── */
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handler = e => {
      if (e.data?.type !== 'PLAY_ADHAN') return;
      try {
        const ac = new AudioContext();
        [[440, 0], [554, 0.45], [659, 0.9], [554, 1.35], [440, 1.8]].forEach(([freq, t]) => {
          const osc = ac.createOscillator(); const g = ac.createGain();
          osc.connect(g); g.connect(ac.destination);
          osc.frequency.value = freq; osc.type = 'sine';
          g.gain.setValueAtTime(0, ac.currentTime + t);
          g.gain.linearRampToValueAtTime(0.28, ac.currentTime + t + 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.9);
          osc.start(ac.currentTime + t); osc.stop(ac.currentTime + t + 0.9);
        });
      } catch {}
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, []);

  /* ── reschedule notifications when app comes back to foreground ── */
  useEffect(() => {
    if (!state?.meetings) return;
    const onVisible = () => { if (document.visibilityState === 'visible') scheduleNotifications(stateRef.current || state); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [state?.meetings, state?.salah]);

  /* ── flush pending D1 write before the page is hidden/unloaded ── */
  useEffect(() => {
    let sent = null;   /* hiding and closing both land here; send each change once */
    const flush = () => {
      const snap = pendingFlush.current;
      if (!snap || snap === sent) return;
      clearTimeout(saveTimer.current); saveTimer.current = null;
      sent = snap;
      Sync.save(snap, { keepalive: true }).then(() => {
        if (pendingFlush.current !== snap) return;
        pendingFlush.current = null; Sync.commit({ clean:true }); setSyncStatus('synced');
      }).catch(() => { sent = null; });   /* stays pending: tried again on return, or at the next start */
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  /* ── manual / auto sync-now: pull remote, merge local extras, push if needed ── */
  const syncNow = useCallback(async ({ quick } = {}) => {
    if (!Sync.configured()) {
      setStateRaw(prev => prev && ({ ...prev, ui: { ...prev.ui, view: 'admin' } }));
      return;
    }
    if (syncingRef.current) return;
    syncingRef.current = true;
    clearTimeout(saveTimer.current); saveTimer.current = null;
    const pending = pendingFlush.current;
    setSyncStatus('syncing');
    try {
      /* One authoritative round-trip: the server merges what we send into the
         stored blob and hands back the result. The old load → merge-locally →
         save sequence had a race in the gap — another device writing between
         our GET and PUT was silently overwritten.
         Any pending debounced write is subsumed by this one: it's an older
         snapshot of the very state we're about to push. */
      const sent = stateRef.current;
      /* the Sync button sends everything, as a repair; waking up sends changes */
      const res = await Sync.save(sent, { wantMerged: true, full: quick !== true });
      if (pendingFlush.current === pending) pendingFlush.current = null;
      if (res?.data) {
        const merged = applyRemote(stateRef.current, res.data);   /* keeps what was typed meanwhile */
        Sync.rebase(merged, res.data);
        Cache.write(merged);
        setStateRaw(merged);
      }
      Sync.commit({ clean: !pendingFlush.current });
      lastSyncRef.current = Date.now();
      setSyncStatus('synced');
    } catch(e) {
      setSyncStatus(e.message === 'UNAUTHORIZED' ? 'unauth' : 'offline');
    } finally {
      syncingRef.current = false;
    }
  }, []);

  /* ── cheap "has anything changed?" pull, for waking the app ──
     A conditional GET costs one 304 when nothing moved, where a full syncNow
     would upload the entire state. Only escalates to a real sync when there
     are unsaved local edits or the server actually has something newer. */
  const pullIfChanged = useCallback(async () => {
    if (!Sync.configured() || syncingRef.current) return;
    if (pendingFlush.current || Sync._dirty) { syncNow({ quick: true }); return; }
    syncingRef.current = true;
    try {
      const remote = await Sync.load({ conditional: true });
      lastSyncRef.current = Date.now();
      if (remote) {
        const merged = applyRemote(stateRef.current, remote);
        Sync.rebase(merged, remote);
        Cache.write(merged);
        setStateRaw(merged);
        Sync.commit();
      }
      setSyncStatus('synced');
    } catch (e) {
      setSyncStatus(e.message === 'UNAUTHORIZED' ? 'unauth' : 'offline');
    } finally {
      syncingRef.current = false;
    }
  }, [syncNow]);

  /* ── auto-pull when app comes to foreground (critical for iPad PWA) ── */
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!Sync.configured()) return;
      if (Date.now() - lastSyncRef.current < 30000) return; /* throttle: 30s minimum */
      pullIfChanged();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [pullIfChanged]);

  /* ── update: store on this device (see Cache.later), send to the server 1.5s after the last change ──
     {lazy:true} is for high-frequency writes (several a second): the save
     goes out at most every 20s, instead of after every card. A normal update in the meantime pulls the
     save forward again. The timer always saves the latest pending snapshot. */
  const runSave = useCallback(async () => {
    saveTimer.current = null;
    const snap = pendingFlush.current;
    if (!snap) return;
    try {
      await Sync.save(snap);
      if (pendingFlush.current === snap) {
        pendingFlush.current = null;
        Sync.commit({ clean:true });
        setSyncStatus('synced');
      }
    } catch(e) {
      setSyncStatus(e.message === 'UNAUTHORIZED' ? 'unauth' : 'offline');
    }
  }, []);

  const update = useCallback((key, val, opts) => {
    setStateRaw(prev => {
      let next = typeof val === 'function'
        ? { ...prev, [key]: val(prev[key]) }
        : { ...prev, [key]: val };
      /* a note opened or closed on this device — say so, so other devices
         offer it rather than open it (see notesUiAfterSync) */
      if (key === 'ui' && (next.ui?.noteId ?? null) !== (prev.ui?.noteId ?? null))
        next = { ...next, ui: { ...next.ui, noteDevice: DEVICE_ID, noteAt: Date.now() } };
      Cache.later(next);
      if (Sync.configured()) {
        Sync.markDirty();
        pendingFlush.current = next;
        setSyncStatus('saving');
        if (opts?.lazy) {
          if (!saveTimer.current) saveTimer.current = setTimeout(runSave, LAZY_SAVE_MS);
        } else {
          clearTimeout(saveTimer.current);
          saveTimer.current = setTimeout(runSave, 1500);
        }
      }
      return next;
    });
  }, [runSave]);

  /* Push any lazily-held changes now — e.g. when a review session ends. */
  const flushSave = useCallback(() => {
    if (!pendingFlush.current || !Sync.configured()) return;
    clearTimeout(saveTimer.current);
    runSave();
  }, [runSave]);

  /* Weekly tidy (see autoArchivable): checked on load, whenever tasks change
     (a sync can bring in older ones), each minute and on coming back to the app. */
  const [weekTick, setWeekTick] = useState(0);
  useEffect(() => {
    const bump = () => { if (document.visibilityState === 'visible') setWeekTick(x => x + 1); };
    const id = setInterval(bump, 60000);
    document.addEventListener('visibilitychange', bump);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', bump); };
  }, []);
  useEffect(() => {
    if (!settled || !state?.tasks) return;
    const now = Date.now();
    const due = state.tasks.filter(t => autoArchivable(t, now));
    if (!due.length) return;
    update('tasks', prev => (prev || []).map(t => autoArchivable(t, now) ? { ...t, archived:true, archivedAt:now, updated:now } : t));
    folioNotice(due.length === 1 ? `Week done — “${due[0].title}” moved to the Archive.` : `Week done — ${due.length} finished tasks moved to the Archive.`);
  }, [settled, state?.tasks, weekTick]);

  /* Lesson notes made before auto-tagging get their course and module tags
     once (autoTagged marks it, so a tag you remove later stays removed). */
  useEffect(() => {
    if (!settled || !state?.notes || !state.courses) return;
    const todo = state.notes.filter(n => n.courseId && n.lessonId && !n.autoTagged);
    if (!todo.length) return;
    const tagsFor = new Map();
    for (const n of todo) {
      const course = state.courses.find(c => c.id === n.courseId);
      tagsFor.set(n.id, course ? lessonNoteTags(course, lessonModuleOf(course, n.lessonId)) : []);
    }
    const now = Date.now();
    update('notes', prev => (prev || []).map(n => tagsFor.has(n.id) && !n.autoTagged
      ? { ...n, tags:[...new Set([...(n.tags || []), ...tagsFor.get(n.id)])], autoTagged:true, updated:now } : n));
    const added = [...new Set([...tagsFor.values()].flat())].filter(t => !(state.tags || []).includes(t));
    if (added.length) update('tags', prev => [...new Set([...(prev || []), ...added])]);
  }, [settled, state?.notes, state?.courses]);

  /* Daily routines (see ROUTINES): checked on load, as tasks change and each minute. */
  useEffect(() => {
    if (!settled || !state?.tasks) return;
    const add = routineTasksDue(state);
    if (!add.length) return;
    update('tasks', prev => { const ids = new Set((prev || []).map(t => t.id)); return [...add.filter(t => !ids.has(t.id)), ...(prev || [])]; });
    const tags = [...new Set(add.flatMap(t => t.tags))].filter(t => !(state.tags || []).includes(t));
    if (tags.length) update('tags', prev => [...new Set([...(prev || []), ...tags])]);
    folioNotice(add.length === 1 ? `Added for today: “${add[0].title}”` : `Added ${add.length} routine tasks for today.`);
  }, [settled, state?.tasks, state?.tasksDeleted, weekTick]);

  /* A task ticked off anywhere: stop the focus timer wherever it is (its time
     is banked first), note the focus the task took, open the 5-minute debrief. */
  const liveRef = useRef({});
  liveRef.current = { pom, tasks:state?.tasks || [] };
  useEffect(() => {
    const onDone = e => {
      const { pom:p, tasks } = liveRef.current;
      const t = tasks.find(x => x.id === e.detail?.id);
      if (!t) return;
      /* only a timer that's on this task stops; a break, or focus on something
         else, carries on — the debrief runs beside it */
      const onThis = !!p && p.taskId === t.id;
      const focus = (t.timeSpent || 0) + (onThis ? pomPartialSecs(p) : 0);
      if (onThis) pomStop(p, setPom, tasks, update, t);
      update('tasks', prev => (prev || []).map(x => x.id === t.id ? { ...x, focusAtDone:focus, parked:null } : x));
      const d = { id:uid(), taskId:t.id, title:t.title, focus, sessions:t.pomDone || 0, stopped:onThis, endsAt:Date.now() + DEBRIEF_SECS * 1000, text:'' };
      setDebriefs(prev => [...prev.filter(x => x.taskId !== t.id), d].slice(-6));
      setDebriefOn(d.id);
      playChime('click');
    };
    window.addEventListener('folio-task-done', onDone);
    return () => window.removeEventListener('folio-task-done', onDone);
  }, [update]);

  /* Weekly study goal alerts — once each per week on this device: reaching the
     minimum, going over the maximum, and (Friday onwards) being under half the
     minimum. In-app notice, plus a system notification when you're elsewhere. */
  useEffect(() => {
    if (!settled || !state) return;
    const now = new Date();
    const goal = studyGoalOf(state);
    const wk = studyWeekOf(state, pom, now);
    const st = studyGoalStatus(wk.total, goal, now);
    const week = wk.days[0];
    let seen; try { seen = JSON.parse(localStorage.getItem(STUDY_ALERTS_KEY) || 'null'); } catch {}
    if (!seen || seen.week !== week) seen = { week };
    const say = (key, title, body) => {
      seen[key] = true;
      folioNotice(`${title} ${body}`);
      systemNoticeIfAway(title, body, 'study-goal-' + key);
    };
    if (st.kind === 'over' && !seen.max) {
      seen.min = true;
      say('max', 'Over your weekly study limit.', `${fmtStudy(wk.total)} this week — past your ${fmtHrs(goal.max)} maximum. Time to rest.`);
    } else if ((st.kind === 'in' || st.kind === 'over') && !seen.min) {
      say('min', 'Weekly study goal reached ✓', `${fmtStudy(wk.total)} this week — you're in your ${fmtHrs(goal.min)}–${fmtHrs(goal.max)} range.`);
    } else if (st.kind === 'behind' && !seen.behind && now.getHours() >= 9) {
      say('behind', 'Behind on study this week.', `${fmtStudy(wk.total) || '0m'} of your ${fmtHrs(goal.min)} minimum, ${fmtStudy(st.left)} to go with ${st.daysLeft} day${st.daysLeft !== 1 ? 's' : ''} left.`);
    } else return;
    try { localStorage.setItem(STUDY_ALERTS_KEY, JSON.stringify(seen)); } catch {}
    /* `settled` isn't a trigger: opening the app shouldn't set this off by itself */
  }, [state?.studyLog, state?.studyCafe, pom?.remaining, pom?.phase, weekTick]);

  /* Whole-state replace for Admin → Data → Import, which restores a full
     backup rather than editing one key — same write/debounce path as
     `update` above, just skipping the per-key merge. */
  const replaceState = useCallback((next) => {
    Cache.write(next);
    setStateRaw(next);
    if (Sync.configured()) {
      Sync.markDirty();
      pendingFlush.current = next;
      setSyncStatus('saving');
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(runSave, 1500);
    }
  }, [runSave]);

  if (!state) return (
    <div style={{display:'flex',height:'100vh',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:10,color:'var(--text-muted)'}}>
      <img src="/folio-icon.svg" alt="" style={{width:30,height:30,borderRadius:7}}/>
      <span style={{fontSize:13,fontFamily:'Manrope,sans-serif'}}>Loading Folio…</span>
    </div>
  );

  const View  = VIEWS[state.ui.view] || TodayView;
  const section = VIEWS[state.ui.view] ? state.ui.view : 'today';
  /* The café frame (scene + Ambience) wraps every page in the Study Café theme,
     and the Student Hub in every theme, as it always had its own look. */
  const cafeActive = theme === 'cafe' || section === 'student';
  const viewEl = (
    <View state={state} update={update} isMobile={isMobile} pom={pom} setPom={setPom} day={todayKey()} minute={weekTick}
      fullView={fullView} setFullView={setFullView}
      hydrate={hydrate} replaceState={replaceState}
      theme={theme} changeTheme={changeTheme} glass={glass} changeGlass={changeGlass} background={background} changeBackground={changeBackground}
      syncStatus={syncStatus} onSync={syncNow} onConnected={handleSyncConnected} flushSave={flushSave}/>
  );

  const notesFullView = isNotesFullView(fullView, state, isMobile);
  /* On mobile, opening a note already goes full-bleed (see the isMobile branch
     in NotesView) — the section cover banner above it just adds scroll
     distance before reaching the note itself, for no benefit since the note's
     own title/emoji is already the visual header at that point. Sidebar and
     MobileNav stay put here (unlike notesFullView) — they're not what's
     eating vertical space, and MobileNav in particular is the fallback way
     out of the editor. */
  const mobileNoteOpen = isMobile && state.ui.view === 'notes' && !!state.ui.noteId
    && (state.notes || []).some(n => n.id === state.ui.noteId);

  return (
    <div style={{isolation:'isolate',display:'flex',width:'100%',height:'100%',minWidth:0,overflow:'hidden'}}>
      <div id="app-bg-image"/>
      <div id="app-bg-scrim"/>
      {!notesFullView && (
        <SidebarBar state={state} update={update} syncStatus={syncStatus}
          onSync={syncNow} collapsed={!sidebarOpen} onToggle={()=>setSidebarOpen(v=>!v)}/>
      )}
      <div className="main">
        {/* Cover banners belong to the other themes — in Study Café each section's scene replaces them. */}
        {!notesFullView && !mobileNoteOpen && state.ui.view!=='admin' && theme!=='cafe'
          && !(state.ui.view==='student' && studyCafePrefs(state).scene) && (
          <SectionBanner sectionId={state.ui.view} banner={state.banners?.[state.ui.view]} onChange={v=>changeBanner(state.ui.view,v)} isMobile={isMobile}/>
        )}
        <div style={{flex:1,minHeight:0,overflow:'hidden',display:'flex',flexDirection:'column'}}>
          {cafeActive ? (
            <CafeFrame state={state} update={update} section={section} isMobile={isMobile}>{viewEl}</CafeFrame>
          ) : viewEl}
        </div>
      </div>
      {!notesFullView && (
        <MobileNavBar state={state} update={update} syncStatus={syncStatus} onSync={syncNow} day={todayKey()} minute={weekTick}/>
      )}
      {theme!=='cafe' && background?.source==='unsplash' && background?.attribution && <UnsplashCredit attribution={background.attribution}/>}
      {installBanner && <InstallBanner/>}
      {notice?.text && <div key={notice.id} className="card folio-toast" role="status" aria-live="polite" onClick={() => setNotice(null)}>{notice.text}</div>}
      {updateReady && (
        <div className="card update-banner" role="status">
          <span style={{ flex:1, minWidth:0 }}>A new version of Folio is ready.</span>
          <button type="button" className="btn-primary" style={{ padding:'6px 14px', fontSize:12.5 }}
            onClick={() => window.location.replace('/?refresh=' + Date.now())}>Reload</button>
          <button type="button" className="icon-btn" aria-label="Later" onClick={() => setUpdateReady(false)}>{Ic.x}</button>
        </div>
      )}
      {ytImportError && (
        <div className="card" style={{position:'fixed',top:16,left:'50%',transform:'translateX(-50%)',zIndex:60,padding:'10px 14px',display:'flex',gap:10,alignItems:'center',fontSize:13,color:'var(--danger)'}}>
          {ytImportError}<button className="icon-btn" aria-label="Dismiss" onClick={()=>setYtImportError(null)}>{Ic.x}</button>
        </div>
      )}
      {mediaReq && <MediaPanel req={mediaReq} state={state} update={update} isMobile={isMobile} onClose={()=>setMediaReq(null)}/>}
      <PomodoroWidget pom={pom} setPom={setPom} tasks={state.tasks} update={update} isMobile={isMobile}
        hidden={timerCardOnScreen}/>
      {debriefs.length > 0 && (() => {
        const cur = debriefs.find(d => d.id === debriefOn) || debriefs[debriefs.length - 1];
        return <DebriefPanel key={cur.id} debrief={cur} others={debriefs.filter(d => d.id !== cur.id)} update={update} isMobile={isMobile}
          onSwitch={setDebriefOn}
          onText={text => setDebriefs(prev => prev.map(d => d.id === cur.id ? { ...d, text } : d))}
          onClose={() => { setDebriefs(prev => prev.filter(d => d.id !== cur.id)); setDebriefOn(null); }}/>;
      })()}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('app')).render(<App/>);
