'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import type { SteamGame } from '@/lib/api';
import { CountUp } from '@/components/CountUp';
import { gameState, STATE_META } from '@/lib/steam-derive';

export function StatCard({
  icon: IconCmp,
  color,
  value,
  suffix,
  label,
  sub,
  accent,
}: {
  icon: LucideIcon;
  color: string;
  value: number;
  suffix?: string;
  label: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl border bg-[var(--color-surface)] p-5"
      style={accent ? { boxShadow: `inset 0 0 60px -30px ${color}` } : undefined}
    >
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color }}>
        <IconCmp className="h-4 w-4" /> {label}
      </div>
      <p className="text-3xl font-black text-white">
        <CountUp value={value} />
        {suffix}
      </p>
      {sub && <p className="mt-0.5 text-xs text-[var(--color-muted)]">{sub}</p>}
    </motion.div>
  );
}

/** Dense metric cell for the Profile Snapshot grid (SteamDB-style). */
export function SnapCell({
  icon: IconCmp,
  color,
  value,
  prefix,
  suffix,
  label,
  sub,
  money,
}: {
  icon: LucideIcon;
  color: string;
  value: number;
  prefix?: string;
  suffix?: string;
  label: string;
  sub?: string;
  money?: boolean;
}) {
  return (
    <div className="bg-[var(--color-surface)] p-4">
      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color }}>
        <IconCmp className="h-3.5 w-3.5" /> {label}
      </div>
      <p className="text-2xl font-black tabular-nums text-white">
        {prefix}
        {money ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : <CountUp value={value} />}
        {suffix && <span className="text-base font-bold text-[var(--color-muted)]">{suffix}</span>}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">{sub}</p>}
    </div>
  );
}

/** A single recommendation row: thumbnail + name + "why" + a signal badge. */
export function RecRow({
  g,
  reason,
  delay,
  badge,
  badgeIcon: BadgeIcon,
  badgeColor,
}: {
  g: SteamGame;
  reason: string;
  delay: number;
  badge: string;
  badgeIcon: LucideIcon;
  badgeColor: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay }}>
      <Link
        href={`/dashboard/steam/game/${g.appId}`}
        className="group flex items-center gap-3 rounded-2xl border border-transparent bg-[var(--color-surface-2)]/30 p-2 transition hover:border-[var(--color-accent)]/40 hover:bg-[var(--color-surface-2)]/60"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.headerUrl} alt="" loading="lazy" className="h-12 w-[88px] shrink-0 rounded-lg object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{g.name}</p>
          <p className="line-clamp-2 text-[11px] leading-snug text-[var(--color-muted)]">{reason}</p>
        </div>
        <span
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold tabular-nums"
          style={{ background: `${badgeColor}22`, color: badgeColor }}
        >
          <BadgeIcon className="h-3.5 w-3.5" /> {badge}
        </span>
      </Link>
    </motion.div>
  );
}

export function DbgStat({ label, value, accent, rose }: { label: string; value: string; accent?: boolean; rose?: boolean }) {
  return (
    <div className="rounded-xl border bg-[var(--color-surface-2)]/30 p-3">
      <p className="text-[10px] uppercase tracking-wide text-[var(--color-muted)]">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold ${rose ? 'text-[var(--color-rose)]' : accent ? 'text-[var(--color-accent)]' : 'text-white'}`}>{value}</p>
    </div>
  );
}

export function Mini({ value, label, color, sub }: { value: number; label: string; color: string; sub?: string }) {
  return (
    <div className="rounded-2xl border bg-[var(--color-surface-2)]/40 p-4 text-center">
      <p className="text-2xl font-bold" style={{ color }}>
        <CountUp value={value} />
      </p>
      <p className="mt-0.5 text-xs text-[var(--color-muted)]">{label}</p>
      {sub && <p className="text-[10px] text-[var(--color-muted)]/70">{sub}</p>}
    </div>
  );
}

export function MarketCol({
  title,
  icon: IconCmp,
  color,
  empty,
  children,
}: {
  title: string;
  icon: LucideIcon;
  color: string;
  empty: string;
  children: React.ReactNode;
}) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <div className="rounded-3xl border bg-[var(--color-surface)] p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color }}>
        <IconCmp className="h-4 w-4" /> {title}
      </h3>
      <div className="space-y-2">{hasChildren ? children : <p className="text-sm text-[var(--color-muted)]">{empty}</p>}</div>
    </div>
  );
}

export function MomentumCol({
  title,
  icon: IconCmp,
  color,
  games,
  note,
  empty,
  showWeeks,
  showGained,
}: {
  title: string;
  icon: LucideIcon;
  color: string;
  games: (SteamGame & { gainedHours?: number })[];
  note: string;
  empty: string;
  showWeeks?: boolean;
  showGained?: boolean;
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color }}>
        <IconCmp className="h-4 w-4" /> {title}
      </p>
      <p className="mb-3 text-[10px] text-[var(--color-muted)]/70">{note}</p>
      {games.length === 0 ? (
        <p className="text-xs text-[var(--color-muted)]">{empty}</p>
      ) : (
        <div className="space-y-2">
          {games.slice(0, 6).map((g, i) => (
            <motion.div key={g.appId} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
              <Link
                href={`/dashboard/steam/game/${g.appId}`}
                className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-[var(--color-surface-2)]/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.iconUrl ?? g.headerUrl} alt="" loading="lazy" className="h-9 w-9 rounded-md object-cover" />
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{g.name}</p>
                <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color }}>
                  {showGained ? `+${g.gainedHours ?? 0}h` : showWeeks ? `${g.hours2Weeks}h` : `${g.hoursForever}h`}
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MarketRow({ g, color, note, delay }: { g: SteamGame; color: string; note: string; delay: number }) {
  return (
    <motion.a
      href={`https://store.steampowered.com/app/${g.appId}`}
      target="_blank"
      rel="noreferrer"
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-[var(--color-surface-2)]/50"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={g.iconUrl ?? g.headerUrl} alt="" className="h-10 w-10 rounded-md object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{g.name}</p>
        <p className="truncate text-xs" style={{ color }}>{note}</p>
      </div>
      <span className="shrink-0 text-sm font-bold tabular-nums text-[var(--color-muted)]">{g.hoursForever}h</span>
    </motion.a>
  );
}

export function GameCard({ g, delay, showState }: { g: SteamGame; delay: number; showState?: boolean }) {
  const state = gameState(g);
  const meta = STATE_META[state];
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay }} whileHover={{ y: -3 }}>
      <Link
        href={`/dashboard/steam/game/${g.appId}`}
        className="group relative block overflow-hidden rounded-2xl border bg-[var(--color-surface)] transition hover:border-[var(--color-accent)]/50"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.headerUrl} alt={g.name} className="aspect-[460/215] w-full object-cover" loading="lazy" />
        {showState && (
          <span
            className="absolute right-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur"
            style={{ background: `${meta.color}28`, color: meta.color }}
          >
            <meta.icon className="h-3 w-3" /> {meta.label}
          </span>
        )}
        <div className="p-3">
          <p className="truncate text-sm font-medium text-white">{g.name}</p>
          <p className="text-xs text-[var(--color-accent)]">{g.hoursForever > 0 ? `${g.hoursForever.toLocaleString()} h` : 'Sin jugar'}</p>
        </div>
      </Link>
    </motion.div>
  );
}
