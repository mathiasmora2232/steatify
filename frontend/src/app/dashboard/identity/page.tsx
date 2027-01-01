'use client';

import { Suspense, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { Dna, Fingerprint, GitCompareArrows, Layers, Sparkles, type LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { computeLevel } from '@/lib/level';
import { gamerType } from '@/lib/steam-derive';
import { HoloIdentityCard } from '@/components/HoloIdentityCard';

type IdentityTab = 'adn' | 'eras' | 'versus' | 'insights';

const TABS: Array<{ key: IdentityTab; label: string; icon: LucideIcon; desc: string }> = [
  { key: 'adn', label: 'ADN', icon: Dna, desc: 'Arquetipos y rasgos' },
  { key: 'eras', label: 'Eras', icon: Layers, desc: 'Tus etapas en el tiempo' },
  { key: 'versus', label: 'Tú vs Tú', icon: GitCompareArrows, desc: 'Compara periodos' },
  { key: 'insights', label: 'Insights IA', icon: Sparkles, desc: 'Lectura inteligente' },
];

const TabSkeleton = () => (
  <div className="space-y-4">
    <div className="h-44 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="h-36 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
      <div className="h-36 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
    </div>
  </div>
);

const DnaView = dynamic(() => import('@/components/identity/DnaView'), { ssr: false, loading: TabSkeleton });
const ErasView = dynamic(() => import('@/components/identity/ErasView'), { ssr: false, loading: TabSkeleton });
const VersusView = dynamic(() => import('@/components/identity/VersusView'), { ssr: false, loading: TabSkeleton });
const InsightsView = dynamic(() => import('@/components/identity/InsightsView'), { ssr: false, loading: TabSkeleton });

function parseTab(raw: string | null): IdentityTab {
  if (raw === 'eras' || raw === 'versus' || raw === 'insights') return raw;
  return 'adn';
}

function IdentityHubInner() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = parseTab(params.get('tab'));

  const { data: user } = useSWR('me', api.me);
  const { data: dna } = useSWR('dna', api.musicDna);
  const { data: steamDash } = useSWR('steam:dashboard', api.steamDashboard);

  const steamHours = steamDash?.stats?.totalHours ?? 0;
  const level = computeLevel(dna?.totals.plays ?? 0, dna?.totals.minutes ?? 0, steamHours);
  const gType = useMemo(() => {
    if (!steamDash?.stats || !steamDash.library.length) return null;
    return gamerType(
      steamDash.stats,
      steamDash.library,
      steamDash.genres?.genres ?? [],
      steamDash.momentum?.resumed.length ?? 0,
    ).top;
  }, [steamDash]);

  const dualLabel = [dna?.type?.label, gType?.label].filter(Boolean).join(' · ') || dna?.archetypes[0]?.label || null;
  const name = user?.displayName ?? user?.username ?? steamDash?.account?.personaName ?? 'Tú';
  const musicHours = Math.round((dna?.totals.minutes ?? 0) / 60);

  function setTab(next: IdentityTab) {
    const qs = next === 'adn' ? '' : `?tab=${next}`;
    router.replace(`/dashboard/identity${qs}`, { scroll: false });
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      {/* Unified header + Dual holographic identity card */}
      <section className="mb-8 grid grid-cols-1 items-center gap-6 rounded-3xl border bg-[var(--color-surface)]/80 p-6 backdrop-blur lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--color-accent)]">
            <Fingerprint className="h-3.5 w-3.5" /> Hub de identidad
          </p>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">Tu identidad digital</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--color-muted)]">
            Todo lo que define quién eres en música y gaming en un solo lugar: tu <span className="text-white">ADN</span>, tus{' '}
            <span className="text-white">Eras</span>, comparaciones <span className="text-white">Tú vs Tú</span> y tus{' '}
            <span className="text-white">Insights IA</span>.
          </p>

          {/* Animated section switcher */}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TABS.map(({ key, label, icon: IconCmp, desc }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                    active
                      ? 'border-[var(--color-accent)]/50 bg-[var(--color-accent)]/12 text-white shadow-[0_0_24px_-12px_var(--color-accent)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-2)]/30 text-[var(--color-muted)] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <IconCmp className={`mb-1.5 h-4 w-4 ${active ? 'text-[var(--color-accent)]' : ''}`} />
                  <span className="text-sm font-bold leading-tight">{label}</span>
                  <span className="mt-0.5 text-[10px] opacity-75">{desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2">
          <HoloIdentityCard
            name={name}
            subtitle={user?.username ? `@${user.username}` : 'Steatify ID'}
            level={level.level}
            rarity={level.rarity}
            accent={gType?.color ?? '#1db954'}
            accent2="#7c5cff"
            avatarUrl={user?.avatarUrl ?? steamDash?.account?.avatarUrl}
            backdropUrl={steamDash?.snapshot?.topGame ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamDash.snapshot.topGame.appId}/header.jpg` : null}
            archetype={dualLabel}
            stats={[
              { label: 'Música', value: `${musicHours.toLocaleString()}h` },
              { label: 'Gaming', value: `${steamHours.toLocaleString()}h` },
              { label: 'Plays', value: `${(dna?.totals.plays ?? 0).toLocaleString()}` },
              { label: 'Juegos', value: `${steamDash?.stats?.gameCount ?? 0}` },
            ]}
            footerRight={`${level.rarity.toUpperCase()}`}
          />
        </div>
      </section>

      {/* Active sub-view */}
      <div>
        {tab === 'adn' && <DnaView />}
        {tab === 'eras' && <ErasView />}
        {tab === 'versus' && <VersusView />}
        {tab === 'insights' && <InsightsView />}
      </div>
    </div>
  );
}

export default function IdentityPage() {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <IdentityHubInner />
    </Suspense>
  );
}
