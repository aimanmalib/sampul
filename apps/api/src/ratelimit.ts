// Fixed one-hour windows per key (IP or wallet), kept in memory. Limits come from config/app.json relay.*.
export class RateLimiter {
  private readonly hits = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly perHour: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records one use of `key`; false when the key already used its allowance this hour. */
  take(key: string): boolean {
    const t = this.now();
    const h = this.hits.get(key);
    if (!h || t - h.start >= 3_600_000) {
      this.hits.set(key, { start: t, count: 1 });
      if (this.hits.size > 10_000) this.sweep(t);
      return true;
    }
    if (h.count >= this.perHour) return false;
    h.count += 1;
    return true;
  }

  private sweep(t: number): void {
    for (const [k, h] of this.hits) if (t - h.start >= 3_600_000) this.hits.delete(k);
  }
}
