import { currentLanguage } from '@/i18n';

/** 90 -> "1 min 30 s", 1800 -> "30 min", 3600 -> "1 h". */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return (
    [h && `${h} h`, m && `${m} min`, s && `${s} s`].filter(Boolean).join(' ') ||
    '0 s'
  );
}

/** 12.4 -> "12 m", 1000 -> "1 km", 1500 -> "1.5 km" ("1,5 km" in Spanish). */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = (meters / 1000).toLocaleString(currentLanguage(), {
    maximumFractionDigits: 1,
  });
  return `${km} km`;
}
