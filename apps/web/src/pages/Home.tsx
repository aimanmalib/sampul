// / — the world first (S4 keeps it short; the full home page with the wall, stats and questions comes in S5).
import { Link, useApp } from "../app.js";
import { Kampung } from "../ui/Kampung.js";

export function Home() {
  const { t, cfg, wallet } = useApp();
  return (
    <>
      <div className="world">
        <Kampung designs={cfg!.designs} mode="ambient" label={t("home.worldLabel")} />
      </div>
      <section className="title">
        <div className="wrap">
          <h1>{t("home.title")}</h1>
          <div>
            <p className="lede">{t("home.lede")}</p>
            <div className="row cta">
              <Link to="/buat" className="btn main">
                {t("nav.create")}
              </Link>
              <Link to={wallet.address ? `/w/${wallet.address}` : "/w"} className="btn alt on-dark">
                {t("home.seeAlbum")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
