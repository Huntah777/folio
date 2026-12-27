/* Tailwind, compiled at build time into app.css rather than by the Play CDN in
   the browser, which rebuilt the stylesheet on every launch and watched the
   page to rebuild it on every render. Same version (3.4.17) and theme as
   before. Classes are found by scanning these files, so a class name must
   appear whole in them: `bg-${x}` built at runtime would not be found. */
module.exports = {
  content: ['./index.html', './boot.js', './src/**/*.jsx'],
  theme: { extend: {
    colors: {
      ink:  { 950:'var(--bg-app)', 900:'#101012', 800:'var(--bg-surface)', 700:'var(--border)', 600:'var(--border-strong)', 500:'var(--text-muted)' },
      bone: { 50:'#fafaf7', 100:'var(--text-primary)', 200:'var(--text-quaternary)', 300:'var(--text-tertiary)', 400:'var(--text-secondary)' },
    },
    fontFamily: {
      display: ['Fraunces','Georgia','serif'],
      sans:    ['Manrope','system-ui','sans-serif'],
      mono:    ['"JetBrains Mono"','monospace'],
    },
  } },
};
