import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon, IconButton, Badge } from './ui';
import { roleLabel } from '../lib/utils';
import { LanguageSwitch, useI18n } from '../lib/i18n';

const NAV = [
  { to: '/records', label: 'nav.records', icon: 'money' },
  { to: '/persons', label: 'nav.persons', icon: 'person' },
  { to: '/users', label: 'nav.users', icon: 'users', admin: true },
  { to: '/settings', label: 'nav.settings', icon: 'cog', admin: true },
];

export default function Layout() {
  const { profile, isAdmin, logout } = useAuth();
  const { t } = useI18n();
  const items = NAV.filter((n) => !n.admin || isAdmin);

  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-e border-slate-200 bg-white md:flex">
        <Brand className="px-5 py-5" />
        <nav className="flex-1 space-y-1 px-3">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              <Icon name={n.icon} /> {t(n.label)}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-sm font-semibold">{profile?.name}</p>
          <p className="truncate text-xs text-slate-500">{profile?.email}</p>
          <LanguageSwitch className="mt-3 w-full justify-center" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge color={isAdmin ? 'violet' : 'slate'}>{roleLabel(profile?.role)}</Badge>
            <button type="button" onClick={logout} className="flex items-center gap-1 text-sm text-slate-500 hover:text-red-600">
              <Icon name="logout" className="h-4 w-4 rtl:rotate-180" /> {t('c.logout')}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <LanguageSwitch className="me-1" />
            <div className="hidden text-end leading-tight min-[400px]:block">
              <p className="max-w-[9rem] truncate text-sm font-semibold">{profile?.name}</p>
              <p className="text-xs text-slate-500">{roleLabel(profile?.role)}</p>
            </div>
            <IconButton title={t('c.logout')} onClick={logout}><Icon name="logout" className="h-5 w-5 rtl:rotate-180" /></IconButton>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-6 md:pb-8 md:pt-8">
          <Outlet />
        </main>

        {/* Mobile bottom navigation */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white md:hidden">
          <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {items.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                    isActive ? 'text-brand-700' : 'text-slate-500'
                  }`}
              >
                <Icon name={n.icon} className="h-6 w-6" />
                {t(n.label)}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

export function Brand({ className = '' }) {
  const { t } = useI18n();
  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      <img src="/favicon.svg" alt="" className="h-8 w-8 shrink-0" />
      <span className="truncate text-base font-bold text-slate-900">{t('app.name')}</span>
    </div>
  );
}
