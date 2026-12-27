import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { I18nProvider, useI18n } from '../i18n';
import { MathText } from '../components/MathText';
import { LandingPage } from '../pages/LandingPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

describe('MathText KaTeX rendering', () => {
  it('renders plain text and inline LaTeX without crashing', () => {
    const { container } = render(
      <MathText text="Find the value of $x^2 + y^2$ when $x = 3$." />
    );
    expect(container.textContent).toContain('Find the value of');
    expect(container.querySelector('.katex')).not.toBeNull();
  });

  it('renders display LaTeX blocks', () => {
    const { container } = render(
      <MathText text="$$\\int_0^1 x^2 dx = \\frac{1}{3}$$" />
    );
    expect(container.querySelector('.katex-display')).not.toBeNull();
  });
});

describe('ThemeContext', () => {
  function ThemeTester() {
    const { theme, toggleTheme } = useTheme();
    return (
      <button type="button" onClick={toggleTheme}>
        Theme: {theme}
      </button>
    );
  }

  it('toggles between light and dark theme and persists to localStorage', () => {
    localStorage.clear();
    render(
      <ThemeProvider>
        <ThemeTester />
      </ThemeProvider>
    );
    const btn = screen.getByRole('button');
    expect(btn.textContent).toContain('light');
    fireEvent.click(btn);
    expect(btn.textContent).toContain('dark');
    expect(localStorage.getItem('jee_cbt_theme')).toBe('dark');
  });
});

describe('I18nProvider', () => {
  function LocaleTester() {
    const { locale, setLocale, t } = useI18n();
    return (
      <div>
        <span>{t.nav.dashboard}</span>
        <button type="button" onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}>
          Switch
        </button>
      </div>
    );
  }

  it('defaults to English and switches to Hindi', () => {
    localStorage.clear();
    render(
      <I18nProvider>
        <LocaleTester />
      </I18nProvider>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Switch'));
    expect(screen.getByText('डैशबोर्ड')).toBeInTheDocument();
  });
});

describe('LandingPage', () => {
  it('renders Easy Learns headline, tagline, and legal links', () => {
    localStorage.clear();
    render(
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <LandingPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    );
    expect(screen.getByRole('heading', { level: 1, name: /Practice like the real exam/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Practicing/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Try Live Demo/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toBeInTheDocument();
  });
});
