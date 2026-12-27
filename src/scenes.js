/* The café's rooms, painted rather than downloaded: each Ambience scene is
   drawn onto a canvas, so it fits any screen, works offline and has no image
   to fetch. Built into app.js ahead of src/app.jsx (see scripts/build.mjs).

   Two layers. The room itself is painted once, and again only when the size,
   the scene or the light changes. Above it is a small moving layer (rain, dust
   in the light, stars), which follows three rules so Folio stays quick:
     · it runs at ~30fps, only while you're using the pointer or scrolling, and
       stops a few seconds later: an open page left alone costs nothing;
     · never with Reduce Motion, a hidden tab, or "Living scene" switched off;
     · it times itself, and takes a minute off if the device is struggling. */
const FolioScenes = (() => {
  const TAU = Math.PI * 2;
  const AWAKE_MS = 12000, FRAME_MS = 32, REST_MS = 60000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
  const lin = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, s]) => g.addColorStop(p, s)); return g; };
  const glow = (c, x, y, r, rgb, a) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.35, `rgba(${rgb},${a * .42})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };

  /* out of focus: drawn small and scaled up, which is far quicker than the
     canvas blur filter (and Safari has no such filter) */
  function soft(c, W, h, by, draw) {
    const s = document.createElement('canvas'); s.width = Math.ceil(W / by); s.height = Math.ceil(h / by);
    const k = s.getContext('2d'); if (!k) return;
    k.scale(1 / by, 1 / by); draw(k);
    c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, s.width * by, s.height * by); c.restore();
  }

  /* ── the light outside ──
     Sunrise and sunset worked out from the date and, when prayer times have
     been set up, your location. Without one: London's latitude, noon at 12
     (13 in summer time). Minutes after local midnight. */
  function sun(date = new Date(), lat, lng) {
    const has = Number.isFinite(lat) && Number.isFinite(lng);
    const y = date.getFullYear(), day = (Date.UTC(y, date.getMonth(), date.getDate()) - Date.UTC(y, 0, 0)) / 864e5;
    const decl = -23.44 * Math.cos(TAU * (day + 10) / 365) * Math.PI / 180;
    const phi = clamp(has ? lat : 51.5, -64, 64) * Math.PI / 180;
    const half = Math.acos(clamp((Math.sin(-.0145) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl)), -1, 1)) / TAU * 1440;
    const winter = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
    const B = TAU * (day - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const noon = has ? 720 - lng * 4 - date.getTimezoneOffset() - eot : 720 + winter - date.getTimezoneOffset();
    return { rise:noon - half, set:noon + half, noon, half };
  }
  const SKY = [
    [-75, ['#0a0f22', '#151c3a', '#2b2d4f']],
    [-22, ['#1c2247', '#55406b', '#b9654f']],
    [22,  ['#476089', '#bd8468', '#eeb06a']],
    [105, ['#4a7a9e', '#81a8b8', '#cbd6c9']],
  ].map(([m, c]) => [m, c.map(hex)]);
  /* minutes into daylight (negative: into the night) → sky colours and how dark it is */
  function sky(date, lat, lng) {
    const s = sun(date, lat, lng), m = date.getHours() * 60 + date.getMinutes();
    const off = Math.abs(((m - s.noon) % 1440 + 2160) % 1440 - 720), d = s.half - off;
    let i = 0; while (i < SKY.length - 2 && d > SKY[i + 1][0]) i++;
    const t = clamp((d - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
    return { c:SKY[i][1].map((c, k) => mix(c, SKY[i + 1][1][k], t)), dark:clamp((40 - d) / 90, 0, 1) };
  }
  /* 0 new · .5 full */
  const moonPhase = date => { const p = (date.getTime() / 864e5 - 10962.76) / 29.530588; return p - Math.floor(p); };

  /* ── things in the room ── */
  function wood(c, x, y, w, h, tones, plank, rnd) {
    for (let py = y; py < y + h; py += plank) {
      const t = tones[Math.floor(rnd() * tones.length)], ph = Math.min(plank, y + h - py);
      c.fillStyle = t; c.fillRect(x, py, w, ph + 1);
      for (let i = 0; i < 9; i++) {
        const gy = py + rnd() * ph, a = rnd() * 5;
        c.strokeStyle = rnd() > .5 ? `rgba(255,214,160,${.02 + rnd() * .035})` : `rgba(0,0,0,${.05 + rnd() * .1})`;
        c.lineWidth = .6 + rnd() * 1.5; c.beginPath(); c.moveTo(x, gy);
        for (let gx = x; gx <= x + w; gx += w / 4) c.quadraticCurveTo(gx + w / 8, gy + a * (rnd() - .5) * 4, gx + w / 4, gy + a * (rnd() - .5));
        c.stroke();
      }
      c.fillStyle = 'rgba(0,0,0,.34)'; c.fillRect(x, py, w, 1.5);
      c.fillStyle = 'rgba(255,220,170,.05)'; c.fillRect(x, py + 1.5, w, 1);
    }
  }
  function skyline(c, W, base, h, colour, rnd, lit) {
    let x = -rnd() * 30;
    while (x < W) {
      const w = 26 + rnd() * 54, bh = h * (.35 + rnd() * .65), top = base - bh, roof = rnd();
      c.fillStyle = colour; c.fillRect(x, top, w + 1, bh);
      if (roof > .66) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + w / 2, top - w * .32); c.lineTo(x + w, top); c.fill(); }
      else if (roof > .5) c.fillRect(x + w * .62, top - 9, 6, 9);
      if (lit > .04) for (let wy = top + 8; wy < base - 8; wy += 12) for (let wx = x + 6; wx < x + w - 7; wx += 10)
        if (rnd() < .4) { c.fillStyle = `rgba(255,${190 + rnd() * 40 | 0},${110 + rnd() * 50 | 0},${lit * (.3 + rnd() * .55)})`; c.fillRect(wx, wy, 4, 5.5); }
      x += w;
    }
  }
  /* a wall of glass: frame and glazing bars; returns the panes as a clip path */
  function windowWall(c, W, h, frame, view) {
    const p = new Path2D(), n = Math.max(2, Math.round(W / 215)), gap = 9, edge = 12, pw = (W - edge * 2 - gap * (n - 1)) / n, tr = Math.round(h * .3);
    for (let i = 0; i < n; i++) { const x = edge + i * (pw + gap); p.rect(x, 0, pw, tr); p.rect(x, tr + gap, pw, h - tr - gap - 10); }
    c.fillStyle = frame; c.fillRect(0, 0, W, h);
    c.save(); c.clip(p); view(); c.restore();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 3; c.stroke(p);
    c.strokeStyle = 'rgba(255,214,160,.16)'; c.lineWidth = 1; c.stroke(p);
    return p;
  }
  function lamp(c, x, y, s, warm) {
    c.save(); c.globalCompositeOperation = 'screen'; glow(c, x, y + 8 * s, 210 * s, '255,176,92', .3 + warm * .34); c.restore();
    c.strokeStyle = '#120b07'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - 24 * s); c.stroke();
    c.fillStyle = lin(c, x - 26 * s, 0, x + 26 * s, 0, [[0, '#21140d'], [.35, '#6d452a'], [.5, '#8c5c39'], [1, '#1c110b']]);
    c.beginPath(); c.moveTo(x - 6 * s, y - 24 * s); c.lineTo(x + 6 * s, y - 24 * s);
    c.quadraticCurveTo(x + 26 * s, y - 18 * s, x + 28 * s, y); c.lineTo(x - 28 * s, y); c.quadraticCurveTo(x - 26 * s, y - 18 * s, x - 6 * s, y - 24 * s); c.fill();
    c.fillStyle = '#ffe3ac'; c.beginPath(); c.ellipse(x, y, 25 * s, 3.6 * s, 0, 0, TAU); c.fill();
  }
  /* a sill, then the table your pages lie on */
  function table(c, W, H, y, tones, rnd, light) {
    c.fillStyle = tones[0]; c.fillRect(0, y - 1, W, 16);
    c.fillStyle = 'rgba(255,220,170,.2)'; c.fillRect(0, y - 1, W, 1.5);
    wood(c, 0, y + 15, W, H - y - 15, tones, 104, rnd);
    c.fillStyle = lin(c, 0, y + 15, 0, y + 60, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, y + 15, W, 45);
    c.save(); c.globalCompositeOperation = 'screen'; glow(c, W * .74, y + 90, Math.max(W * .5, 320), light, .2); c.restore();
    c.fillStyle = lin(c, 0, y, 0, H, [[0, 'rgba(10,5,2,0)'], [1, 'rgba(10,5,2,.5)']]); c.fillRect(0, y, W, H - y);
  }
  /* the page heading sits top left (right across on a phone): keep it readable */
  function shadeHeading(c, W, h, phone, a = .8) {
    c.fillStyle = phone ? `rgba(16,9,5,${a * .68})` : lin(c, 0, 0, Math.min(W * .72, 860), 0, [[0, `rgba(16,9,5,${a})`], [.45, `rgba(16,9,5,${a * .76})`], [1, 'rgba(16,9,5,0)']]);
    c.fillRect(0, 0, W, h);
  }
  function moon(c, x, y, r, phase) {
    c.save(); c.globalCompositeOperation = 'screen'; glow(c, x, y, r * 6, '190,205,255', .32); c.restore();
    c.save(); c.translate(x, y); if (phase > .5) c.scale(-1, 1);
    c.fillStyle = 'rgba(205,215,245,.1)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    const k = Math.cos(TAU * phase);
    c.fillStyle = '#f3ecd6'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore();
  }
  function hill(c, W, y, amp, base, colour, seed) {
    c.fillStyle = colour; c.beginPath(); c.moveTo(0, base);
    for (let x = 0; x <= W; x += 14) c.lineTo(x, y - amp * (Math.sin(x / 130 + seed) * .6 + Math.sin(x / 57 + seed * 2) * .25));
    c.lineTo(W, base); c.fill();
  }
  function leaf(c, x, y, len, ang) {
    c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(len * .45, -len * .2, len, 0); c.quadraticCurveTo(len * .45, len * .2, 0, 0); c.fill(); c.restore();
  }

  /* dust drifting through lamplight */
  function motes(n, x0, y0, w, h, rgb, rnd) {
    const m = Array.from({ length:n }, () => ({ x:rnd() * w, y:rnd() * h, r:.7 + rnd() * 1.7, s:3 + rnd() * 8, p:rnd() * TAU }));
    return (c, t) => { for (const o of m) {
      const y = y0 + ((o.y - t * o.s) % h + h) % h, x = x0 + o.x + Math.sin(t * .35 + o.p) * 16;
      c.fillStyle = `rgba(${rgb},${(.28 + .3 * Math.sin(t * .8 + o.p)) * Math.sin(Math.PI * (y - y0) / h)})`;
      c.beginPath(); c.arc(x, y, o.r, 0, TAU); c.fill();
    } };
  }

  /* ── the rooms ── each paints the still layer and returns { live, reach, holds }:
     the moving layer covers only the top `reach` pixels, and `holds` rooms keep
     their last frame when at rest while the others fade out. */
  const ROOMS = {
    espresso(c, W, H, o, rnd) {
      const h = o.band, s = o.sky;
      windowWall(c, W, h, '#24150d', () => {
        c.fillStyle = lin(c, 0, 0, 0, h, [[0, css(s.c[0])], [.55, css(s.c[1])], [1, css(s.c[2])]]); c.fillRect(0, 0, W, h);
        skyline(c, W, h, h * .56, css(mix(s.c[1], s.c[0], .55)), rnd, s.dark * .35);
        skyline(c, W, h, h * .34, css(mix(s.c[0], [16, 12, 16], .5)), rnd, s.dark);
      });
      shadeHeading(c, W, h, o.phone);
      table(c, W, H, h, ['#33200f', '#2c1b0f', '#382413'], rnd, '255,160,84');
      /* hung high, clear of the day arc and the buttons */
      (o.phone ? [.84] : [.56, .72, .88]).forEach((x, i) => lamp(c, W * x, i % 2 ? 40 : 27, .8, .35 + s.dark * .65));
      return { live:motes(26, W * .5, 0, W * .5, h * 1.5, '255,214,150', rnd), reach:h * 1.5, holds:true };
    },
    library(c, W, H, o, rnd) {
      c.fillStyle = '#1a0f08'; c.fillRect(0, 0, W, H);
      const cols = ['#6b2d24', '#2f4a3a', '#8a6a3b', '#3b2a4a', '#5a1f1a', '#2a3d52', '#7a5230', '#40322a', '#75583f', '#24443f'], row = 122;
      for (let y = -14; y < H; y += row) {
        const floor = y + row - 13;
        for (let x = 0; x < W;) {
          const r = rnd();
          if (r < .05) { x += 20 + rnd() * 34; continue; }
          const w = 10 + rnd() * 19, bh = 66 + rnd() * 34, col = cols[Math.floor(rnd() * cols.length)], tilt = r > .95 ? .14 : 0;
          c.save(); c.translate(x, floor); c.rotate(tilt);
          c.fillStyle = col; c.fillRect(0, -bh, w - 1, bh);
          c.fillStyle = lin(c, 0, 0, w, 0, [[0, 'rgba(0,0,0,.45)'], [.35, 'rgba(255,235,200,.14)'], [1, 'rgba(0,0,0,.4)']]); c.fillRect(0, -bh, w - 1, bh);
          if (r > .35) { c.fillStyle = 'rgba(226,184,104,.55)'; c.fillRect(1, -bh + 9, w - 3, 1.4); c.fillRect(1, -bh + 13, w - 3, .8); c.fillRect(1, -14, w - 3, 1.2); }
          if (r > .75 && w > 17) { c.fillStyle = 'rgba(236,216,176,.5)'; c.fillRect(w * .25, -bh * .66, w * .42, bh * .26); }
          c.restore(); x += w + (tilt ? 13 : 0);
        }
        c.fillStyle = lin(c, 0, y, 0, y + 34, [[0, 'rgba(0,0,0,.72)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, y, W, 34);
        c.fillStyle = lin(c, 0, floor, 0, floor + 13, [[0, '#6e4727'], [.25, '#442914'], [1, '#22130a']]); c.fillRect(0, floor, W, 13);
      }
      const n = Math.max(2, Math.round(W / 420));
      for (let i = 0; i <= n; i++) { const x = W / n * i - 9; c.fillStyle = lin(c, x, 0, x + 18, 0, [[0, '#1c0f07'], [.4, '#573619'], [1, '#1c0f07']]); c.fillRect(x, 0, 18, H); }
      c.fillStyle = 'rgba(16,8,3,.34)'; c.fillRect(0, 0, W, H);
      shadeHeading(c, W, H, o.phone, .74);
      c.save(); c.globalCompositeOperation = 'soft-light'; glow(c, W * .8, 40, Math.max(420, W * .5), '255,200,120', .95); c.restore();
      lamp(c, W * .8, 30, .85, 1);
      c.fillStyle = lin(c, 0, o.band, 0, H, [[0, 'rgba(12,6,2,0)'], [1, 'rgba(12,6,2,.6)']]); c.fillRect(0, o.band, W, H);
      return { live:motes(30, W * .5, 0, W * .5, o.band * 1.6, '255,220,160', rnd), reach:o.band * 1.6, holds:true };
    },
    latte(c, W, H, o, rnd) {
      const h = o.band * 1.08;
      c.fillStyle = lin(c, 0, 0, W, h, [[0, '#6b452c'], [.5, '#855a3a'], [1, '#93683f']]); c.fillRect(0, 0, W, h);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '255,240,215' : '60,30,10'},.035)`; c.fillRect(rnd() * W, rnd() * h, 20 + rnd() * 90, 1 + rnd() * 2); }
      /* the window's light, thrown across the wall */
      const x0 = W * (o.phone ? .34 : .5), ww = W - x0 + 60, skew = -h * .42, light = new Path2D();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const x = x0 + ww / 4 * i + 8, y = h * (.03 + j * .47), w = ww / 4 - 15, hh = h * .42, s1 = skew * (y / h), s2 = skew * ((y + hh) / h);
        light.moveTo(x + s1 + 90, y); light.lineTo(x + w + s1 + 90, y); light.lineTo(x + w + s2 + 90, y + hh); light.lineTo(x + s2 + 90, y + hh); light.closePath();
      }
      soft(c, W, h, 5, k => { k.fillStyle = lin(k, x0, 0, W, h, [[0, 'rgba(255,216,150,.2)'], [1, 'rgba(255,222,160,.36)']]); k.fill(light); });
      shadeHeading(c, W, h, o.phone, .66);
      table(c, W, H, h, ['#6b4629', '#745032', '#644124'], rnd, '255,214,150');
      const stems = Array.from({ length:3 }, (_, i) => ({ x:W * (.72 + i * .1), l:h * (.8 + rnd() * .35), p:rnd() * TAU }));
      const dust = motes(22, W * .5, 0, W * .5, h, '255,244,214', rnd);
      return { reach:h, holds:true, live(k, t) {
        k.save(); k.clip(light); k.fillStyle = k.strokeStyle = 'rgba(74,40,18,.4)'; k.lineWidth = 2.4;
        for (const s of stems) {
          const sway = Math.sin(t * .55 + s.p) * .05;
          k.save(); k.translate(s.x, -12); k.rotate(.34 + sway);
          k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(12, s.l * .5, 0, s.l); k.stroke();
          for (let i = 1; i < 10; i++) { const y = s.l * i / 9.5, a = Math.sin(t * .8 + i + s.p) * .06; leaf(k, 6, y, 46 - i * 2, .55 + a); leaf(k, 6, y - 8, 46 - i * 2, 2.6 - a); }
          k.restore();
        }
        k.restore(); dust(k, t);
      } };
    },
    rain(c, W, H, o, rnd) {
      const h = o.band * 1.12, s = o.sky, grey = [70, 82, 98], cs = s.c.map((x, i) => mix(mix(x, grey, .62), [12, 16, 26], .3 - i * .06));
      const panes = windowWall(c, W, h, '#191310', () => {
        c.fillStyle = lin(c, 0, 0, 0, h, [[0, css(cs[0])], [.6, css(cs[1])], [1, css(cs[2])]]); c.fillRect(0, 0, W, h);
        soft(c, W, h, 4, k => skyline(k, W, h, h * .62, css(mix(cs[0], [14, 18, 28], .45), .85), rnd, .3 + s.dark * .5));
        c.save(); c.globalCompositeOperation = 'screen';
        for (let i = 0; i < W / 26; i++) {
          const x = rnd() * W, y = h * (.42 + rnd() * .55), r = 5 + rnd() * 17, col = ['255,190,110', '255,140,90', '170,205,255', '255,222,170'][Math.floor(rnd() * 4)];
          c.fillStyle = `rgba(${col},${(.1 + rnd() * .2) * (.55 + s.dark * .6)})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
          c.strokeStyle = `rgba(${col},.14)`; c.lineWidth = 1; c.stroke();
        }
        c.restore();
        for (let i = 0; i < W * h / 1100; i++) {
          const x = rnd() * W, y = rnd() * h, r = .7 + rnd() * rnd() * 3;
          c.fillStyle = 'rgba(8,12,20,.3)'; c.beginPath(); c.arc(x, y + .7, r, 0, TAU); c.fill();
          c.fillStyle = `rgba(215,230,245,${.16 + rnd() * .3})`; c.beginPath(); c.arc(x - r * .2, y - r * .2, r * .62, 0, TAU); c.fill();
        }
      });
      shadeHeading(c, W, h, o.phone, .72);
      table(c, W, H, h, ['#241912', '#1f1610', '#291c13'], rnd, '255,170,100');
      if (!o.phone) lamp(c, W * .9, 32, .85, .8);
      const fall = Array.from({ length:Math.round(clamp(W / 14, 26, 90)) }, () => ({ x:rnd() * W, y:rnd() * h, v:430 + rnd() * 320, l:12 + rnd() * 17 }));
      const run = Array.from({ length:Math.round(clamp(W / 90, 5, 14)) }, () => ({ x:rnd() * W, o:rnd() * h * 2, v:16 + rnd() * 38, r:1.6 + rnd() * 1.5, p:rnd() * TAU }));
      return { reach:h, live(k, t) {
        k.save(); k.clip(panes); k.strokeStyle = 'rgba(200,220,240,.26)'; k.lineWidth = 1; k.beginPath();
        for (const d of fall) { const y = (d.y + t * d.v) % (h + 40) - 30, x = d.x - y * .12; k.moveTo(x, y); k.lineTo(x - d.l * .12, y + d.l); }
        k.stroke();
        for (const d of run) {
          const y = (d.o + t * d.v) % (h * 1.8), x = d.x + Math.sin(y / 23 + d.p) * 3.5;
          k.fillStyle = lin(k, 0, y - 60, 0, y, [[0, 'rgba(220,235,250,0)'], [1, 'rgba(220,235,250,.3)']]); k.fillRect(x - d.r * .5, y - 60, d.r, 60);
          k.fillStyle = 'rgba(235,244,252,.75)'; k.beginPath(); k.ellipse(x, y, d.r, d.r * 1.5, 0, 0, TAU); k.fill();
        }
        k.restore();
      } };
    },
    matcha(c, W, H, o, rnd) {
      const h = o.band, s = o.sky;
      c.fillStyle = lin(c, 0, 0, W, h, [[0, '#364530'], [1, '#56694a']]); c.fillRect(0, 0, W, h);
      for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '240,240,205' : '20,30,14'},.04)`; c.fillRect(rnd() * W, rnd() * h, 14 + rnd() * 60, 1 + rnd() * 2); }
      const dusky = v => mix(v, [22, 34, 24], .34);   /* seen from a dim room */
      /* a round moon-window onto the hills */
      const r = h * (o.phone ? .5 : .62), cx = W * (o.phone ? .78 : .74), cy = h * .46;
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
      c.fillStyle = lin(c, 0, cy - r, 0, cy + r * .5, [[0, css(dusky(s.c[0]))], [.5, css(dusky(s.c[1]))], [1, css(dusky(s.c[2]))]]); c.fillRect(cx - r, cy - r, r * 2, r * 2);
      const d = .74 - s.dark * .42, g = v => css(v.map(x => x * d));
      hill(c, W, cy + r * .08, 26, h, g([132, 156, 138]), 1.2); hill(c, W, cy + r * .3, 22, h, g([94, 124, 92]), 3.4); hill(c, W, cy + r * .58, 16, h, g([58, 88, 56]), 5.1);
      for (let i = 0; i < 4; i++) {
        const x = cx + r * (.28 + i * .2), w = 6 + rnd() * 4;
        c.fillStyle = lin(c, x, 0, x + w, 0, [[0, g([50, 78, 40])], [.4, g([128, 158, 86])], [1, g([44, 70, 36])]]); c.fillRect(x, 0, w, h);
        c.fillStyle = 'rgba(20,34,14,.6)'; for (let y = 14 + rnd() * 30; y < h; y += 44) c.fillRect(x - .5, y, w + 1, 1.6);
        c.fillStyle = g([88, 122, 60]); for (let k = 0; k < 6; k++) leaf(c, x + w / 2, rnd() * h * .7, 26 + rnd() * 16, (rnd() > .5 ? .5 : 2.6) + rnd() * .3);
      }
      c.restore();
      c.strokeStyle = '#2a1c10'; c.lineWidth = 9; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(255,225,175,.3)'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r + 4, 0, TAU); c.stroke();
      shadeHeading(c, W, h, o.phone, .5);
      table(c, W, H, h, ['#46331f', '#3f2d1b', '#4c3822'], rnd, '240,235,180');
      const lv = Array.from({ length:11 }, () => ({ x:rnd(), y:rnd(), v:9 + rnd() * 12, p:rnd() * TAU, l:9 + rnd() * 8 }));
      return { reach:h, holds:true, live(k, t) { for (const q of lv) {
        const y = (q.y * h + t * q.v) % (h + 20) - 10, x = W * .45 + (q.x * W * .55 + t * q.v * .8 + Math.sin(t * .9 + q.p) * 22) % (W * .56);
        k.fillStyle = `rgba(196,214,138,${.75 * Math.sin(Math.PI * clamp((y + 10) / (h + 20), 0, 1))})`; leaf(k, x, y, q.l, Math.sin(t * 1.1 + q.p) * 1.2);
      } } };
    },
    night(c, W, H, o, rnd) {
      const h = o.band * 1.1, stars = [];
      windowWall(c, W, h, '#0d0c12', () => {
        c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#080c1d'], [.55, '#141b39'], [1, '#33304f']]); c.fillRect(0, 0, W, h);
        for (let i = 0; i < W / 5; i++) {
          const x = rnd() * W, y = rnd() * h * .8, r = .4 + rnd() * rnd() * 1.3;
          c.fillStyle = `rgba(226,232,255,${.25 + rnd() * .5})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
          if (r > .95) stars.push({ x, y, r, p:rnd() * TAU });
        }
        moon(c, W * (o.phone ? .82 : .7), h * (o.phone ? .2 : .52), o.phone ? 17 : 23, moonPhase(o.date));
        skyline(c, W, h, h * .4, '#10142a', rnd, .5); skyline(c, W, h, h * .24, '#090b18', rnd, .95);
      });
      shadeHeading(c, W, h, o.phone, .5);
      table(c, W, H, h, ['#1d1a22', '#19171e', '#211d25'], rnd, '255,180,96');
      if (!o.phone) lamp(c, W * .92, 32, .85, 1);
      return { reach:h, holds:true, live(k, t) {
        for (const s of stars) { const a = Math.max(0, Math.sin(t * 1.3 + s.p)); k.fillStyle = `rgba(240,244,255,${a * .9})`; k.beginPath(); k.arc(s.x, s.y, s.r * (.7 + a * .7), 0, TAU); k.fill(); }
        const q = t % 9; if (q > .9) return;                     /* a shooting star every so often */
        const n = Math.floor(t / 9), x = W * (.55 + (n * .37 % .35)) + q * 210, y = h * .08 + q * 62, a = Math.sin(Math.PI * q / .9);
        k.strokeStyle = lin(k, x - 70, y - 21, x, y, [[0, 'rgba(255,255,255,0)'], [1, `rgba(255,255,255,${a})`]]); k.lineWidth = 1.6;
        k.beginPath(); k.moveTo(x - 70, y - 21); k.lineTo(x, y); k.stroke();
      } };
    },
  };

  function paint(canvas, id, W, H, scale, opt) {
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    const c = canvas.getContext('2d'); if (!c || !ROOMS[id]) return null;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    const phone = W < 620, date = opt.date || new Date();
    return ROOMS[id](c, W, H, { phone, date, band:Math.round(clamp(H * .29, 200, 290)), sky:sky(date, opt.lat, opt.lng) }, rng(7919));
  }

  const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches:false };

  /* Runs one room in `host` (which holds the two canvases). */
  function mount(host, room, moving) {
    const k = moving.getContext('2d', { desynchronized:false });
    let opt = {}, scene = null, W = 0, H = 0, raf = 0, last = 0, clock = 0, seen = 0, level = 0, restUntil = 0, slow = 0, dead = false, timer = 0, idle = 0;
    /* the page first, the picture when there's a moment (the preset's CSS shows until then) */
    const soon = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout:300 }) : f => setTimeout(f, 60);
    const later = window.cancelIdleCallback || clearTimeout;
    const can = () => !dead && opt.motion && scene?.live && !still.matches && !document.hidden && Date.now() > restUntil;
    const draw = () => { k.clearRect(0, 0, W, moving.height); scene.live(k, clock); };
    const frame = now => {
      raf = 0;
      if (!can()) return settle();
      const dt = now - last;
      if (dt >= FRAME_MS) {
        const first = !last; last = now;
        const awake = Date.now() - seen < AWAKE_MS;
        level = clamp(level + (first ? .03 : dt / 1400) * (awake ? 1 : -1), 0, 1);
        if (!level && !awake) return settle();
        /* eases to a stop rather than freezing mid-drift */
        if (!first) clock += Math.min(dt, 80) / 1000 * (scene.holds ? level : 1);
        const t0 = performance.now(); draw();
        moving.style.opacity = scene.holds ? 1 : level;
        slow = Math.max(0, slow + (performance.now() - t0 > 9 || (!first && dt > 90) ? 1 : -.5));
        if (slow > 12) { slow = 0; restUntil = Date.now() + REST_MS; return settle(); }
      }
      raf = requestAnimationFrame(frame);
    };
    const settle = () => { cancelAnimationFrame(raf); raf = 0; last = 0; level = 0; if (scene && !scene.holds) moving.style.opacity = 0; };
    const wake = () => { seen = Date.now(); if (!raf && can()) raf = requestAnimationFrame(frame); };
    const hidden = () => { if (document.hidden) settle(); };
    const repaint = () => {
      if (dead) return;
      W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H)));
      scene = paint(room, opt.id, W, H, scale, opt);
      if (!scene) return;
      moving.width = W; moving.height = Math.min(H, Math.ceil(scene.reach)); moving.style.height = moving.height + 'px';
      if (scene.holds) { draw(); moving.style.opacity = 1; } else moving.style.opacity = 0;
      host.dataset.ready = opt.id;
    };
    const ro = new ResizeObserver(() => {
      if (!W || (host.clientWidth === W && host.clientHeight === H)) return;   /* the first painting is set()'s */
      clearTimeout(timer); timer = setTimeout(repaint, 140);
    });
    ro.observe(host);
    const evs = ['pointermove', 'pointerdown', 'wheel', 'touchmove'];
    evs.forEach(e => window.addEventListener(e, wake, { passive:true }));
    document.addEventListener('visibilitychange', hidden);
    return {
      set(next) {
        const redo = ['id', 'light', 'lat', 'lng'].some(x => next[x] !== opt[x]);
        /* a new room, or motion switched on, is something you did: show it moving.
           The sky moving on by itself isn't, and must not wake an idle page. */
        const yours = next.id !== opt.id || next.motion !== opt.motion;
        opt = next;
        if (redo) { later(idle); idle = soon(() => { repaint(); if (yours) wake(); }); }
        else if (yours) wake();
        if (!opt.motion) settle();
      },
      get running() { return !!raf; },
      destroy() { dead = true; settle(); clearTimeout(timer); later(idle); ro.disconnect(); evs.forEach(e => window.removeEventListener(e, wake)); document.removeEventListener('visibilitychange', hidden); },
    };
  }
  return { mount, paint, sun, has:id => !!ROOMS[id] };
})();
