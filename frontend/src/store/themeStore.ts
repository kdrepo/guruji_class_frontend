import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getSystemTheme } from '../theme/designSystem';

type ThemeMode = 'light' | 'dark';

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const getInitialMode = (): ThemeMode => {
  if (typeof window === 'undefined') {
    return 'light';
  }
  return getSystemTheme();
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: getInitialMode(),
      setMode: (mode) => set({ mode }),
      toggleTheme: () => {
        const nextMode = get().mode === 'light' ? 'dark' : 'light';
        set({ mode: nextMode });
      },
    }),
    {
      name: 'theme-storage',
    },
  )
);
