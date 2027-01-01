'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { api, type SteamUpdateFeedItem, type SteamUpdateGameSummary } from '@/lib/api';
import { CountUp } from '@/components/CountUp';
import { daysSince } from '@/lib/steam-derive';
import { fecha } from '@/lib/format';

type Tab = 'games' | 'feed';
type Filter = 'all' | 'missed' | 'tracked' | 'recent';

const WINDOW_OPTIONS = [7, 14, 30, 90] as const;

function relativeDays(iso: string | null): string {
  if (!iso) return 'Nunca jugado';
  const d = daysSince(iso) ?? 0;
  if (d <= 0) return 'hoy';
  if (d === 1) return 'ayer';
  if (d < 30) return `hace ${d} días`;
  if (d < 365) return `hace ${Math.floor(d / 30)} meses`;
  const y = Math.floor(d / 365);
  return `hace ${y} ${y === 1 ? 'año' : 'años'}`;
}

export default function SteamUpdatesPage() {
  const [days, setDays] = useState<number>(30);
  const [onlyUpdates, setOnlyUpdates] = useState(true);
  const [tab, setTab] = useState<Tab>('games');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);

  const account = useSWR('steam:me', api.steamMe);
  const updates = useSWR(
    account.data ? `steam:updates:${days}:${onlyUpdates}` : null,
    () => api.steamUpdates(days, onlyUpdates),
  );
  const library = useSWR(account.data ? 'steam:library' : null, api.steamLibrary);

  async function refreshBatch() {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const res = await api.steamRefreshUpdates({ limit: 25 });
      await updates.mutate();
      setRefreshMsg(
        res.checked === 0
          ? 'Todos tus juegos prioritarios ya estaban al día.'
          : `Revisados ${res.checked} juegos · ${res.added} novedades nuevas${res.eventsCreated > 0 ? ` · ${res.eventsCreated} alertas enviadas` : ''}${res.rateLimited ? ' (Steam limitó temporalmente las peticiones)' : ''}.`,
      );
    } catch (e) {
      setRefreshMsg(e instanceof Error ? e.message : 'No se pudieron actualizar las noticias.');
    } finally {
      setRefreshing(false);
    }
  }

  async function checkSingleGame(appId: number) {
    setCheckingId(appId);
    try {
      await api.steamGameNews(appId, true);
      await updates.mutate();
    } finally {
      setCheckingId(null);
    }
  }

  async function toggleTrack(appId: number, current: boolean) {
    setTogglingId(appId);
    try {
      await api.steamTrackGame(appId, !current);
      await Promise.all([updates.mutate(), library.mutate()]);
    } finally {
      setTogglingId(null);
    }
  }

  const summary = updates.data?.summary;
  const rawGames = updates.data?.games ?? [];
  const rawFeed = updates.data?.feed ?? [];

  const filteredGames = useMemo(() => {
    let list = rawGames;
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((g) => g.name.toLowerCase().includes(q));
    if (filter === 'missed') list = list.filter((g) => g.updatesSinceLastPlayed > 0);
    else if (filter === 'tracked') list = list.filter((g) => g.trackUpdates);
    else if (filter === 'recent') list = list.filter((g) => g.updatesInWindow > 0);
    return list;
  }, [rawGames, query, filter]);

  // If user searches for an owned game that hasn't been checked for news yet
  // (e.g. Project Zomboid played months ago), offer to inspect/follow it directly.
  const uncheckedMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const checkedIds = new Set(rawGames.map((g) => g.appId));
    return (library.data ?? [])
      .filter((g) => !checkedIds.has(g.appId) && g.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [library.data, rawGames, query]);

  const filteredFeed = useMemo(() => {
    let list = rawFeed;
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((it) => it.gameName.toLowerCase().includes(q) || it.title.toLowerCase().includes(q));
    if (filter === 'missed') list = list.filter((it) => it.isSinceLastPlayed);
    else if (filter === 'tracked') list = list.filter((it) => it.isTracked);
    return list;
  }, [rawFeed, query, filter]);

  if (account.data === null) {
    return (
      <div className="mx-auto max-w-2xl">
        <Back />
        <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-[var(--color-muted)]">
          Conecta tu cuenta de Steam para ver las actualizaciones de tus juegos.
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
            <Newspaper className="h-7 w-7 text-[var(--color-accent)]" /> Últimas actualizaciones
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Consulta qué juegos de tu biblioteca se han actualizado, cuántos parches salieron desde tu última sesión y sigue tus favoritos para recibir alertas.
          </p>
        </div>
        <button
          onClick={refreshBatch}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Buscando…' : 'Buscar actualizaciones'}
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
          icon={Sparkles}
          color="#1db954"
          value={summary?.gamesUpdatedInWindow ?? 0}
          label={`Actualizados (${days}d)`}
          sub={`${summary?.checkedCount ?? 0} de ${summary?.ownedCount ?? 0} revisados`}
        />
        <StatCard
          icon={Clock}
          color="#f59e0b"
          value={summary?.gamesWithMissedUpdates ?? 0}
          label="Con updates sin jugar"
          sub="desde tu última sesión"
        />
        <StatCard
          icon={Newspaper}
          color="#38bdf8"
          value={summary?.totalMissedUpdates ?? 0}
          label="Parches pendientes"
          sub={`${summary?.gamesUpdated7d ?? 0} juegos esta semana`}
        />
        <StatCard
          icon={BellRing}
          color="#a78bfa"
          value={summary?.trackedCount ?? 0}
          label="Siguiendo"
          sub="con alerta en campana"
        />
      </section>

      {/* Controls */}
      <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--color-surface)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border bg-[var(--color-surface-2)]/40 p-0.5 text-xs">
            <button
              onClick={() => setTab('games')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                tab === 'games' ? 'bg-[var(--color-accent)] text-black' : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              Por juego
            </button>
            <button
              onClick={() => setTab('feed')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                tab === 'feed' ? 'bg-[var(--color-accent)] text-black' : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              Cronología
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-full border bg-[var(--color-surface-2)]/30 px-2 py-1">
            {WINDOW_OPTIONS.map((w) => (
              <button
                key={w}
                onClick={() => setDays(w)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                  days === w ? 'bg-white/15 text-white' : 'text-[var(--color-muted)] hover:text-white'
                }`}
              >
                {w}d
              </button>
            ))}
          </div>

          <button
            onClick={() => setOnlyUpdates((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              onlyUpdates
                ? 'border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                : 'text-[var(--color-muted)] hover:text-white'
            }`}
          >
            {onlyUpdates ? 'Solo parches/updates' : 'Todos los anuncios'}
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-full border bg-[var(--color-surface-2)]/40 px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-[var(--color-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar juego… (ej. Zomboid)"
            className="w-44 bg-transparent text-xs outline-none placeholder:text-[var(--color-muted)]"
          />
        </div>
      </section>

      {/* Filter pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ['all', 'Todos'],
            ['missed', 'Sin jugar desde update'],
            ['tracked', 'Siguiendo'],
            ['recent', `Actualizados (${days}d)`],
          ] as [Filter, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              filter === k
                ? 'border-transparent bg-[var(--color-surface-2)] text-white'
                : 'text-[var(--color-muted)] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Cold start */}
      {!updates.isLoading && summary && summary.checkedCount === 0 && uncheckedMatches.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
          <Gamepad2 className="mx-auto mb-3 h-10 w-10 text-[var(--color-accent)]/70" />
          <p className="text-base font-semibold text-white">Todavía no hemos consultado los parches de tus juegos</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--color-muted)]">
            Pulsa <span className="font-semibold text-white">Buscar actualizaciones</span> para revisar tus juegos más recientes y los que marques para seguir.
          </p>
          <button
            onClick={refreshBatch}
            disabled={refreshing}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Buscando…' : 'Buscar actualizaciones ahora'}
          </button>
        </div>
      )}

      {/* Search hits for games in library that haven't been checked yet */}
      {uncheckedMatches.length > 0 && (
        <section className="mb-6 rounded-3xl border border-dashed border-[var(--color-accent)]/35 bg-[var(--color-surface)] p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">
            En tu biblioteca · aún sin revisar noticias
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
                    <p className="text-xs text-[var(--color-muted)]">
                      {g.hoursForever}h · Última vez: {relativeDays(g.lastPlayedAt)}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => checkSingleGame(g.appId)}
                    disabled={checkingId === g.appId}
                    className="flex items-center gap-1.5 rounded-full border border-[var(--color-accent)]/40 px-3 py-1.5 text-xs font-medium text-[var(--color-accent)] transition hover:bg-[var(--color-accent)]/10 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${checkingId === g.appId ? 'animate-spin' : ''}`} />
                    {checkingId === g.appId ? 'Revisando…' : 'Revisar updates'}
                  </button>
                  <button
                    onClick={() => toggleTrack(g.appId, false)}
                    disabled={togglingId === g.appId}
                    className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:text-white disabled:opacity-50"
                  >
                    <Bell className="h-3.5 w-3.5" /> Seguir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Loading skeleton */}
      {updates.isLoading && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border bg-[var(--color-surface)]" />
          ))}
        </div>
      )}

      {/* Tab: Por juego */}
      {!updates.isLoading && tab === 'games' && summary && summary.checkedCount > 0 && (
        <section className="space-y-3">
          {filteredGames.length === 0 ? (
            <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
              No hay juegos que coincidan con ese filtro.
            </p>
          ) : (
            filteredGames.map((g, i) => (
              <GameUpdateRow
                key={g.appId}
                g={g}
                delay={Math.min(i * 0.03, 0.3)}
                toggling={togglingId === g.appId}
                onToggleTrack={() => toggleTrack(g.appId, g.trackUpdates)}
              />
            ))
          )}
        </section>
      )}

      {/* Tab: Cronología */}
      {!updates.isLoading && tab === 'feed' && summary && summary.checkedCount > 0 && (
        <section className="space-y-3">
          {filteredFeed.length === 0 ? (
            <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
              No hay actualizaciones registradas en los últimos {days} días para este filtro.
            </p>
          ) : (
            filteredFeed.map((item, i) => <FeedRow key={item.gid} item={item} delay={Math.min(i * 0.025, 0.25)} />)
          )}
        </section>
      )}
    </div>
  );
}

function GameUpdateRow({
  g,
  delay,
  toggling,
  onToggleTrack,
}: {
  g: SteamUpdateGameSummary;
  delay: number;
  toggling: boolean;
  onToggleTrack: () => void;
}) {
  const missed = g.updatesSinceLastPlayed;
  const missedLabel = g.hasMoreSinceLastPlayed ? `${missed}+` : `${missed}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="flex flex-col gap-3 rounded-3xl border bg-[var(--color-surface)] p-4 transition hover:border-[var(--color-accent)]/30 sm:flex-row sm:items-center"
    >
      <Link href={`/dashboard/steam/game/${g.appId}`} className="flex min-w-0 flex-1 items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.headerUrl} alt="" className="h-16 w-28 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-base font-bold text-white">{g.name}</p>
            {g.lastPlayedAt ? (
              missed > 0 ? (
                <span className="rounded-full bg-[#f59e0b]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#f59e0b]">
                  {missedLabel} {missed === 1 ? 'update' : 'updates'} desde tu última sesión
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1db954]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#1db954]">
                  <CheckCircle2 className="h-3 w-3" /> Al día
                </span>
              )
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-[var(--color-muted)]">
                Nunca jugado
              </span>
            )}
          </div>

          <p className="mt-1 text-xs text-[var(--color-muted)]">
            {g.hoursForever}h · Última sesión:{' '}
            <span className="text-[var(--color-text)]">
              {g.lastPlayedAt ? `${fecha(g.lastPlayedAt, { dateStyle: 'medium' })} (${relativeDays(g.lastPlayedAt)})` : 'nunca'}
            </span>
          </p>

          {g.latestItem ? (
            <p className="mt-1 truncate text-xs text-[var(--color-muted)]">
              Último: <span className="font-medium text-white">{g.latestItem.title}</span> ·{' '}
              {fecha(g.latestItem.publishedAt, { dateStyle: 'medium' })}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[var(--color-muted)]/70">Sin anuncios recientes registrados.</p>
          )}
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
        <button
          onClick={onToggleTrack}
          disabled={toggling}
          className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
            g.trackUpdates
              ? 'border-[#a78bfa]/50 bg-[#a78bfa]/20 text-[#c4b5fd]'
              : 'border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-accent)]/50 hover:text-white'
          }`}
        >
          {g.trackUpdates ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
          {g.trackUpdates ? 'Siguiendo' : 'Seguir'}
        </button>

        {g.latestItem?.url && (
          <a
            href={g.latestItem.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-[var(--color-muted)] transition hover:text-[var(--color-accent)]"
          >
            Ver nota <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </motion.div>
  );
}

function FeedRow({ item, delay }: { item: SteamUpdateFeedItem; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="flex flex-col gap-3 rounded-3xl border bg-[var(--color-surface)] p-4 sm:flex-row sm:items-start"
    >
      <Link href={`/dashboard/steam/game/${item.appId}`} className="shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.headerUrl} alt="" className="h-16 w-28 rounded-xl object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dashboard/steam/game/${item.appId}`} className="text-xs font-bold uppercase tracking-wide text-[var(--color-accent)] hover:underline">
            {item.gameName}
          </Link>
          {item.isUpdate && (
            <span className="rounded-full bg-[#38bdf8]/15 px-2 py-0.5 text-[10px] font-bold text-[#38bdf8]">
              Update
            </span>
          )}
          {item.isSinceLastPlayed && (
            <span className="rounded-full bg-[#f59e0b]/20 px-2 py-0.5 text-[10px] font-bold text-[#f59e0b]">
              Desde tu última sesión
            </span>
          )}
          {item.isTracked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#a78bfa]/20 px-2 py-0.5 text-[10px] font-bold text-[#c4b5fd]">
              <BellRing className="h-2.5 w-2.5" /> Siguiendo
            </span>
          )}
          <span className="ml-auto text-[11px] text-[var(--color-muted)]">
            {fecha(item.publishedAt, { dateStyle: 'medium' })}
          </span>
        </div>

        <p className="mt-1 text-sm font-bold text-white">{item.title}</p>
        {item.summary && <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">{item.summary}</p>}

        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline"
          >
            Leer en Steam <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </motion.div>
  );
}

function StatCard({
  icon: IconCmp,
  color,
  value,
  label,
  sub,
}: {
  icon: LucideIcon;
  color: string;
  value: number;
  label: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border bg-[var(--color-surface)] p-4">
      <IconCmp className="mb-2 h-4 w-4" style={{ color }} />
      <p className="text-2xl font-black text-white">
        <CountUp value={value} />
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
