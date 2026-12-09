// /stats — the honest count (Rules §13): distinct wallets, packets and openings from chain logs, the project wallets left
// out (listed with their role), and what anyone needs to recount it: the contract, its deploy block and the last block read.
import { useApp } from "../app.js";
import { useStats } from "../home/StatsLine.js";

export function Stats() {
  const { t, cfg } = useApp();
  const { stats, failed } = useStats();
  const ex = cfg!.explorer;
  if (failed) return <p className="state wrap">{t(`error.${failed}`)}</p>;
  if (!stats) return <p className="state wrap">{t("common.loading")}</p>;
  const rows = [
    [stats.senders, "stats.senders"],
    [stats.recipients, "stats.recipients"],
    [stats.wallets, "stats.wallets"],
    [stats.packets, "stats.packets"],
    [stats.openings, "stats.openings"],
  ] as const;
  return (
    <section className="wrap page stats">
      <h1 className="h2">{t("stats.title")}</h1>
      <p className="lede">{t("stats.lede")}</p>
      <dl className="tally">
        {rows.map(([n, key]) => (
          <div key={key}>
            <dd className="mono">{n}</dd>
            <dt>{t(key)}</dt>
          </div>
        ))}
      </dl>
      <p className="note">{t("stats.demo", { packets: stats.demo.packets, openings: stats.demo.openings })}</p>

      <h2 className="h3 shelf-title">{t("stats.excludedTitle")}</h2>
      <ul className="facts">
        {stats.excludedWallets.map((w) => (
          <li key={w.address}>
            <span>{t(`stats.role.${w.role}`)}</span>
            <a className="mono" href={`${ex}/address/${w.address}`} rel="noopener" target="_blank">
              {w.address}
            </a>
          </li>
        ))}
      </ul>

      <h2 className="h3 shelf-title">{t("stats.recountTitle")}</h2>
      <p className="recount">{t("stats.recount")}</p>
      <ul className="facts">
        {cfg!.packet && (
          <li>
            <span>{t("stats.contract")}</span>
            <a className="mono" href={`${ex}/address/${cfg!.packet}`} rel="noopener" target="_blank">
              {cfg!.packet}
            </a>
          </li>
        )}
        {cfg!.deployBlock !== null && (
          <li>
            <span>{t("stats.deployBlock")}</span>
            <span className="mono">{cfg!.deployBlock}</span>
          </li>
        )}
        <li>
          <span>{t("stats.syncedTo")}</span>
          <span className="mono">{stats.syncedTo}</span>
        </li>
      </ul>
    </section>
  );
}
