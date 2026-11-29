/* Tailwind Play config — a file rather than inline script, for the CSP. */
tailwind.config = {
  theme: { extend: {
    colors: {
      ink:  { 950:'var(--bg-app)', 900:'#101012', 800:'var(--bg-surface)', 700:'var(--border)', 600:'var(--border-strong)', 500:'var(--text-muted)' },
      bone: { 50:'#fafaf7', 100:'var(--text-primary)', 200:'var(--text-quaternary)', 300:'var(--text-tertiary)', 400:'var(--text-secondary)' },
    },
    fontFamily: {
      display: ['Fraunces','Georgia','serif'],
      sans:    ['Manrope','system-ui','sans-serif'],
      mono:    ['"JetBrains Mono"','monospace'],
    }
  }}
}
