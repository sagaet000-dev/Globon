export function formatCompactCount(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(num >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  }
  return String(num);
}

export function formatRelativeTime(createdAtMs: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatRoleLabel(role?: string): string | null {
  if (role === 'owner') return 'Owner · Admin';
  if (role === 'admin') return 'Admin';
  return null;
}

export function inferMediaKindFromUrl(url: string, explicit?: 'image' | 'video'): 'image' | 'video' {
  if (explicit === 'video' || explicit === 'image') return explicit;
  const lower = url.toLowerCase();
  if (
    lower.startsWith('data:video/') ||
    /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(lower)
  ) {
    return 'video';
  }
  return 'image';
}
