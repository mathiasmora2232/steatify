'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { motion } from 'framer-motion';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Gem,
  History,
  Percent,
  RefreshCw,
  Search,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { api, type SteamAchievementGameSummary, type SteamAchievementTimelineItem } from '@/lib/api';
import { CountUp } from '@/components/CountUp';
import { fecha } from '@/lib/format';

type Tab = 'history' | 'games';
type Filter = 'all' | 'perfect' | 'progress' | 'rare';

function rarityColor(pct: number | null): string {
  if (pct == null) return '#8b8f9c';
  if (pct < 5) return '#fbbf24'; // ultra rare
  if (pct < 15) return '#a78bfa'; // rare
  if (pct < 35) return '#38bdf8'; // uncommon
  return '#34d399';
}

function fmtMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1).toLocaleDateString('es', { month: 'short', year: '2-digit' });
}

export default function SteamAchievementsPage() {
  const [tab, setTab] = useState<Tab>('history');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);

  const account = useSWR('steam:me', api.steamMe);
  const data = useSWR(account.data ? 'steam:achievements' : null, api.steamAchievements);
  const library = useSWR(account.data ? 'steam:library' : null, api.steamLibrary);

  async function refreshBatch() {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const res = await api.steamRefreshAchievements({ limit: 15 });
      await data.mutate();
      setRefreshMsg(
        res.checked === 0
          ? 'Tus juegos prioritarios ya tenían sus logros sincronizados recientemente.'
          : `Revisados ${res.checked} juegos · ${res.gamesWithAchievements} con logros · ${res.unlockedTotal} desbloqueados registrados${res.rateLimited ? ' (Steam limitó temporalmente las peticiones)' : ''}.`,
      );
    } catch (e) {
      setRefreshMsg(e instanceof Error ? e.message : 'No se pudieron sincronizar los logros.');
    } finally {
      setRefreshing(false);
    }
  }

  async function checkSingleGame(appId: number) {
    setCheckingId(appId);
    try {
      await api.steamGameAchievements(appId, true);
      await data.mutate();
    } finally {
      setCheckingId(null);
    }
  }

  const summary = data.data?.summary;
  const monthly = data.data?.monthly ?? [];
  const rarest = data.data?.rarest ?? [];
  const timeline = data.data?.timeline ?? [];
  const games = data.data?.games ?? [];

  const filteredTimeline = useMemo(() => {
    const q = query.trim().toLowerCase();
    return timeline.filter((item) => {
      if (q && !item.gameName.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) return false;
      if (filter === 'rare' && (item.globalPct == null || item.globalPct >= 15)) return false;
      return true;
    });
  }, [timeline, query, filter]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter((g) => {
      if (q && !g.name.toLowerCase().includes(q)) return false;
      if (filter === 'perfect') return g.total > 0 && g.unlocked >= g.total;
      if (filter === 'progress') return g.unlocked > 0 && g.unlocked < g.total;
      return true;
    });
  }, [games, query, filter]);

  const uncheckedMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const checkedIds = new Set(games.map((g) => g.appId));
    return (library.data ?? [])
      .filter((g) => g.hoursForever > 0 && !checkedIds.has(g.appId) && g.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [library.data, games, query]);

  if (account.data === null) {
    return (
      <div className="mx-auto max-w-2xl">
        <Back />
        <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-[var(--color-muted)]">
          Conecta tu cuenta de Steam para ver tu histórico de logros.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl pb-12">
      <Back />

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Trophy className="h-7 w-7 text-[#f59e0b]" /> Logros de Steam
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Tu histórico real de desbloqueos, juegos completados al 100% y logros más raros.
          </p>
        </div>
        <button
          onClick={refreshBatch}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Sincronizando…' : 'Sincronizar logros'}
        </button>
      </header>

      {refreshMsg && (
        <p className="mb-5 rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-4 py-2.5 text-xs text-[var(--color-text)]">
          {refreshMsg}
        </p>
      )}

      {/* KPI Summary */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Trophy}
          color="#f59e0b"
          value={summary?.totalUnlocked ?? 0}
          label="Desbloqueados"
          sub={`de ${summary?.totalPossible ?? 0} en ${summary?.gamesWithAchievements ?? 0} juegos`}
        />
        <StatCard
          icon={Award}
          color="#1db954"
          value={summary?.perfectGames ?? 0}
          label="Juegos al 100%"
          sub={`${summary?.checkedCount ?? 0} de ${summary?.ownedCount ?? 0} revisados`}
        />
        <StatCard
          icon={Percent}
          color="#38bdf8"
          value={summary?.avgCompletionPct ?? 0}
          suffix="%"
          label="Media completado"
          sub="entre juegos con logros"
        />
        <div className="rounded-2xl border bg-[var(--color-surface)] p-4">
          <Gem className="mb-2 h-4 w-4 text-[#a78bfa]" />
          <p className="text-2xl font-black text-white">
            {summary?.rarestUnlock?.globalPct != null ? `${summary.rarestUnlock.globalPct}%` : '—'}
          </p>
          <p className="truncate text-xs font-medium text-[var(--color-text)]">
            {summary?.rarestUnlock?.name ?? 'Más raro'}
          </p>
          {summary?.rarestUnlock && (
            <p className="mt-0.5 truncate text-[10px] text-[var(--color-muted)]">{summary.rarestUnlock.gameName}</p>
          )}
        </div>
      </section>

      {/* Monthly unlock chart */}
      {monthly.length > 0 && (
        <section className="mb-6 rounded-3xl border bg-[var(--color-surface)] p-6">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">
            <History className="h-4 w-4 text-[var(--color-accent)]" /> Histórico mensual de desbloqueos
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly.slice(-24)}>
                <XAxis
                  dataKey="month"
                  tickFormatter={fmtMonth}
                  tick={{ fill: '#8b8f9c', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#8b8f9c', fontSize: 10 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    background: '#141720',
                    border: '1px solid #262b38',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  labelFormatter={(label) => fmtMonth(String(label))}
                  formatter={(value: unknown) => [`${String(value)} logros`, 'Desbloqueados']}
                />
                <Bar dataKey="count" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Rarest unlocks strip */}
      {rarest.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">
            <Gem className="h-4 w-4 text-[#fbbf24]" /> Tus logros más raros
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rarest.slice(0, 4).map((a) => (
              <Link
                key={`${a.appId}:${a.apiName}`}
                href={`/dashboard/steam/game/${a.appId}`}
                className="flex items-center gap-3 rounded-2xl border bg-[var(--color-surface)] p-3 transition hover:border-[#fbbf24]/40"
              >
                {a.iconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.iconUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-2)]">
                    <Trophy className="h-5 w-5 text-[#fbbf24]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{a.name}</p>
                  <p className="truncate text-[10px] text-[var(--color-muted)]">{a.gameName}</p>
                  <p className="mt-0.5 text-[10px] font-bold" style={{ color: rarityColor(a.globalPct) }}>
                    {a.globalPct != null ? `${a.globalPct}% jugadores` : 'Raro'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Controls */}
      <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--color-surface)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border bg-[var(--color-surface-2)]/40 p-0.5 text-xs">
            <button
              onClick={() => setTab('history')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                tab === 'history' ? 'bg-[var(--color-accent)] text-black' : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              Histórico
            </button>
            <button
              onClick={() => setTab('games')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                tab === 'games' ? 'bg-[var(--color-accent)] text-black' : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              Por juego
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              tab === 'history'
                ? ([
                    ['all', 'Todos'],
                    ['rare', 'Raros (<15%)'],
                  ] as [Filter, string][])
                : ([
                    ['all', 'Todos'],
                    ['perfect', '100%'],
                    ['progress', 'En progreso'],
                  ] as [Filter, string][])
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filter === k
                    ? 'border-transparent bg-[var(--color-surface-2)] text-white'
                    : 'text-[var(--color-muted)] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-full border bg-[var(--color-surface-2)]/40 px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-[var(--color-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar juego o logro…"
            className="w-44 bg-transparent text-xs outline-none placeholder:text-[var(--color-muted)]"
          />
        </div>
      </section>

      {/* Cold start */}
      {!data.isLoading && summary && summary.checkedCount === 0 && uncheckedMatches.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
          <Trophy className="mx-auto mb-3 h-10 w-10 text-[#f59e0b]/70" />
          <p className="text-base font-semibold text-white">Aún no has sincronizado tus logros de Steam</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--color-muted)]">
            Pulsa <span className="font-semibold text-white">Sincronizar logros</span> para importar tus desbloqueos con su fecha exacta y calcular tu % por juego.
          </p>
          <button
            onClick={refreshBatch}
            disabled={refreshing}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Sincronizando…' : 'Sincronizar logros ahora'}
          </button>
        </div>
      )}

      {/* Unchecked library search hits */}
      {uncheckedMatches.length > 0 && (
        <section className="mb-6 rounded-3xl border border-dashed border-[var(--color-accent)]/35 bg-[var(--color-surface)] p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">
            En tu biblioteca · logros aún sin revisar
          </p>
          <div className="space-y-2">
            {uncheckedMatches.map((g) => (
              <div
                key={g.appId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--color-surface-2)]/30 p-3"
              >
                <Link href={`/dashboard/steam/game/${g.appId}`} className="flex min-w-0 items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.headerUrl} alt="" className="h-11 w-20 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{g.name}</p>
                    <p className="text-xs text-[var(--color-muted)]">{g.hoursForever}h jugadas</p>
                  </div>
                </Link>
                <button
                  onClick={() => checkSingleGame(g.appId)}
                  disabled={checkingId === g.appId}
                  className="flex items-center gap-1.5 rounded-full border border-[var(--color-accent)]/40 px-3 py-1.5 text-xs font-medium text-[var(--color-accent)] transition hover:bg-[var(--color-accent)]/10 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingId === g.appId ? 'animate-spin' : ''}`} />
                  {checkingId === g.appId ? 'Revisando…' : 'Revisar logros'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Loading */}
      {data.isLoading && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border bg-[var(--color-surface)]" />
          ))}
        </div>
      )}

      {/* Tab: Histórico */}
      {!data.isLoading && tab === 'history' && summary && summary.checkedCount > 0 && (
        <section className="space-y-2.5">
          {filteredTimeline.length === 0 ? (
            <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
              No hay logros desbloqueados que coincidan con ese filtro.
            </p>
          ) : (
            filteredTimeline.map((item, i) => (
              <TimelineRow key={`${item.appId}:${item.apiName}`} item={item} delay={Math.min(i * 0.02, 0.2)} />
            ))
          )}
        </section>
      )}

      {/* Tab: Por juego */}
      {!data.isLoading && tab === 'games' && summary && summary.checkedCount > 0 && (
        <section className="space-y-3">
          {filteredGames.length === 0 ? (
            <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
              No hay juegos que coincidan con ese filtro.
            </p>
          ) : (
            filteredGames.map((g, i) => <GameRow key={g.appId} g={g} delay={Math.min(i * 0.025, 0.25)} />)
          )}
        </section>
      )}
    </div>
  );
}

function TimelineRow({ item, delay }: { item: SteamAchievementTimelineItem; delay: number }) {
  const color = rarityColor(item.globalPct);
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Link
        href={`/dashboard/steam/game/${item.appId}`}
        className="flex items-center gap-3.5 rounded-2xl border bg-[var(--color-surface)] p-3.5 transition hover:border-[var(--color-accent)]/35"
      >
        {item.iconUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.iconUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface-2)]">
            <Trophy className="h-5 w-5 text-[#f59e0b]" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-bold text-white">{item.name}</p>
            {item.globalPct != null && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ background: `${color}22`, color }}
              >
                {item.globalPct}%
              </span>
            )}
          </div>
          <p className="truncate text-xs text-[var(--color-muted)]">
            <span className="text-[var(--color-accent)]">{item.gameName}</span>
            {item.description ? ` · ${item.description}` : ''}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-[var(--color-muted)]">
          {item.unlockedAt ? fecha(item.unlockedAt, { dateStyle: 'medium' }) : '—'}
        </span>
      </Link>
    </motion.div>
  );
}

function GameRow({ g, delay }: { g: SteamAchievementGameSummary; delay: number }) {
  const perfect = g.total > 0 && g.unlocked >= g.total;
  const barColor = perfect ? '#1db954' : g.pct >= 50 ? '#38bdf8' : '#f59e0b';
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <Link
        href={`/dashboard/steam/game/${g.appId}`}
        className="flex flex-col gap-3 rounded-3xl border bg-[var(--color-surface)] p-4 transition hover:border-[var(--color-accent)]/35 sm:flex-row sm:items-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.headerUrl} alt="" className="h-16 w-28 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-base font-bold text-white">{g.name}</p>
            {perfect && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#1db954]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#1db954]">
                <CheckCircle2 className="h-3 w-3" /> 100%
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
            {g.unlocked} / {g.total} logros · {g.hoursForever}h jugadas
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${g.pct}%`, background: barColor }}
            />
          </div>
        </div>
        <span className="shrink-0 text-xl font-black tabular-nums" style={{ color: barColor }}>
          {g.pct}%
        </span>
      </Link>
    </motion.div>
  );
}

function StatCard({
  icon: IconCmp,
  color,
  value,
  suffix,
  label,
  sub,
}: {
  icon: LucideIcon;
  color: string;
  value: number;
  suffix?: string;
  label: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border bg-[var(--color-surface)] p-4">
      <IconCmp className="mb-2 h-4 w-4" style={{ color }} />
      <p className="text-2xl font-black text-white">
        <CountUp value={value} />
        {suffix}
      </p>
      <p className="text-xs font-medium text-[var(--color-text)]">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-[var(--color-muted)]">{sub}</p>}
    </div>
  );
}

function Back() {
  return (
    <Link
      href="/dashboard/steam"
      className="mb-4 inline-flex items-center gap-1 text-sm text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
    >
      <ArrowLeft className="h-4 w-4" /> Volver a Steam
    </Link>
  );
}
