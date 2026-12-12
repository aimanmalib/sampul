// /p/:id — one packet. The kampung strip shows one window per share, lit for each opening on chain. While sealed, the
// countdown runs to the shared second; after it, the holder of the link key opens one share with a wallet signature.
import { useCallback, useEffect, useState } from "react";
import type { Address, Hex } from "viem";
import { ApiError, api, type PacketView } from "../api.js";
import { Link, short, useApp } from "../app.js";
import { deviceAddress, deviceKey, readDeviceKey, signOpenAsDevice } from "../device.js";
import { linkKeyFromHash, signClaim } from "../sign.js";
import { Envelope } from "../ui/Envelope.js";
import { Kampung } from "../ui/Kampung.js";
import { countdown, formatWhen, useNow } from "../ui/time.js";
import { ConnectButton, WalletChip } from "../ui/Wallet.js";
import { signOpen, walletErrorCode } from "../wallet.js";

export function Packet({ id }: { id: string }) {
  const { cfg, t, lang, wagmi, wallet, design } = useApp();
  const c = cfg!;
  const [view, setView] = useState<PacketView | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<{ who: Address; device: boolean } | null>(null);
  const [devKey, setDevKey] = useState(() => readDeviceKey(c.device.storageKey));
  const now = useNow();
  const key = linkKeyFromHash(location.hash);

  const load = useCallback(() => {
    api.packet(id).then(
      (v) => {
        setView(v);
        setMissing(null);
      },
      (e: unknown) => setMissing(e instanceof ApiError && e.status === 404 ? "packet.notFound" : `error.${e instanceof ApiError ? e.code : "chain_error"}`),
    );
  }, [id]);
  useEffect(load, [load]);

  if (missing) return <p className="state wrap">{t(missing)}</p>;
  if (!view) return <p className="state wrap">{t("common.loading")}</p>;

  const d = design(view.design.index)!;
  const symbol = view.share.symbol ?? "";
  const nowSec = Math.floor(now / 1000);
  const sealed = nowSec < view.sealedUntil;
  const expired = nowSec >= view.expiresAt;
  const full = view.opened >= view.slots;
  // Who "you" are on this page: the connected wallet and/or the key this phone keeps for wallet-free use.
  const devAddr = devKey ? deviceAddress(devKey) : null;
  const mineAll = [wallet.address, devAddr].filter((a): a is Address => !!a).map((a) => a.toLowerCase());
  const isCreator = mineAll.includes(view.creator.toLowerCase());
  const openedBy = view.opens.find((o) => mineAll.includes(o.recipient.toLowerCase()));
  const showOpen = !!mine || !!openedBy;
  const albumOf = mine?.who ?? openedBy?.recipient ?? wallet.address ?? devAddr;
  const onDevice = mine ? mine.device : !!openedBy && openedBy.recipient.toLowerCase() === devAddr?.toLowerCase();

  const openAs = async (who: Address, device: boolean, signRecipient: (pid: bigint, deadline: bigint) => Promise<Hex>) => {
    if (!key || !c.packet) return;
    setBusy(true);
    setErr(null);
    try {
      const pid = BigInt(view.id);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + Math.max(1, c.limits.signatureDeadlineMinutes - 1) * 60);
      const recipientSig = await signRecipient(pid, deadline);
      const linkSig = await signClaim(key, c.chainId, c.packet, pid, who);
      await api.relayClaim({ packetId: view.id, recipient: who, deadline: deadline.toString(), linkSig, recipientSig });
      setMine({ who, device });
      setView({ ...view, opened: view.opened + 1, opens: [...view.opens, { recipient: who, keepsakeId: "", tx: "" }] });
      setTimeout(load, 4000);
    } catch (e) {
      setErr(e instanceof ApiError ? e.code : walletErrorCode(e));
    } finally {
      setBusy(false);
    }
  };
  const open = () => {
    if (!wagmi || !wallet.address) return;
    const who = wallet.address as Address;
    return openAs(who, false, (pid, deadline) => signOpen(wagmi, c, who, pid, deadline));
  };
  const openHere = () => {
    if (!c.packet) return;
    const k = deviceKey(c.device.storageKey);
    setDevKey(k);
    const packet = c.packet;
    return openAs(deviceAddress(k), true, (pid, deadline) => signOpenAsDevice(k, c.chainId, packet, pid, deadline));
  };

  let status;
  if (showOpen) {
    status = (
      <div className="opened-note" role="status">
        <h2 className="h3">{t(onDevice ? "packet.openedTitleDevice" : "packet.openedTitle", { amount: view.amountPerSlotDisplay, symbol })}</h2>
        <p>{t("packet.openedLede")}</p>
        <Link to={`/w/${albumOf}`} className="btn alt">
          {t("packet.seeAlbum")}
        </Link>
      </div>
    );
  } else if (view.reclaimed) status = <p className="note">{t("packet.reclaimed")}</p>;
  else if (expired) status = <p className="note">{t("packet.expired")}</p>;
  else if (full) status = <p className="note">{t("packet.allOpened")}</p>;
  else if (sealed)
    status = (
      <p className="countdown">
        <span>{t("packet.sealed")}</span>
        <b className="mono" aria-live="off">
          {countdown(view.sealedUntil - nowSec, t("packet.d"))}
        </b>
        <small>{t("packet.sealedUntil", { time: formatWhen(view.sealedUntil, lang) })}</small>
      </p>
    );
  else if (!key) status = <p className="note">{t("packet.noKey")}</p>;
  else if (isCreator) status = <p className="note">{t("packet.creator")}</p>;
  else
    status = (
      <div className="act">
        {wallet.address ? (
          <>
            <button type="button" className="btn main big" onClick={() => void open()} disabled={busy}>
              {busy ? t("packet.opening") : t("packet.open")}
            </button>
            <WalletChip />
          </>
        ) : (
          <>
            <button type="button" className="btn main big" onClick={() => void openHere()} disabled={busy}>
              {busy ? t("packet.opening") : t("packet.openHere")}
            </button>
            <ConnectButton alt label={t("common.useWallet")} />
            <p className="hint device-note">{t("common.deviceNote")}</p>
          </>
        )}
        {err && (
          <p className="err" role="alert">
            {t(`error.${err}`)}
          </p>
        )}
      </div>
    );

  return (
    <>
      <div className="strip">
        <Kampung designs={c.designs} design={d} mode="packet" slots={view.slots} lit={view.opened} label={t("packet.windows", { opened: view.opened, slots: view.slots })} />
        <p className="wrap strip-count mono">{t("packet.windows", { opened: view.opened, slots: view.slots })}</p>
      </div>
      <section className="wrap page packet">
        <div className={`packet-art${showOpen ? " opening" : ""}`}>
          <Envelope design={d} label={d.name[lang]} state={showOpen ? "open" : sealed ? "sealed" : "closed"} amount={view.amountPerSlotDisplay} symbol={symbol} />
        </div>
        <div className="packet-info">
          <h1 className="h2">
            {t("packet.title", { id: view.id })}
            {view.demo && <span className="tag">{t("common.demo")}</span>}
          </h1>
          <p className="meta">
            {t("common.from", { who: isCreator ? t("common.you") : short(view.creator) })}
            <span className="mono">{t("packet.share", { amount: view.amountPerSlotDisplay, symbol })}</span>
          </p>
          {view.message && <blockquote className="greeting">{view.message}</blockquote>}
          {status}
          <div className="openers">
            <h2 className="h3">{t("packet.openers")}</h2>
            {view.opens.length === 0 ? (
              <p className="hint">{t("packet.noOpeners")}</p>
            ) : (
              <ul>
                {view.opens.map((o, i) => (
                  <li key={`${o.recipient}-${i}`}>
                    <Link to={`/w/${o.recipient}`} className="mono">
                      {short(o.recipient)}
                    </Link>
                    {o.tx && (
                      <a className="link" href={`${c.explorer}/tx/${o.tx}`} target="_blank" rel="noreferrer">
                        {t("common.viewTx")}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="hint">{t("packet.expires", { time: formatWhen(view.expiresAt, lang) })}</p>
          </div>
        </div>
      </section>
    </>
  );
}
