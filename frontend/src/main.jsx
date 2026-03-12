import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { useThemeStore } from './store/themeStore';
import { injectDesignSystemStyles } from './theme/designSystem';

injectDesignSystemStyles();

const ThemeProvider = ({ children }) => {
  const mode = useThemeStore((state) => state.mode);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(mode);
    root.style.colorScheme = mode;
  }, [mode]);

  return <>{children}</>;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>
);
