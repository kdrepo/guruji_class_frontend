import { designSystem } from './src/theme/designSystem.js';

const semanticColors = {
  primary: 'var(--color-brand)',
  secondary: 'var(--color-brandSoft)',
  backgroundLight: 'var(--color-bg)',
  backgroundDark: 'var(--color-bg)',
  cardLight: 'var(--color-surface)',
  cardDark: 'var(--color-surface)',
  textLight: 'var(--color-text)',
  textDark: 'var(--color-text)',
  textSecondaryLight: 'var(--color-textMuted)',
  textSecondaryDark: 'var(--color-textMuted)',
  borderLight: 'var(--color-border)',
  borderDark: 'var(--color-border)',
  accent: 'var(--color-brandStrong)',
  success: 'var(--color-success)',
  danger: 'var(--color-error)',
  warning: 'var(--color-warning)',
};

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: semanticColors,
      fontFamily: {
        sans: [designSystem.typography.body],
        display: [designSystem.typography.display],
        mono: [designSystem.typography.mono],
      },
      spacing: designSystem.spacing,
      borderRadius: designSystem.radius,
      boxShadow: designSystem.shadows,
    },
  },
  plugins: [],
};
