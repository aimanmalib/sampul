// /buat — make a packet: design, test share, equal shares, seal moment, expiry, greeting. The wallet signs the EIP-712
// Create terms; the server relays them (gas paid by Sampul). The link key is made here and only leaves inside the link.
import { useMemo, useState, type FormEvent } from "react";
import { formatUnits, parseUnits, type Address } from "viem";
import type { CreateTerms } from "../../../api/src/eip712.js";
import { ApiError, api } from "../api.js";
import { Link, useApp } from "../app.js";
import { deviceAddress, deviceKey, signCreateAsDevice } from "../device.js";
import { buildTerms, byteLength, createBody, newLinkKey, randomNonce, shareLink } from "../sign.js";
import { Envelope } from "../ui/Envelope.js";
import { ShareActions } from "../ui/Share.js";
import { ConnectButton, WalletChip } from "../ui/Wallet.js";
import { signCreate, walletErrorCode } from "../wallet.js";

const pad = (n: number) => String(n).padStart(2, "0");
const localInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

function tomorrowMorning(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  return localInput(d);
}

type Phase = { k: "form" } | { k: "signing" } | { k: "sending" } | { k: "done"; id: string; link: string; tx: string };

export function Create() {
  const { cfg, t, lang, wagmi, wallet } = useApp();
  const c = cfg!;
  const L = c.limits;
  const stocks = c.stocks.filter((s) => s.address);
  const [design, setDesign] = useState(c.designs[0]?.index ?? 0);
  const [share, setShare] = useState<string>(stocks[0]?.address ?? "");
  const [amount, setAmount] = useState("10");
  const [slots, setSlots] = useState(5);
  const [sealed, setSealed] = useState(true);
  const [sealAt, setSealAt] = useState(tomorrowMorning);
  const [expiryDays, setExpiryDays] = useState(L.expiryDefaultDays);
  const d = c.designs.find((x) => x.index === design) ?? c.designs[0]!;
  const [message, setMessage] = useState(d.greeting[lang]);
  const [touchedMsg, setTouchedMsg] = useState(false);
  const [phase, setPhase] = useState<Phase>({ k: "form" });
  const [err, setErr] = useState<string | null>(null);

  const stock = stocks.find((s) => s.address === share) ?? stocks[0];
  const bytes = byteLength(message);
  const total = useMemo(() => {
    try {
      return formatUnits(parseUnits(amount || "0", c.decimals) * BigInt(slots || 0), c.decimals);
    } catch {
      return "0";
    }
  }, [amount, slots, c.decimals]);
  const sealSec = sealed ? Math.floor(new Date(sealAt).getTime() / 1000) : 0;
  const amountOk = /^\d+(\.\d{1,6})?$/.test(amount) && Number(amount) > 0 && Number(amount) <= Number(L.maxAmountPerSlot) && Number(total) <= Number(L.maxPerPacket);
  const sealOk = !sealed || (Number.isFinite(sealSec) && sealSec * 1000 <= Date.now() + L.sealMaxDays * 86_400_000);
  const valid = amountOk && sealOk && slots >= 1 && slots <= L.maxSlots && bytes <= L.messageMaxBytes && !!stock?.address && !!c.packet;
  const busy = phase.k === "signing" || phase.k === "sending";

  const pickDesign = (i: number) => {
    setDesign(i);
    const nd = c.designs.find((x) => x.index === i);
    if (nd && !touchedMsg) setMessage(nd.greeting[lang]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !stock?.address) return;
    setErr(null);
    if (!c.relay || !c.packet) return setErr(c.packet ? "relay_off" : "not_live");
    // A connected wallet signs; without one, this phone's own key does (device.ts).
    const packet = c.packet;
    const dk = wallet.address ? null : deviceKey(c.device.storageKey);
    const creator = (dk ? deviceAddress(dk) : wallet.address) as Address;
    const signWith = dk ? (t2: CreateTerms) => signCreateAsDevice(dk, c.chainId, packet, t2) : wagmi ? (t2: CreateTerms) => signCreate(wagmi, c, t2) : null;
    if (!signWith) return;
    const link = newLinkKey();
    const now = Math.floor(Date.now() / 1000);
    const form = { share: stock.address, amount, slots, design, sealedUntil: sealed ? sealSec : 0, expiryDays, message };
    const terms = buildTerms(form, creator, link.address, c.decimals, now, L.signatureDeadlineMinutes, randomNonce());
    try {
      setPhase({ k: "signing" });
      const sig = await signWith(terms);
      setPhase({ k: "sending" });
      const r = await api.relayCreate(createBody(terms, message, sig));
      setPhase({ k: "done", id: r.packetId, link: shareLink(location.origin, r.packetId, link.key), tx: r.txHash });
    } catch (e2) {
      setPhase({ k: "form" });
      setErr(e2 instanceof ApiError ? e2.code : walletErrorCode(e2));
    }
  };

  if (phase.k === "done") {
    return (
      <section className="wrap page done">
        <div className="done-art">
          <Envelope design={d} label={d.name[lang]} state={sealed ? "sealed" : "closed"} />
        </div>
        <div className="done-text">
          <h1 className="h2">{t("create.doneTitle", { id: phase.id })}</h1>
          <p className="lede">{t("create.doneLede")}</p>
          <ShareActions url={phase.link} text={t("create.shareText", { url: phase.link })} />
          <p className="hint">{t("create.keepLink")}</p>
          <p className="row">
            <Link to={`/p/${phase.id}`} className="btn alt">
              {t("create.openPage")}
            </Link>
            <a className="link" href={`${c.explorer}/tx/${phase.tx}`} target="_blank" rel="noreferrer">
              {t("common.viewTx")}
            </a>
          </p>
        </div>
      </section>
    );
  }

  const errKey = err === "not_live" ? "create.notLive" : err === "relay_off" ? "create.relayOff" : err ? `error.${err}` : null;
  return (
    <section className="wrap page create">
      <div className="create-head">
        <h1 className="h2">{t("create.title")}</h1>
        <p className="lede">{t("create.lede")}</p>
      </div>
      <div className="create-grid">
        <aside className="preview" aria-hidden="true">
          <Envelope design={d} label={d.name[lang]} state={sealed ? "sealed" : "closed"} />
          <p className="mono total">{t("create.total", { total, symbol: stock?.symbol ?? "", slots })}</p>
        </aside>
        <form className="form" onSubmit={(e) => void submit(e)} noValidate>
          <fieldset className="designs">
            <legend>{t("create.design")}</legend>
            {c.designs.map((x) => (
              <label key={x.index} className={x.index === design ? "on" : ""}>
                <input type="radio" name="design" value={x.index} checked={x.index === design} onChange={() => pickDesign(x.index)} />
                <Envelope design={x} label={x.name[lang]} state="closed" />
                <span>{x.name[lang]}</span>
              </label>
            ))}
          </fieldset>

          <label className="field">
            <span>{t("create.stock")}</span>
            <select value={share} onChange={(e) => setShare(e.target.value)}>
              {stocks.map((s) => (
                <option key={s.ticker} value={s.address ?? ""}>
                  {s.symbol} · {s.company}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <label className="field">
              <span>{t("create.amount")}</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} aria-invalid={!amountOk} />
            </label>
            <label className="field">
              <span>{t("create.slots")}</span>
              <input type="number" min={1} max={L.maxSlots} value={slots} onChange={(e) => setSlots(Math.max(0, Math.min(L.maxSlots, Number(e.target.value) || 0)))} />
            </label>
          </div>
          <p className="hint">{t("create.slotsHint", { max: L.maxSlots })}</p>

          <fieldset className="seal-choice">
            <legend>{t("create.seal")}</legend>
            <label>
              <input type="radio" name="seal" checked={sealed} onChange={() => setSealed(true)} />
              {t("create.sealAt")}
            </label>
            <label>
              <input type="radio" name="seal" checked={!sealed} onChange={() => setSealed(false)} />
              {t("create.sealNone")}
            </label>
            {sealed && (
              <input type="datetime-local" className="mono" value={sealAt} min={localInput(new Date())} onChange={(e) => setSealAt(e.target.value)} aria-invalid={!sealOk} aria-label={t("create.seal")} />
            )}
            <p className="hint">{t("create.sealHint")}</p>
          </fieldset>

          <label className="field">
            <span>{t("create.expiry")}</span>
            <select value={expiryDays} onChange={(e) => setExpiryDays(Number(e.target.value))}>
              {[...new Set([L.expiryMinDays, 7, 14, L.expiryDefaultDays, 60, L.expiryMaxDays])]
                .filter((n) => n >= L.expiryMinDays && n <= L.expiryMaxDays)
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {t("create.expiryDays", { n })}
                  </option>
                ))}
            </select>
          </label>
          <p className="hint">{t("create.expiryHint")}</p>

          <label className="field">
            <span>{t("create.message")}</span>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => {
                setTouchedMsg(true);
                setMessage(e.target.value);
              }}
              aria-invalid={bytes > L.messageMaxBytes}
            />
          </label>
          <p className={`hint${bytes > L.messageMaxBytes ? " over" : ""}`}>{t("create.messageHint", { used: bytes, max: L.messageMaxBytes })}</p>

          <div className="submit">
            {wallet.address ? (
              <>
                <button className="btn main" type="submit" disabled={!valid || busy}>
                  {phase.k === "signing" ? t("create.signing") : phase.k === "sending" ? t("create.sending") : t("create.submit")}
                </button>
                <WalletChip />
              </>
            ) : (
              <>
                <button className="btn main" type="submit" disabled={!valid || busy}>
                  {phase.k === "signing" ? t("create.signing") : phase.k === "sending" ? t("create.sending") : t("create.makeHere")}
                </button>
                <ConnectButton alt label={t("common.useWallet")} />
                <p className="hint device-note">{t("common.deviceNote")}</p>
              </>
            )}
            {errKey && (
              <p className="err" role="alert">
                {t(errKey)}
              </p>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
