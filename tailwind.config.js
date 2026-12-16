/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'alf-bg': 'rgb(var(--alf-bg) / <alpha-value>)',
        'alf-panel': 'rgb(var(--alf-panel) / <alpha-value>)',
        'alf-surface': 'rgb(var(--alf-surface) / <alpha-value>)',
        'alf-border': 'rgb(var(--alf-border) / <alpha-value>)',
        'alf-accent': 'rgb(var(--alf-accent) / <alpha-value>)',
        'alf-cta': 'rgb(var(--alf-cta) / <alpha-value>)',
        'alf-success': 'rgb(var(--alf-success) / <alpha-value>)',
        'alf-danger': 'rgb(var(--alf-danger) / <alpha-value>)',
        'alf-text': 'rgb(var(--alf-text) / <alpha-value>)',
        'alf-muted': 'rgb(var(--alf-muted) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['var(--alf-font-body)'],
        heading: ['var(--alf-font-heading)'],
        mono: ['Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
}
