export class Pace {
  private readonly seen = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  allows(key: string, now: number): boolean {
    const recent = (this.seen.get(key) ?? []).filter(
      (at) => now - at < this.windowMs,
    );
    if (recent.length >= this.limit) {
      this.seen.set(key, recent);
      return false;
    }
    this.seen.set(key, [...recent, now]);
    return true;
  }
}
