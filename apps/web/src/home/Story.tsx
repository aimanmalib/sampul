// How a packet travels (sealed -> opened together -> kept), drawn with the real packet art, beside the showcase packet
// running live in a phone frame; then the six festive designs from config/designs.json.
import { Link, useApp } from "../app.js";
import { Envelope } from "../ui/Envelope.js";

export function Steps() {
  const { t, cfg, design, lang } = useApp();
  const show = cfg!.home.showcasePacketId;
  const states = ["sealed", "closed", "open"] as const;
  const designs = [0, 1, 2].map((i) => design(cfg!.designs[i % cfg!.designs.length]!.index)!);
  return (
    <section className="steps wrap">
      <div className="steps-text">
        <h2 className="h2">{t("home.stepsTitle")}</h2>
        <ol>
          {states.map((st, i) => (
            <li key={st}>
              <Envelope design={designs[i]!} label={designs[i]!.name[lang]} state={st} amount="10" symbol={cfg!.stocks[0]?.symbol ?? ""} />
              <div>
                <h3 className="h3">{t(`home.step${i + 1}`)}</h3>
                <p>{t(`home.step${i + 1}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      {show && (
        <figure className="phone-wrap">
          <div className="phone">
            <div className="phone-screen">
              <iframe src={`/p/${show}`} title={t("home.phoneLabel", { id: show })} loading="lazy" tabIndex={-1} />
            </div>
          </div>
          <figcaption>
            <Link to={`/p/${show}`} className="link">
              {t("home.phoneLink", { id: show })}
            </Link>
          </figcaption>
        </figure>
      )}
    </section>
  );
}

export function Designs() {
  const { t, cfg, lang } = useApp();
  return (
    <section className="designs-row wrap">
      <h2 className="h2">{t("home.designsTitle")}</h2>
      <p className="lede">{t("home.designsLede")}</p>
      <ul>
        {cfg!.designs.map((d) => (
          <li key={d.index}>
            <Envelope design={d} label={d.name[lang]} state="sealed" />
          </li>
        ))}
      </ul>
    </section>
  );
}
