import { useEffect } from "react";
import { useApp } from "./app.js";
import { Album } from "./pages/Album.js";
import { Create } from "./pages/Create.js";
import { Home } from "./pages/Home.js";
import { Packet } from "./pages/Packet.js";
import { Stats } from "./pages/Stats.js";
import { Shell } from "./ui/Shell.js";

export function Routes() {
  const { path, t, cfg, cfgError } = useApp();
  useEffect(() => {
    document.title = `Sampul — ${t("meta.title").split("—")[1]?.trim() ?? ""}`;
  }, [t]);
  let page;
  let m: RegExpExecArray | null;
  if (cfgError) page = <p className="state wrap">{t(`error.${cfgError}`)}</p>;
  else if (!cfg) page = <p className="state wrap">{t("common.loading")}</p>;
  else if (path === "/buat") page = <Create />;
  else if (/^\/stats\/?$/.test(path)) page = <Stats />;
  else if ((m = /^\/p\/([1-9][0-9]{0,30})\/?$/.exec(path))) page = <Packet id={m[1] as string} key={m[1]} />;
  else if ((m = /^\/w(?:\/([^/]+))?\/?$/.exec(path))) page = <Album address={m[1] ?? null} key={m[1] ?? "me"} />;
  else page = <Home />;
  return <Shell>{page}</Shell>;
}
