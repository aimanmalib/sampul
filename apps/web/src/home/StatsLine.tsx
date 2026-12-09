// The live count under the title: packets, openings and distinct wallets from /api/stats (project wallets left out).
// Hidden until the chain answers; a failed read leaves the line out rather than showing a zero that is not measured.
import { useEffect, useState } from "react";
import { api, type Stats } from "../api.js";
import { Link, useApp } from "../app.js";

export function useStats() {
  const [stats, setStats] = useState<(Stats & { syncedTo: string }) | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    api.stats().then(setStats, (e: { code?: string }) => setFailed(e.code ?? "chain_error"));
  }, []);
  return { stats, failed };
}

export function StatsLine() {
  const { t } = useApp();
  const { stats } = useStats();
  if (!stats) return null;
  const items = [
    [stats.packets, "home.statPackets"],
    [stats.openings, "home.statOpenings"],
    [stats.wallets, "home.statWallets"],
  ] as const;
  return (
    <div className="wrap statsline">
      <h2 className="sr">{t("home.statsLabel")}</h2>
      <dl>
        {items.map(([n, key]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd className="mono">{n}</dd>
          </div>
        ))}
      </dl>
      <p>
        {t("home.statsDemo")}{" "}
        <Link to="/stats" className="link">
          {t("home.statsHow")}
        </Link>
      </p>
    </div>
  );
}
