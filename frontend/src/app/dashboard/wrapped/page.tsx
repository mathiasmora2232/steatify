'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, Gamepad2, Gift, Sparkles, type LucideIcon } from 'lucide-react';

type WrappedTab = 'todo' | 'semana' | 'steam';

const TABS: Array<{ key: WrappedTab; label: string; icon: LucideIcon }> = [
  { key: 'todo', label: 'Todo', icon: Sparkles },
  { key: 'semana', label: 'Semana detallada', icon: CalendarDays },
  { key: 'steam', label: 'Steam', icon: Gamepad2 },
];

const TabSkeleton = () => (
  <div className="space-y-4">
    <div className="h-56 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="h-32 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
      <div className="h-32 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
      <div className="h-32 animate-pulse rounded-3xl border bg-[var(--color-surface)]" />
    </div>
  </div>
);

const GeneralWrappedView = dynamic(() => import('@/components/wrapped/GeneralWrappedView'), {
  ssr: false,
  loading: TabSkeleton,
});
const WeekWrappedView = dynamic(() => import('@/components/wrapped/WeekWrappedView'), {
  ssr: false,
  loading: TabSkeleton,
});
const SteamWrappedView = dynamic(() => import('@/components/wrapped/SteamWrappedView'), {
  ssr: false,
  loading: TabSkeleton,
});

function parseTab(raw: string | null): WrappedTab {
  if (raw === 'semana' || raw === 'steam') return raw;
  return 'todo';
}

function WrappedHubInner() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = parseTab(params.get('tab'));

  function setTab(next: WrappedTab) {
    const qs = next === 'todo' ? '' : `?tab=${next}`;
    router.replace(`/dashboard/wrapped${qs}`, { scroll: false });
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-[var(--color-surface)]/80 px-5 py-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--color-accent)]/15 text-[var(--color-accent)]">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black leading-tight text-white">Wrapped</h1>
            <p className="text-xs text-[var(--color-muted)]">Tus resúmenes de música, gaming y semana en un solo lugar</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-full border bg-[var(--color-surface-2)]/50 p-1">
          {TABS.map(({ key, label, icon: IconCmp }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--color-accent)] text-black shadow'
                    : 'text-[var(--color-muted)] hover:text-white'
                }`}
              >
                <IconCmp className="h-3.5 w-3.5" /> {label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'todo' && <GeneralWrappedView />}
      {tab === 'semana' && <WeekWrappedView />}
      {tab === 'steam' && <SteamWrappedView />}
    </div>
  );
}

export default function WrappedPage() {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <WrappedHubInner />
    </Suspense>
  );
}
