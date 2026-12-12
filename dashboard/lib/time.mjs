export function formatWorkspaceTime(value, timezone = 'UTC') {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const zone = typeof timezone === 'string' && timezone.trim() ? timezone.trim() : 'UTC';
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: zone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
    return zone === 'UTC' ? `${formatted} UTC` : `${formatted} (${zone})`;
  } catch {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

export function formatShortClock(seconds) {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}
