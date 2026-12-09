// / — Persuade: the kampung world and title, the live chain count, how a packet travels (with the real demo packet in a
// phone frame), the six designs, the wall of recent openings and the questions. The disclaimer sits in the footer.
import { Link, useApp } from "../app.js";
import { Designs, Steps } from "../home/Story.js";
import { Faq } from "../home/Faq.js";
import { StatsLine } from "../home/StatsLine.js";
import { Wall } from "../home/Wall.js";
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
        <StatsLine />
      </section>
      <Steps />
      <Designs />
      <Wall />
      <Faq />
    </>
  );
}
