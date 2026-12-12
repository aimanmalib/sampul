// /w/:address — a wallet's album: keepsakes (packets it opened, drawn open with the share inside) and packets it sent.
// /w without an address asks to connect and then shows the connected wallet's album.
import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { ApiError, api, type Album as AlbumData } from "../api.js";
import { Link, short, useApp } from "../app.js";
import { Envelope } from "../ui/Envelope.js";
import { formatWhen } from "../ui/time.js";
import { deviceAddress, readDeviceKey } from "../device.js";
import { ConnectButton } from "../ui/Wallet.js";

export function Album({ address }: { address: string | null }) {
  const { t, lang, wallet, design, go, cfg } = useApp();
  const devKey = cfg ? readDeviceKey(cfg.device.storageKey) : null;
  const devAddr = devKey ? deviceAddress(devKey) : null;
  const [data, setData] = useState<AlbumData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const valid = address !== null && isAddress(address, { strict: false });

  useEffect(() => {
    // The wallet's album first; without one, the album of the key this phone keeps (wallet-free opens).
    const mine = wallet.address ?? devAddr;
    if (!address && mine) go(`/w/${mine}`);
  }, [address, wallet.address, devAddr, go]);

  useEffect(() => {
    if (!valid) return;
    api.album(address).then(setData, (e: unknown) => setErr(e instanceof ApiError ? e.code : "chain_error"));
  }, [address, valid]);

  if (!address)
    return (
      <section className="wrap page album-empty">
        <h1 className="h2">{t("album.yours")}</h1>
        <p className="lede">{t("album.connectLede")}</p>
        <ConnectButton />
      </section>
    );
  if (!valid) return <p className="state wrap">{t("album.badAddress")}</p>;
  if (err) return <p className="state wrap">{t(`error.${err}`)}</p>;
  if (!data) return <p className="state wrap">{t("common.loading")}</p>;

  const own = [wallet.address, devAddr].some((a) => a?.toLowerCase() === data.address.toLowerCase());
  return (
    <section className="wrap page album">
      <h1 className="h2">{own ? t("album.yours") : t("album.title")}</h1>
      <p className="mono addr">{data.address}</p>

      <h2 className="h3 shelf-title">
        {t("album.kept")} <span className="count mono">{data.kept.length}</span>
      </h2>
      {data.kept.length === 0 ? (
        <p className="empty-note">
          {t("album.keptEmpty")}{" "}
          <Link to="/buat" className="link">
            {t("nav.create")}
          </Link>
        </p>
      ) : (
        <ul className="keeps">
          {data.kept.map((k) => {
            const d = design(k.design)!;
            return (
              <li key={k.keepsakeId}>
                <Link to={`/p/${k.packetId}`} className="keep">
                  <Envelope design={d} label={d.name[lang]} state="open" amount={k.amount} symbol={k.symbol ?? ""} />
                  <span className="keep-title">
                    {t("packet.title", { id: k.packetId })}
                    {k.demo && <span className="tag">{t("common.demo")}</span>}
                  </span>
                  <span className="keep-meta">{t("common.from", { who: short(k.creator) })}</span>
                  {k.message && <span className="keep-msg">{k.message}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="h3 shelf-title">
        {t("album.sent")} <span className="count mono">{data.sent.length}</span>
      </h2>
      {data.sent.length === 0 ? (
        <p className="empty-note">{t("album.sentEmpty")}</p>
      ) : (
        <ul className="sent">
          {data.sent.map((s) => {
            const d = design(s.design)!;
            return (
              <li key={s.packetId}>
                <Link to={`/p/${s.packetId}`} className="sent-row">
                  <Envelope design={d} label={d.name[lang]} state={s.sealedUntil * 1000 > Date.now() ? "sealed" : "closed"} />
                  <span>
                    <b>
                      {t("packet.title", { id: s.packetId })}
                      {s.demo && <span className="tag">{t("common.demo")}</span>}
                    </b>
                    <span className="mono">{t("packet.share", { amount: s.amountPerSlot, symbol: s.symbol ?? "" })}</span>
                    <span className="mono">{t("album.openedOf", { opened: s.opened, slots: s.slots })}</span>
                    {s.sealedUntil > 0 && <span className="hint">{t("packet.sealedUntil", { time: formatWhen(s.sealedUntil, lang) })}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
