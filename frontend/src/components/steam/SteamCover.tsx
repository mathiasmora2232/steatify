'use client';

import { useEffect, useMemo, useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface SteamCoverProps {
  appId: number;
  src?: string | null;
  iconUrl?: string | null;
  alt?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Resilient Steam cover image. Valve migrated newer/updated apps to hashed
 * `shared.*.steamstatic.com` URLs, so static `/steam/apps/{appId}/header.jpg`
 * 404s on many games. Cascades through CDN variants, capsule/library art,
 * iconUrl, and finally a clean placeholder so users never see a broken icon.
 */
export function SteamCover({
  appId,
  src,
  iconUrl,
  alt = '',
  className = '',
  loading = 'lazy',
}: SteamCoverProps) {
  const candidates = useMemo(() => {
    const list = [
      src,
      `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
      `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`,
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_616x353.jpg`,
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`,
      iconUrl,
    ].filter((u): u is string => Boolean(u));
    return [...new Set(list)];
  }, [appId, src, iconUrl]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [appId, src, iconUrl]);

  const current = candidates[idx];
  if (!current) {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--color-surface-2)] text-[var(--color-muted)] ${className}`}
        aria-label={alt || 'Steam game cover'}
      >
        <Gamepad2 className="h-6 w-6 opacity-60" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={current}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => setIdx((n) => n + 1)}
    />
  );
}
