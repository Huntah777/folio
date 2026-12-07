import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
const b = await chromium.launch(); let fails = 0;
const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number).slice(0,3).map(v => { v/=255; return v<=.03928?v/12.92:((v+.055)/1.055)**2.4; }); return .2126*m[0]+.7152*m[1]+.0722*m[2]; };
for (const theme of ['cafe','dark','ghibli']) {
  const ctx = await b.newContext({ serviceWorkers:'block' }); const p = await ctx.newPage();
  await ctx.addInitScript(t => { localStorage.setItem('folio_theme', t); localStorage.setItem('folio_theme_cafe_intro','1');
    localStorage.setItem('folio_v1', JSON.stringify({ courses:[{id:'c',title:'6-Week Interview Sprint',emoji:'📚',status:'active',startDate:'2026-01-01',endDate:'2027-12-01',modules:[],assignments:[],created:1,updated:1}], ui:{view:'student'} })); }, theme);
  await p.goto(BASE + ''); await p.waitForSelector('select');
  const r = await p.$$eval('select option', os => os.map(o => { const s = getComputedStyle(o); return [s.color, s.backgroundColor]; }));
  for (const [c, bg] of r) { const L1=lum(c), L2=lum(bg); const ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05); const ok = ratio >= 4.5; if(!ok) fails++; console.log(ok?'PASS':'FAIL', theme, c, bg, ratio.toFixed(1)); }
  await ctx.close();
}
await b.close(); process.exit(fails?1:0);
