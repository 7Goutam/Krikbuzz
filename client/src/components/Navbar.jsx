import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, Menu, Radio, ShieldCheck, Trophy, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = (active) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30'
        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-pitch-border/80 bg-[#070b14]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/20 transition group-hover:scale-105">
            <Radio className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-white">
              <span>Krikbuzz</span>
              <span className="text-emerald-400">Live</span>
            </div>
            <p className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400 sm:block">
              AI Match Centre
            </p>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-2 md:flex">
          <Link to="/" className={navLinkClass(location.pathname === '/' || location.pathname === '/matches/demo')}>
            <span className="h-2 w-2 rounded-full bg-red-500 animate-live-pulse" />
            Live Match
          </Link>
          <Link to="/matches" className={navLinkClass(location.pathname === '/matches')}>
            <Trophy className="h-4 w-4" />
            Matches
          </Link>
        </nav>

        {/* Desktop Auth Area */}
        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-pitch-border bg-pitch-surface px-3 py-1.5 text-sm">
                {isAdmin ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <User className="h-4 w-4 text-slate-400" />
                )}
                <span className="font-medium text-slate-100">{user.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700/80 text-slate-300'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                Join Free
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-pitch-border bg-pitch-surface text-slate-200 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-pitch-border bg-pitch-surface px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(location.pathname === '/' || location.pathname === '/matches/demo')}
            >
              <span className="h-2 w-2 rounded-full bg-red-500 animate-live-pulse" />
              Live Match
            </Link>
            <Link
              to="/matches"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass(location.pathname === '/matches')}
            >
              <Trophy className="h-4 w-4" />
              Matches
            </Link>

            <div className="my-1 border-t border-pitch-border" />

            {isAuthenticated ? (
              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-white">{user.name}</span>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-400">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-slate-700 py-2 text-center text-sm font-medium text-slate-200"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-emerald-500 py-2 text-center text-sm font-bold text-slate-950"
                >
                  Join Free
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
