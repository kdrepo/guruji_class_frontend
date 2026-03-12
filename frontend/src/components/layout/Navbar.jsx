import { Link } from 'react-router-dom';
import {
  BookCopy,
  BookOpenText,
  LogIn,
  MoonStar,
  Search,
  SunMedium,
  UserCircle2,
} from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

const Navbar = () => {
  const { mode, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="flex shrink-0 items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl border"
            style={{
              borderColor: 'var(--color-border)',
              background: 'var(--color-surfaceSoft)',
              color: 'var(--color-brandStrong)',
            }}
          >
            <BookOpenText size={20} />
          </span>
          <span className="hidden sm:block">
            <span className="text-display block text-xl font-semibold tracking-tight">
              Guruji Classes
            </span>
            <span className="block text-xs text-[var(--color-textMuted)]">
              Lecture Knowledge Base
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link to="/books" className="ui-button-ghost !px-3" aria-label="Open books">
            <BookCopy size={16} />
          </Link>

          <Link to="/search" className="ui-button-ghost !px-3">
            <Search size={16} />
          </Link>

          {!user ? (
            <Link to="/login" className="ui-button-ghost">
              <LogIn size={16} />
              Login
            </Link>
          ) : null}

          <button
            onClick={toggleTheme}
            className="ui-button-ghost !px-3"
            aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
          >
            {mode === 'dark' ? <SunMedium size={16} /> : <MoonStar size={16} />}
          </button>

          {user ? (
            <Link to="/dashboard" className="ui-button-ghost !px-3" aria-label="Open profile">
              <UserCircle2 size={17} />
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
