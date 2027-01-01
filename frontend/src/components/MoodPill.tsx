'use client';

import { Sparkles } from 'lucide-react';
import { moodMeta } from '@/lib/icons';

interface MoodPillProps {
  moodKey: string;
  label: string;
  detail?: string;
}

/**
 * Vector-icon mood badge with subtle colored aura — replaces raw emoji pills
 * on profile, identity, and wrapped headers.
 */
export function MoodPill({ moodKey, label, detail }: MoodPillProps) {
  const meta = moodMeta[moodKey] ?? { icon: Sparkles, color: '#7c5cff' };
  const IconCmp = meta.icon;

  return (
    <span
      title={detail}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur"
      style={{
        borderColor: `${meta.color}55`,
        background: `${meta.color}1a`,
        color: meta.color,
        boxShadow: `0 0 20px -10px ${meta.color}`,
      }}
    >
      <IconCmp className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden />
      <span>{label}</span>
    </span>
  );
}
