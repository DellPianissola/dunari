export interface SessionLifetime {
  refreshTtlMs: number;
  maxMs: number;
}

export function sessionExpiry(
  createdAt: Date,
  now: Date,
  { refreshTtlMs, maxMs }: SessionLifetime,
): Date | null {
  const ceiling = createdAt.getTime() + maxMs;
  if (ceiling <= now.getTime()) return null;
  return new Date(Math.min(now.getTime() + refreshTtlMs, ceiling));
}
