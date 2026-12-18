import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        'adm-sans': ['Instrument Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        'adm-serif': ['Instrument Serif', 'Georgia', 'serif'],
        'adm-mono': ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
        },
        // Plateforme d'administration : les valeurs vivent dans admin.css (variables CSS, canaux RGB pour l'opacité).
        adm: {
          paper: 'rgb(var(--adm-paper) / <alpha-value>)',
          panel: 'rgb(var(--adm-panel) / <alpha-value>)',
          sunken: 'rgb(var(--adm-sunken) / <alpha-value>)',
          ink: 'rgb(var(--adm-ink) / <alpha-value>)',
          mute: 'rgb(var(--adm-mute) / <alpha-value>)',
          faint: 'rgb(var(--adm-faint) / <alpha-value>)',
          line: 'rgb(var(--adm-line) / <alpha-value>)',
          hair: 'rgb(var(--adm-hair) / <alpha-value>)',
          accent: 'rgb(var(--adm-accent) / <alpha-value>)',
          'accent-soft': 'rgb(var(--adm-accent-soft) / <alpha-value>)',
          ok: 'rgb(var(--adm-ok) / <alpha-value>)',
          warn: 'rgb(var(--adm-warn) / <alpha-value>)',
          bad: 'rgb(var(--adm-bad) / <alpha-value>)',
          info: 'rgb(var(--adm-info) / <alpha-value>)',
        },
        ink: {
          950: '#F7F6F4',
          900: '#ffffff',
          800: '#f5f5f4',
        },
        // Le site vitrine : valeurs claires/sombres dans globals.css (variables), pour que `dark` fonctionne sans doubler chaque classe.
        stone: {
          50: 'rgb(var(--stone-50) / <alpha-value>)',
          100: 'rgb(var(--stone-100) / <alpha-value>)',
          200: 'rgb(var(--stone-200) / <alpha-value>)',
          300: 'rgb(var(--stone-300) / <alpha-value>)',
          400: 'rgb(var(--stone-400) / <alpha-value>)',
          500: 'rgb(var(--stone-500) / <alpha-value>)',
          600: 'rgb(var(--stone-600) / <alpha-value>)',
          700: 'rgb(var(--stone-700) / <alpha-value>)',
          800: 'rgb(var(--stone-800) / <alpha-value>)',
          900: 'rgb(var(--stone-900) / <alpha-value>)',
          950: 'rgb(var(--stone-950) / <alpha-value>)',
        },
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
      },
      backgroundImage: {
        'hero-gradient':
          'radial-gradient(ellipse 80% 60% at 50% -20%, rgba(249,115,22,0.12), transparent), radial-gradient(ellipse 60% 40% at 80% 50%, rgba(251,146,60,0.06), transparent)',
        'card-glow': 'linear-gradient(135deg, rgba(255,255,255,1) 0%, rgba(247,246,244,1) 100%)',
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(249,115,22,0.28)',
        'glow-sm': '0 0 20px -5px rgba(249,115,22,0.2)',
      },
      animation: {
        'fade-up': 'fadeUp 0.6s ease-out forwards',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
