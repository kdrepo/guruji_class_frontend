export const designSystem = {
  typography: {
    body: '"Plus Jakarta Sans", "Segoe UI", sans-serif',
    display: '"Fraunces", Georgia, serif',
    mono: '"JetBrains Mono", Consolas, monospace',
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    '2xl': '3rem',
  },
  radius: {
    sm: '0.625rem',
    md: '0.875rem',
    lg: '1.25rem',
    xl: '1.75rem',
    full: '9999px',
  },
  shadows: {
    sm: '0 10px 10px -24px rgba(18, 18, 23, 0.45)',
    md: '0 28px 30px -28px rgba(18, 18, 23, 0.35)',
    lg: '0 45px 50px -36px rgba(18, 18, 23, 0.5)',
  },
  motion: {
    fast: '160ms ease',
    normal: '240ms ease',
  },
  themes: {
    light: {
      bg: '#fffaf4',
      bgElevated: '#fff3e4',
      surface: '#ffffff',
      surfaceSoft: '#fff7ee',
      surfaceInverse: '#2b1a0f',
      text: '#2a2117',
      textMuted: '#6e5f52',
      textFaint: '#998473',
      textInverse: '#fffdf9',
      border: '#ecd8c4',
      brand: '#ef8b31',
      brandStrong: '#dc6a12',
      brandSoft: '#f9b774',
      brandContrast: '#fffaf5',
      heroStart: '#ffe0bb',
      heroEnd: '#ffd3a1',
      bgGlowLeft: 'rgba(239, 139, 49, 0.18)',
      bgGlowRight: 'rgba(220, 106, 18, 0.14)',
      success: '#1f8f59',
      warning: '#c17800',
      error: '#bf3f34',
      info: '#1f6f8f',
      focus: '#f09b45',
    },
    dark: {
      bg: '#120d09',
      bgElevated: '#1b130e',
      surface: '#211813',
      surfaceSoft: '#2a1f19',
      surfaceInverse: '#fff5ea',
      text: '#f7e7d5',
      textMuted: '#c7b29d',
      textFaint: '#947d68',
      textInverse: '#1b120c',
      border: '#3b2c22',
      brand: '#f6a04e',
      brandStrong: '#ffbc74',
      brandSoft: '#9f5a23',
      brandContrast: '#2c190d',
      heroStart: '#5a3214',
      heroEnd: '#7b4318',
      bgGlowLeft: 'rgba(246, 160, 78, 0.16)',
      bgGlowRight: 'rgba(123, 67, 24, 0.28)',
      success: '#43b97f',
      warning: '#f0b356',
      error: '#eb7f74',
      info: '#5eb0cf',
      focus: '#ffb46e',
    },
  },
};

const toCssVarLines = (tokens, prefix = '') =>
  Object.entries(tokens).map(([key, value]) => `  --${prefix}${key}: ${value};`);

const sharedCssVars = {
  'font-body': designSystem.typography.body,
  'font-display': designSystem.typography.display,
  'font-mono': designSystem.typography.mono,
  'radius-sm': designSystem.radius.sm,
  'radius-md': designSystem.radius.md,
  'radius-lg': designSystem.radius.lg,
  'radius-xl': designSystem.radius.xl,
  'radius-full': designSystem.radius.full,
  'shadow-sm': designSystem.shadows.sm,
  'shadow-md': designSystem.shadows.md,
  'shadow-lg': designSystem.shadows.lg,
  'motion-fast': designSystem.motion.fast,
  'motion-normal': designSystem.motion.normal,
};

export const buildDesignSystemStylesheet = () => {
  const rootCss = [
    ...toCssVarLines(sharedCssVars),
    ...toCssVarLines(designSystem.themes.light, 'color-'),
  ].join('\n');

  const themeCss = Object.entries(designSystem.themes)
    .map(([themeName, themeTokens]) => {
      return `html.${themeName}, :root.${themeName} {\n${toCssVarLines(themeTokens, 'color-').join('\n')}\n}`;
    })
    .join('\n\n');

  return `:root {\n${rootCss}\n}\n\n${themeCss}\n`;
};

export const injectDesignSystemStyles = () => {
  if (typeof document === 'undefined') {
    return;
  }

  const styleId = 'design-system-tokens';
  const stylesheet = buildDesignSystemStylesheet();
  let styleTag = document.getElementById(styleId);

  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = styleId;
    document.head.appendChild(styleTag);
  }

  styleTag.textContent = stylesheet;
};

export const getSystemTheme = () => {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
};
