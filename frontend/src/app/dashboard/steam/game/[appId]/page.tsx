'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useSWR from 'swr';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Clock,
  CalendarClock,
  ExternalLink,
  Hourglass,
  Newspaper,
  RefreshCw,
  Star,
  ThumbsUp,
  Tags,
  Sparkles,
  DollarSign,
  Receipt,
  Gamepad2,
  Info,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { CountUp } from '@/components/CountUp';
import { playtimeLabel, steamGameState, STEAM_GAME_STATE, stateReason, daysSince } from '@/lib/steam-derive';
import { gameInsight } from '@/lib/game-insight';
import { fecha } from '@/lib/format';
import { SteamCover } from '@/components/steam/SteamCover';
import { useImageColor } from '@/lib/useImageColor';

const fmtDate = (iso: string) => fecha(iso, { dateStyle: 'long' });

const metacriticColor = (m: number) => (m >= 80 ? '#34d399' : m >= 60 ? '#f59e0b' : '#ff5d8f');

export default function SteamGamePage() {
  const { appId } = useParams<{ appId: string }>();
  const id = Number(appId);
  const { data: g, isLoading, error, mutate: mutateGame } = useSWR(
    appId ? `steam-game:${appId}` : null,
    () => api.steamGame(id),
  );
  const news = useSWR(
    appId && g ? `steam-game-news:${appId}` : null,
    () => api.steamGameNews(id),
  );
  const ach = useSWR(
    appId && g ? `steam-game-achievements:${appId}` : null,
    () => api.steamGameAchievements(id),
  );
  const [onlyUpdates, setOnlyUpdates] = useState(true);
  const [refreshingNews, setRefreshingNews] = useState(false);
  const [togglingTrack, setTogglingTrack] = useState(false);
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [refreshingAch, setRefreshingAch] = useState(false);

  const fallbackAccent = g ? STEAM_GAME_STATE[steamGameState(g)].color : '#1db954';
  const coverAccent = useImageColor(g?.headerUrl, fallbackAccent);

  async function refreshAch() {
    setRefreshingAch(true);
    try {
      const fresh = await api.steamGameAchievements(id, true);
      await ach.mutate(fresh, false);
    } finally {
      setRefreshingAch(false);
    }
  }

  async function refreshNews() {
    setRefreshingNews(true);
    try {
      const fresh = await api.steamGameNews(id, true);
      await news.mutate(fresh, false);
    } finally {
      setRefreshingNews(false);
    }
  }

  async function toggleTrack() {
    if (!g) return;
    const current = news.data?.trackUpdates ?? g.trackUpdates ?? false;
    setTogglingTrack(true);
    try {
      await api.steamTrackGame(id, !current);
      await Promise.all([mutateGame(), news.mutate()]);
    } finally {
      setTogglingTrack(false);
    }
  }

  if (isLoading)
    return (
      <div className="mx-auto max-w-3xl pb-12">
        <div className="mb-4 h-5 w-44 animate-pulse rounded bg-[var(--color-surface-2)]" />
        <div className="mb-6 h-64 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
        <div className="mb-6 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border bg-[var(--color-surface)]" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border bg-[var(--color-surface)]" />
          ))}
        </div>
      </div>
    );

  if (error || !g)
    return (
      <div className="mx-auto max-w-2xl">
        <Link
          href="/dashboard/steam/library"
          className="mb-4 flex items-center gap-1 text-sm text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a la biblioteca
        </Link>
        <p className="rounded-3xl border bg-[var(--color-surface)] p-8 text-center text-[var(--color-muted)]">
          No tienes ese juego.
        </p>
      </div>
    );

  const pt = playtimeLabel(g.hoursForever);
  const stateKey = steamGameState(g);
  const state = STEAM_GAME_STATE[stateKey];
  const accent = coverAccent;
  const message = gameInsight(g);
  const reason = stateReason(g, stateKey);
  const days = daysSince(g.lastPlayedAt);

  return (
    <div className="mx-auto max-w-3xl pb-12">
      <Link
        href="/dashboard/steam/library"
        className="mb-4 flex items-center gap-1 text-sm text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
      >
        <ArrowLeft className="h-4 w-4" /> Volver a la biblioteca
      </Link>

      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mb-6 overflow-hidden rounded-3xl border"
        style={{ boxShadow: `0 0 60px -20px ${accent}` }}
      >
        <SteamCover appId={g.appId} src={g.headerUrl} iconUrl={g.iconUrl} alt={g.name} loading="eager" className="h-56 w-full object-cover sm:h-64" />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(0deg, var(--color-surface) 8%, transparent 70%), radial-gradient(600px 240px at 85% 0%, ${accent}33, transparent)`,
          }}
        />
        <div className="absolute inset-x-0 bottom-0 p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">Game Profile</p>
          <h1 className="mt-1 text-2xl font-black text-[var(--color-text)] sm:text-3xl">{g.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold"
              style={{ background: `${state.color}26`, borderColor: `${state.color}66`, color: state.color }}
            >
              <state.icon className="h-4 w-4" /> {state.label}
            </span>
            <span
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold"
              style={{ background: `${pt.color}1f`, borderColor: `${pt.color}55`, color: pt.color }}
            >
              <Gamepad2 className="h-4 w-4" /> {pt.label}
            </span>
            <button
              onClick={toggleTrack}
              disabled={togglingTrack}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
                (news.data?.trackUpdates ?? g.trackUpdates)
                  ? 'border-[#a78bfa]/60 bg-[#a78bfa]/25 text-[#e9d5ff]'
                  : 'border-white/20 bg-black/30 text-white/90 hover:border-white/40'
              }`}
            >
              {(news.data?.trackUpdates ?? g.trackUpdates) ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              {(news.data?.trackUpdates ?? g.trackUpdates) ? 'Siguiendo updates' : 'Seguir updates'}
            </button>
          </div>
        </div>
      </motion.div>

      {/* Big stats */}
      <section className={`mb-6 grid gap-4 ${g.hours2Weeks > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <Big value={g.hoursForever} suffix="h" label="horas totales" accent={accent} />
        <BigText value={state.label} label="estado" accent={accent} icon={state.icon} />
        {g.hours2Weeks > 0 && <Big value={g.hours2Weeks} suffix="h" label="últimas 2 semanas" accent={accent} />}
      </section>

      {/* Recomendación Steatify */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6 flex items-start gap-3 rounded-2xl border px-5 py-4"
        style={{ background: `linear-gradient(120deg, ${accent}14, var(--color-surface))` }}
      >
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0" style={{ color: accent }} />
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">Veredicto Steatify</p>
          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">{message}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <Info className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
            <span><span className="font-semibold text-[var(--color-text)]">Razón:</span> {reason}</span>
          </p>
        </div>
      </motion.div>

      {/* Stat grid */}
      <section className="mb-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">Tus números con este juego</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat
            icon={CalendarClock}
            color={accent}
            label="Última vez jugado"
            value={g.lastPlayedAt ? fmtDate(g.lastPlayedAt) : 'nunca'}
          />
          <Stat
            icon={Hourglass}
            color={accent}
            label="Días desde entonces"
            value={days != null ? `${days} días` : '—'}
            sub={g.lastPlayedAt ? 'sin abrirlo' : undefined}
          />
          {g.metacritic != null && (
            <Stat
              icon={Star}
              color={metacriticColor(g.metacritic)}
              label="Metacritic"
              value={`${g.metacritic}/100`}
            />
          )}
          {g.recommendations != null && (
            <Stat
              icon={ThumbsUp}
              color={accent}
              label="Recomendaciones"
              value={g.recommendations.toLocaleString()}
              sub="popularidad"
            />
          )}
          <Stat icon={Clock} color={accent} label="Horas totales" value={`${g.hoursForever}h`} />
          {(g.isFree || g.priceCents != null) && (
            <Stat
              icon={DollarSign}
              color={accent}
              label="Precio"
              value={g.isFree ? 'Gratis' : `$${((g.priceCents ?? 0) / 100).toFixed(2)}`}
              sub="precio actual en Store"
            />
          )}
          {g.priceCents != null && g.priceCents > 0 && g.hoursForever > 0 && (
            <Stat
              icon={Receipt}
              color={accent}
              label="Costo por hora"
              value={`$${(g.priceCents / 100 / g.hoursForever).toFixed(2)}/h`}
              sub="tu rentabilidad"
            />
          )}
          {g.priceCents != null && g.priceCents > 0 && g.hoursForever === 0 && (
            <Stat icon={Receipt} color="#ff5d8f" label="Costo por hora" value="—" sub="0h jugadas 💀" />
          )}
        </div>
      </section>

      {/* Géneros */}
      {g.genres && g.genres.length > 0 && (
        <section className="mb-6 rounded-3xl border bg-[var(--color-surface)] p-6">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">
            <Tags className="h-4 w-4" /> Géneros
          </h2>
          <div className="flex flex-wrap gap-2">
            {g.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-full px-3 py-1.5 text-sm font-medium"
                style={{ background: `${accent}1f`, color: accent }}
              >
                {genre}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Actualizaciones y parches */}
      <section className="mb-6 rounded-3xl border bg-[var(--color-surface)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">
            <Newspaper className="h-4 w-4" /> Actualizaciones y parches
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setOnlyUpdates((v) => !v)}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                onlyUpdates
                  ? 'border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)] hover:text-white'
              }`}
            >
              {onlyUpdates ? 'Solo parches' : 'Todos los anuncios'}
            </button>
            <button
              onClick={refreshNews}
              disabled={refreshingNews}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${refreshingNews ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <Link
              href="/dashboard/steam/updates"
              className="text-[11px] font-medium text-[var(--color-accent)] hover:underline"
            >
              Ver todos →
            </Link>
          </div>
        </div>

        {news.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--color-surface-2)]/50" />
            ))}
          </div>
        ) : news.data ? (
          <>
            <div className="mb-4 rounded-2xl border bg-[var(--color-surface-2)]/30 px-4 py-3 text-sm">
              {news.data.lastPlayedAt ? (
                news.data.updatesSinceLastPlayed > 0 ? (
                  <p className="text-[var(--color-text)]">
                    Han salido{' '}
                    <span className="font-bold text-[#f59e0b]">
                      {news.data.hasMoreSinceLastPlayed
                        ? `${news.data.updatesSinceLastPlayed}+`
                        : news.data.updatesSinceLastPlayed}{' '}
                      {news.data.updatesSinceLastPlayed === 1 ? 'actualización' : 'actualizaciones'}
                    </span>{' '}
                    desde tu última sesión ({fmtDate(news.data.lastPlayedAt)}).
                  </p>
                ) : (
                  <p className="text-[var(--color-muted)]">
                    No hay actualizaciones detectadas desde tu última sesión ({fmtDate(news.data.lastPlayedAt)}).
                  </p>
                )
              ) : (
                <p className="text-[var(--color-muted)]">
                  Aún no has jugado este título; aquí tienes sus anuncios oficiales más recientes.
                </p>
              )}
            </div>

            {(() => {
              const items = (news.data?.items ?? []).filter((it) => (onlyUpdates ? it.isUpdate : true));
              if (items.length === 0) {
                return (
                  <p className="py-6 text-center text-sm text-[var(--color-muted)]">
                    {onlyUpdates
                      ? 'No se detectaron notas de parche recientes. Prueba cambiar a "Todos los anuncios".'
                      : 'Steam no reporta anuncios oficiales recientes para este juego.'}
                  </p>
                );
              }
              return (
                <div className="space-y-2.5">
                  {items.slice(0, 12).map((it) => (
                    <div
                      key={it.gid}
                      className="rounded-2xl border bg-[var(--color-surface-2)]/20 p-4 transition hover:border-[var(--color-accent)]/30"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {it.isUpdate && (
                          <span className="rounded-full bg-[#38bdf8]/15 px-2 py-0.5 text-[10px] font-bold text-[#38bdf8]">
                            Update
                          </span>
                        )}
                        {it.isSinceLastPlayed && (
                          <span className="rounded-full bg-[#f59e0b]/20 px-2 py-0.5 text-[10px] font-bold text-[#f59e0b]">
                            Desde tu última sesión
                          </span>
                        )}
                        <span className="ml-auto text-[11px] text-[var(--color-muted)]">
                          {fmtDate(it.publishedAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-white">{it.title}</p>
                      {it.summary && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">{it.summary}</p>
                      )}
                      {it.url && (
                        <a
                          href={it.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline"
                        >
                          Leer en Steam <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </>
        ) : (
          <p className="py-4 text-center text-sm text-[var(--color-muted)]">
            No se pudieron cargar las actualizaciones en este momento.
          </p>
        )}
      </section>

      {/* Logros de Steam */}
      <section className="rounded-3xl border bg-[var(--color-surface)] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--color-muted)]">
            <Trophy className="h-4 w-4 text-[#f59e0b]" /> Logros de Steam
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'Todos'],
                ['unlocked', 'Desbloqueados'],
                ['locked', 'Pendientes'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setAchFilter(k)}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                  achFilter === k
                    ? 'border-[#f59e0b]/40 bg-[#f59e0b]/15 text-[#fbbf24]'
                    : 'text-[var(--color-muted)] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={refreshAch}
              disabled={refreshingAch}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${refreshingAch ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <Link
              href="/dashboard/steam/achievements"
              className="text-[11px] font-medium text-[var(--color-accent)] hover:underline"
            >
              Ver histórico →
            </Link>
          </div>
        </div>

        {ach.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-[var(--color-surface-2)]/50" />
            ))}
          </div>
        ) : ach.data && ach.data.total > 0 ? (
          <>
            <div className="mb-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[var(--color-muted)]">
                  <span className="font-bold text-white">{ach.data.unlocked}</span> de {ach.data.total} logros desbloqueados
                </span>
                <span className="font-bold tabular-nums text-[#f59e0b]">{ach.data.pct ?? 0}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${ach.data.pct ?? 0}%`,
                    background: (ach.data.pct ?? 0) >= 100 ? '#1db954' : '#f59e0b',
                  }}
                />
              </div>
            </div>

            {(() => {
              const items = (ach.data?.items ?? []).filter((it) =>
                achFilter === 'unlocked' ? it.achieved : achFilter === 'locked' ? !it.achieved : true,
              );
              if (items.length === 0) {
                return (
                  <p className="py-6 text-center text-sm text-[var(--color-muted)]">
                    No hay logros en este filtro.
                  </p>
                );
              }
              return (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {items.slice(0, 40).map((it) => {
                    const icon = it.achieved ? it.iconUrl : (it.iconGrayUrl ?? it.iconUrl);
                    return (
                      <div
                        key={it.apiName}
                        className={`flex items-center gap-3 rounded-2xl border p-3 ${
                          it.achieved
                            ? 'border-[#f59e0b]/25 bg-[var(--color-surface-2)]/35'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-2)]/10 opacity-70'
                        }`}
                      >
                        {icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={icon} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-2)]">
                            <Trophy className="h-4 w-4 text-[var(--color-muted)]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-bold text-white">{it.name}</p>
                            {it.globalPct != null && (
                              <span className="shrink-0 text-[10px] font-semibold text-[var(--color-muted)]">
                                {it.globalPct}%
                              </span>
                            )}
                          </div>
                          {it.description && (
                            <p className="truncate text-[11px] text-[var(--color-muted)]">{it.description}</p>
                          )}
                          {it.achieved && it.unlockedAt && (
                            <p className="mt-0.5 text-[10px] text-[#f59e0b]">
                              Desbloqueado: {fmtDate(it.unlockedAt)}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </>
        ) : (
          <p className="py-4 text-center text-sm text-[var(--color-muted)]">
            {ach.data?.total === 0
              ? 'Este juego no tiene logros en Steam.'
              : 'No se pudieron cargar los logros en este momento (verifica que tus detalles de juego sean públicos).'}
          </p>
        )}
      </section>
    </div>
  );
}

function Big({ value, suffix, label, accent }: { value: number; suffix?: string; label: string; accent: string }) {
  return (
    <div className="rounded-2xl border bg-[var(--color-surface)] p-5 text-center">
      <p className="text-3xl font-black" style={{ color: accent }}>
        <CountUp value={value} />
        {suffix}
      </p>
      <p className="mt-0.5 text-xs text-[var(--color-muted)]">{label}</p>
    </div>
  );
}

function BigText({ value, label, accent, icon: IconCmp }: { value: string; label: string; accent: string; icon: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border bg-[var(--color-surface)] p-5 text-center">
      <IconCmp className="mb-1.5 h-6 w-6" style={{ color: accent }} />
      <p className="text-lg font-black leading-tight text-[var(--color-text)]">{value}</p>
      <p className="mt-0.5 text-xs text-[var(--color-muted)]">{label}</p>
    </div>
  );
}

function Stat({ icon: IconCmp, color, label, value, sub }: { icon: LucideIcon; color: string; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border bg-[var(--color-surface)] p-4">
      <IconCmp className="mb-2 h-4 w-4" style={{ color }} />
      <p className="text-xs text-[var(--color-muted)]">{label}</p>
      <p className="truncate text-sm font-bold text-[var(--color-text)]">{value}</p>
      {sub && <p className="text-[10px] text-[var(--color-muted)]">{sub}</p>}
    </div>
  );
}
