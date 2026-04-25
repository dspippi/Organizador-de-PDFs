import type { Config } from 'tailwindcss'

export default {
  content: ['./src/renderer/src/**/*.{js,ts,jsx,tsx}', './src/renderer/index.html'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Backgrounds (dark mode)
        base: '#09090b',      // zinc-950 — deepest background
        surface: '#18181b',   // zinc-900 — cards, panels
        raised: '#27272a',    // zinc-800 — hover states, inputs
        border: '#3f3f46',    // zinc-700 — borders
        // Accent
        accent: {
          DEFAULT: '#8b5cf6', // violet-500
          hover: '#7c3aed',   // violet-600
          muted: '#4c1d95',   // violet-900 — subtle backgrounds
        },
        // Text
        primary: '#fafafa',   // zinc-50
        secondary: '#a1a1aa', // zinc-400
        muted: '#52525b',     // zinc-600
        // Status
        danger: '#ef4444',    // red-500
        success: '#10b981',   // emerald-500
        warning: '#f59e0b',   // amber-500
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 150ms ease-out',
        'slide-in-right': 'slideInRight 200ms ease-out',
        'slide-in-left': 'slideInLeft 200ms ease-out',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideInRight: { from: { transform: 'translateX(8px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        slideInLeft: { from: { transform: 'translateX(-8px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
      },
    },
  },
  plugins: [],
} satisfies Config
