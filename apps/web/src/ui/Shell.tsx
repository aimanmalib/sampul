// Night header (brand mark + short nav + language), page body, night footer with the fixed disclaimer.
import type { ReactNode } from "react";
import { Link, useApp } from "../app.js";
import { Brand } from "./Envelope.js";

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang, path, wallet } = useApp();
  const here = (p: string) => (path === p || (p !== "/" && path.startsWith(p)) ? "page" : undefined);
  const album = wallet.address ? `/w/${wallet.address}` : "/w";
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link to="/" className="brand">
            <Brand />
            <span>Sampul</span>
          </Link>
          <nav aria-label="Sampul">
            <Link to="/buat" className={here("/buat") ? "on" : ""}>
              {t("nav.create")}
            </Link>
            <Link to={album} className={here("/w") ? "on" : ""}>
              {t("nav.album")}
            </Link>
          </nav>
          <button type="button" className="lang" lang={lang === "ms" ? "en" : "ms"} onClick={() => setLang(lang === "ms" ? "en" : "ms")}>
            {lang === "ms" ? "EN" : "BM"}
            <span className="sr">{t("nav.language")}</span>
          </button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="foot">
        <div className="wrap">
          <p>{t("disclaimer.full")}</p>
          <nav aria-label={t("nav.more")} className="foot-nav">
            <Link to="/stats">{t("nav.stats")}</Link>
            <Link to="/buat">{t("nav.create")}</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
