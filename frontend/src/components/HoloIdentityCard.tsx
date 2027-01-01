'use client';

import { useRef, useState } from 'react';
import { Download, Gamepad2, Music2, Sparkles } from 'lucide-react';

interface HoloStat {
  label: string;
  value: string;
}

interface HoloIdentityCardProps {
  name: string;
  subtitle: string;
  level: number;
  rarity: string;
  accent: string;
  accent2?: string;
  avatarUrl?: string | null;
  backdropUrl?: string | null;
  archetype?: string | null;
  stats: HoloStat[];
  footerLeft?: string;
  footerRight?: string;
}

/**
 * Collectible foil trading card with smooth 3D pointer tilt, holographic sheen
 * following the cursor, and lazy PNG export via `html-to-image`.
 */
export function HoloIdentityCard({
  name,
  subtitle,
  level,
  rarity,
  accent,
  accent2 = '#7c5cff',
  avatarUrl,
  backdropUrl,
  archetype,
  stats,
  footerLeft = 'STEATIFY',
  footerRight,
}: HoloIdentityCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hover: false });
  const [exporting, setExporting] = useState(false);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setTilt({
      rx: (0.5 - py) * 14,
      ry: (px - 0.5) * 16,
      mx: Math.round(px * 100),
      my: Math.round(py * 100),
      hover: true,
    });
  }

  function onLeave() {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hover: false });
  }

  async function downloadPng() {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#08090c',
      });
      const a = document.createElement('a');
      a.download = `steatify-card-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'id'}.png`;
      a.href = dataUrl;
      a.click();
    } catch {
      /* cross-origin image tainted canvas — ignore gracefully */
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="w-full max-w-sm"
        style={{ perspective: '1100px' }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <div
          ref={cardRef}
          className="relative overflow-hidden rounded-[28px] border border-white/15 p-5 shadow-2xl transition-transform duration-200 ease-out select-none"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${tilt.hover ? 'scale(1.015)' : ''}`,
            transformStyle: 'preserve-3d',
            background: `linear-gradient(150deg, #11131b 0%, #0a0b10 55%, #121020 100%)`,
            boxShadow: `0 24px 60px -24px ${accent}66, inset 0 1px 0 rgba(255,255,255,0.18)`,
          }}
        >
          {/* Ambient backdrop tint */}
          {backdropUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={backdropUrl}
              alt=""
              crossOrigin="anonymous"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15 blur-sm"
            />
          )}

          {/* Holographic foil sheen */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: tilt.hover ? 0.42 : 0.18,
              mixBlendMode: 'color-dodge',
              background: `
                radial-gradient(280px circle at ${tilt.mx}% ${tilt.my}%, rgba(255,255,255,0.55), transparent 60%),
                conic-gradient(from ${tilt.mx * 2.4}deg at ${tilt.mx}% ${tilt.my}%, ${accent}55, #38bdf844, ${accent2}66, #ff5d8f44, #fbbf2444, ${accent}55)
              `,
            }}
          />

          <div className="relative z-10">
            {/* Top strip */}
            <div className="mb-4 flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest"
                style={{ borderColor: `${accent}66`, background: `${accent}1f`, color: accent }}
              >
                <Sparkles className="h-3 w-3" /> {rarity}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-black tabular-nums text-white">
                LV. {level}
              </span>
            </div>

            {/* Identity */}
            <div className="mb-4 flex items-center gap-3.5">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  crossOrigin="anonymous"
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2"
                  style={{ ['--tw-ring-color' as string]: `${accent}88` }}
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-white ring-2"
                  style={{
                    background: `linear-gradient(135deg, ${accent}44, ${accent2}44)`,
                    ['--tw-ring-color' as string]: `${accent}88`,
                  }}
                >
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="truncate text-lg font-black text-white">{name}</h3>
                <p className="truncate text-xs font-medium" style={{ color: accent }}>
                  {subtitle}
                </p>
              </div>
            </div>

            {/* Archetype pill */}
            {archetype && (
              <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 backdrop-blur-sm">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  <Gamepad2 className="h-3.5 w-3.5" style={{ color: accent }} />
                  <Music2 className="h-3.5 w-3.5" style={{ color: accent2 }} />
                  Identidad
                </span>
                <span className="truncate pl-2 text-xs font-bold text-white">{archetype}</span>
              </div>
            )}

            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-2">
              {stats.slice(0, 4).map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2.5 backdrop-blur-sm"
                >
                  <p className="text-[9px] font-semibold uppercase tracking-widest text-[var(--color-muted)]">
                    {s.label}
                  </p>
                  <p className="mt-0.5 truncate text-base font-black tabular-nums text-white">{s.value}</p>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-muted)]">
              <span>{footerLeft}</span>
              {footerRight && <span className="tabular-nums text-white/80">{footerRight}</span>}
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={downloadPng}
        disabled={exporting}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-white disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5" />
        {exporting ? 'Exportando…' : 'Descargar carta PNG'}
      </button>
    </div>
  );
}
