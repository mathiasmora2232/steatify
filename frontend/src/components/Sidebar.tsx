'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Gamepad2, Home, Menu, Trophy, UserRound, X, LogOut } from 'lucide-react';
import { api } from '@/lib/api';
import { computeLevel } from '@/lib/level';
import { navIcon } from '@/lib/icons';
import { LogoWordmark } from './Logo';
import { NotificationBell } from './NotificationBell';
import { GlobalSearch } from './GlobalSearch';

interface NavItem {
  href: string;
  label: string;
  adminOnly?: boolean;
  badgeKey?: 'steamUpdates';
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Inicio',
    items: [
      { href: '/dashboard', label: 'Resumen' },
      { href: '/dashboard/wrapped', label: 'Wrapped' },
      { href: '/dashboard/activity', label: 'Actividad' },
    ],
  },
  {
    title: 'Música',
    items: [
      { href: '/dashboard/dna', label: 'ADN Musical' },
      { href: '/dashboard/rankings', label: 'Rankings' },
      { href: '/dashboard/eras', label: 'Eras' },
      { href: '/dashboard/trends', label: 'Tendencias' },
      { href: '/dashboard/graveyard', label: 'Cementerio' },
      { href: '/dashboard/insights', label: 'Insights IA' },
    ],
  },
  {
    title: 'Gaming',
    items: [
      { href: '/dashboard/steam', label: 'Steam' },
      { href: '/dashboard/steam/updates', label: 'Actualizaciones', badgeKey: 'steamUpdates' },
      { href: '/dashboard/steam/achievements', label: 'Logros Steam' },
    ],
  },
  {
    title: 'Social',
    items: [
      { href: '/dashboard/versus', label: 'Tú vs Tú' },
      { href: '/dashboard/social', label: 'Social' },
      { href: '/dashboard/achievements', label: 'Logros' },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { href: '/dashboard/settings', label: 'Ajustes' },
      { href: '/dashboard/admin', label: 'Admin', adminOnly: true },
    ],
  },
];

const MOBILE_TABS = [
  { href: '/dashboard', label: 'Inicio', icon: Home },
  { href: '/dashboard/steam', label: 'Steam', icon: Gamepad2 },
  { href: '/dashboard/rankings', label: 'Rankings', icon: Trophy },
  { href: '/dashboard/activity', label: 'Actividad', icon: Activity },
];

function NavLinks({ pathname, onNavigate, isAdmin }: { pathname: string; onNavigate?: () => void; isAdmin?: boolean }) {
  const { data: conns } = useSWR('connections', api.connections);
  const { data: updates } = useSWR(
    conns?.steam.connected ? 'steam:updates:30:true' : null,
    () => api.steamUpdates(30, true),
  );
  const missedCount = updates?.summary.gamesWithMissedUpdates ?? 0;

  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => !item.adminOnly || isAdmin);
        if (items.length === 0) return null;
        return (
          <div key={group.title} className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-muted)]/60">
              {group.title}
            </p>
            {items.map((item) => {
              const active = pathname === item.href;
              const IconCmp = navIcon[item.href];
              const badge = item.badgeKey === 'steamUpdates' && missedCount > 0 ? missedCount : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                    active
                      ? 'bg-[var(--color-surface-2)] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-[var(--color-muted)] hover:bg-[var(--color-surface-2)]/50 hover:text-white'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden
                      className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-[var(--color-accent)]"
                    />
                  )}
                  {IconCmp && (
                    <IconCmp
                      className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[var(--color-accent)]' : ''}`}
                      strokeWidth={active ? 2.2 : 1.9}
                      aria-hidden
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f59e0b]/20 px-1.5 text-[10px] font-bold tabular-nums text-[#f59e0b]">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

function ProfileFooter() {
  const { data: user } = useSWR('me', api.me);
  const { data: conns } = useSWR('connections', api.connections);
  const { data: dna } = useSWR('dna', api.musicDna);
  const { data: steam } = useSWR('steam:stats', api.steamStats);

  const level = computeLevel(dna?.totals.plays ?? 0, dna?.totals.minutes ?? 0, steam?.totalHours ?? 0);
  const name = user?.displayName ?? user?.username ?? 'Tú';

  return (
    <Link
      href={user?.username ? '/dashboard/profile' : '/dashboard/settings'}
      className="mt-3 block rounded-2xl border bg-[var(--color-surface-2)]/40 p-3 transition hover:border-[var(--color-accent)]/40"
    >
      <div className="flex items-center gap-3">
        {user?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-accent)]/20 text-sm font-bold text-[var(--color-accent)]">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{name}</p>
          <p className="text-xs text-[var(--color-accent)]">Lv. {level.level} · {level.rarity}</p>
        </div>
      </div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-2)]"
          style={{ width: `${level.progress * 100}%` }}
        />
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-[var(--color-muted)]">
        <Dot on={conns?.spotify.connected} label="Spotify" />
        <Dot on={conns?.steam.connected} label="Steam" />
      </div>
    </Link>
  );
}

async function doLogout() {
  try {
    await api.logout();
  } catch {
    /* ignore — clear client state regardless */
  }
  window.location.href = '/login';
}

function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      onClick={() => { setBusy(true); void doLogout(); }}
      disabled={busy}
      className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-rose)]/10 hover:text-[var(--color-rose)] disabled:opacity-50"
    >
      <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
      {busy ? 'Cerrando…' : 'Cerrar sesión'}
    </button>
  );
}

/** Desktop sidebar — hidden on mobile (see MobileNav for the small-screen menu). */
export function Sidebar() {
  const pathname = usePathname();
  const { data: me } = useSWR('me', api.me);
  const isAdmin = me?.role === 'ADMIN' || me?.role === 'SUPER_ADMIN';
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-[var(--color-surface)]/60 p-5 backdrop-blur md:flex">
      <div className="mb-4 flex items-center justify-between px-1">
        <Link href="/dashboard">
          <LogoWordmark size={26} />
        </Link>
        <NotificationBell />
      </div>
      <GlobalSearch />
      <NavLinks pathname={pathname} isAdmin={isAdmin} />
      <ProfileFooter />
      <LogoutButton />
    </aside>
  );
}

/** Mobile top bar, bottom tabs and slide-in drawer. Hidden on desktop. */
export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { data: me } = useSWR('me', api.me);
  const isAdmin = me?.role === 'ADMIN' || me?.role === 'SUPER_ADMIN';

  // Close the drawer whenever the route changes + lock body scroll while open.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b bg-[var(--color-surface)]/80 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur md:hidden">
        <Link href="/dashboard">
          <LogoWordmark size={24} />
        </Link>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <Link
            href="/dashboard/profile"
            aria-label="Ir a tu perfil"
            aria-current={pathname === '/dashboard/profile' ? 'page' : undefined}
            className="order-last ml-1 flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border bg-[var(--color-surface-2)] text-sm font-semibold text-[var(--color-accent)] transition hover:border-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
          >
            {me?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              (me?.displayName?.trim() || me?.username)?.charAt(0).toUpperCase() || <UserRound className="h-5 w-5" aria-hidden />
            )}
          </Link>
          <button
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={open}
            aria-controls="mobile-navigation-menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl border text-[var(--color-muted)] transition hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-[var(--color-surface)]/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg md:hidden"
      >
        {MOBILE_TABS.map(({ href, label, icon: IconCmp }) => {
          const active = href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
                active ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]' : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              <IconCmp className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} aria-hidden />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
            />
            <motion.aside
              id="mobile-navigation-menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-xs flex-col border-r bg-[var(--color-surface)] p-5 md:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <Link href="/dashboard" onClick={() => setOpen(false)}>
                  <LogoWordmark size={26} />
                </Link>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar menú"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border text-[var(--color-muted)] transition hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <GlobalSearch />
              <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} isAdmin={isAdmin} />
              <ProfileFooter />
              <LogoutButton />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Dot({ on, label }: { on?: boolean; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-muted)]/40'}`} />
      {label}
    </span>
  );
}
