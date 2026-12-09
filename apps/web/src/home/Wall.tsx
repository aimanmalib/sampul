// The wall: the last openings on chain (how many = config/app.json home.wallSize, applied by the server), each drawn as the open packet with
// its share card, the opener's shortened address and a link to the packet. Demo openings carry the demo label.
import { useEffect, useState } from "react";
import { api, type WallEntry } from "../api.js";
import { Link, short, useApp } from "../app.js";
import { Envelope } from "../ui/Envelope.js";

export function Wall() {
  const { t, design, lang } = useApp();
  const [wall, setWall] = useState<WallEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.wall().then(
      (w) => setWall(w.openings),
      () => setFailed(true),
    );
  }, []);
  if (failed) return null;
  return (
    <section className="wall wrap" aria-busy={wall === null}>
      <h2 className="h2">{t("home.wallTitle")}</h2>
      {wall !== null && wall.length > 0 && <p className="lede">{t("home.wallLede", { n: wall.length })}</p>}
      {wall !== null && wall.length === 0 && (
        <p className="empty-note">
          {t("home.wallEmpty")}{" "}
          <Link to="/buat" className="link">
            {t("nav.create")}
          </Link>
        </p>
      )}
      {wall !== null && wall.length > 0 && (
        <ul className="keeps">
          {wall.map((o) => {
            const d = design(o.design)!;
            return (
              <li key={o.keepsakeId}>
                <Link to={`/p/${o.packetId}`} className="keep">
                  <Envelope design={d} label={d.name[lang]} state="open" amount={o.amount} symbol={o.symbol ?? ""} />
                  <span className="keep-title">
                    {t("home.wallItem", { id: o.packetId })}
                    {o.demo && <span className="tag">{t("common.demo")}</span>}
                  </span>
                  <span className="keep-meta mono">{short(o.recipient)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
