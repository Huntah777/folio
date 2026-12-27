/* `npm run build`: everything the browser loads, compiled ahead of time.
     src/scenes.js + src/app.jsx  → app.js     (esbuild)
     prism theme + src/app.css    → app.css    (Tailwind 3.4.17, then minified)
     React, Prism, FSRS, freehand → vendor.js  (one request instead of eighteen)
   then stamps the build ids into index.html and sw.js (see stamp.mjs). */
import fs from 'node:fs';
import esbuild from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const VENDOR = ['react', 'react-dom', 'prism', 'prism-javascript', 'prism-typescript', 'prism-python', 'prism-rust',
  'prism-go', 'prism-bash', 'prism-powershell', 'prism-sql', 'prism-json', 'prism-yaml', 'prism-css', 'prism-jsx',
  'prism-csharp', 'ts-fsrs.umd', 'perfect-freehand'].map(n => ['vendor/' + n + '.min.js', 'vendor/' + n + '.js'].find(f => fs.existsSync(f)));
const vendor = VENDOR.map(f => fs.readFileSync(f, 'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm, '').trimEnd()).join('\n;\n') + '\n';

const src = fs.readFileSync('vendor/prism-tomorrow.min.css', 'utf8') + '\n' + fs.readFileSync('src/app.css', 'utf8');
const css = await postcss([tailwind('./tailwind.config.cjs')]).process(src, { from: 'src/app.css', to: 'app.css' });

const jsOpts = { minify: true, target: 'esnext', charset: 'utf8', legalComments: 'none' };
const [scenes, js, min] = await Promise.all([
  esbuild.transform(fs.readFileSync('src/scenes.js', 'utf8'), { ...jsOpts, sourcefile: 'src/scenes.js' }),
  esbuild.transform(fs.readFileSync('src/app.jsx', 'utf8'), { loader: 'jsx', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment',
    ...jsOpts, sourcefile: 'src/app.jsx' }),
  esbuild.transform(css.css, { loader: 'css', minify: true, charset: 'utf8', legalComments: 'none' }),
]);
for (const w of [...scenes.warnings, ...js.warnings, ...min.warnings]) console.warn('warning:', w.text, w.location ? `(${w.location.file}:${w.location.line})` : '');
fs.writeFileSync('app.js', scenes.code + js.code);
fs.writeFileSync('app.css', min.code);
fs.writeFileSync('vendor.js', vendor);
await import('./stamp.mjs');
