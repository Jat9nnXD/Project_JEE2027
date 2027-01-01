import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Theme = 'light' | 'dark';
export type ThemePalette = 'cobalt' | 'emerald' | 'amethyst' | 'amber' | 'rose';

export interface PaletteOption {
  id: ThemePalette;
  label: string;
  swatch: string;
  darkSwatch: string;
}

export const THEME_PALETTES: readonly PaletteOption[] = [
  { id: 'cobalt', label: 'Cobalt Paper', swatch: '#2563EB', darkSwatch: '#3B82F6' },
  { id: 'emerald', label: 'Focus Forest', swatch: '#059669', darkSwatch: '#10B981' },
  { id: 'amethyst', label: 'Deep Space', swatch: '#7C3AED', darkSwatch: '#8B5CF6' },
  { id: 'amber', label: 'Warm Study', swatch: '#D97706', darkSwatch: '#F59E0B' },
  { id: 'rose', label: 'Sunset Desk', swatch: '#E11D48', darkSwatch: '#F43F5E' },
] as const;

export interface ThemeOrigin {
  x: number;
  y: number;
}

interface ThemeContextValue {
  theme: Theme;
  palette: ThemePalette;
  toggleTheme: (origin?: ThemeOrigin | React.MouseEvent<HTMLElement>) => void;
  setTheme: (theme: Theme) => void;
  setPalette: (palette: ThemePalette) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
const THEME_KEY = 'jee_cbt_theme';
const PALETTE_KEY = 'jee_cbt_palette';

const VALID_PALETTES: readonly ThemePalette[] = ['cobalt', 'emerald', 'amethyst', 'amber', 'rose'];

function extractOrigin(origin?: ThemeOrigin | React.MouseEvent<HTMLElement>): ThemeOrigin {
  if (origin && 'currentTarget' in origin) {
    const rect = origin.currentTarget.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  if (origin && typeof origin.x === 'number' && typeof origin.y === 'number') {
    return origin;
  }
  return { x: window.innerWidth - 48, y: 28 };
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [palette, setPaletteState] = useState<ThemePalette>(() => {
    const saved = localStorage.getItem(PALETTE_KEY) as ThemePalette | null;
    if (saved && VALID_PALETTES.includes(saved)) return saved;
    return 'cobalt';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    localStorage.setItem(PALETTE_KEY, palette);
  }, [palette]);

  const toggleTheme = useCallback((origin?: ThemeOrigin | React.MouseEvent<HTMLElement>) => {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    const doc = document as ViewTransitionDocument;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!doc.startViewTransition || prefersReduced) {
      setThemeState(next);
      return;
    }

    const { x, y } = extractOrigin(origin);
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(THEME_KEY, next);
      setThemeState(next);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 460,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Ignore aborted view transitions on rapid toggles
      });
  }, [theme]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const setPalette = useCallback((next: ThemePalette) => setPaletteState(next), []);
  const value = useMemo(
    () => ({ theme, palette, toggleTheme, setTheme, setPalette }),
    [theme, palette, toggleTheme, setTheme, setPalette]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

