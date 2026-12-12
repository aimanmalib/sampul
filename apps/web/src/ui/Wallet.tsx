// Connect control used where a signature is needed: one primary button that unfolds the available wallets in place.
import { useState } from "react";
import { short, useApp } from "../app.js";
import { connectWith, disconnectWallet, walletErrorCode } from "../wallet.js";

/** `alt`: drawn as the second (outlined) button when a wallet-free action is the main one beside it. */
export function ConnectButton({ label, alt }: { label?: string; alt?: boolean }) {
  const { t, wagmi, cfg, connectors } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!wagmi || !cfg) return null;
  const choose = async (i: number) => {
    const c = connectors[i];
    if (!c) return;
    setBusy(true);
    setErr(null);
    try {
      await connectWith(wagmi, c, cfg.chainId);
      setOpen(false);
    } catch (e) {
      setErr(walletErrorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="connect">
      <button type="button" className={alt ? "btn alt" : "btn main"} aria-expanded={open} onClick={() => (connectors.length === 1 ? void choose(0) : setOpen(!open))} disabled={busy}>
        {busy ? t("common.connecting") : (label ?? t("common.connectWallet"))}
      </button>
      {open && (
        <ul className="wallets" aria-label={t("common.chooseWallet")}>
          {connectors.length === 0 && <li className="note">{t("common.noWallet")}</li>}
          {connectors.map((c, i) => (
            <li key={c.uid}>
              <button type="button" className="btn alt" onClick={() => void choose(i)} disabled={busy}>
                {c.icon && <img src={c.icon} alt="" width="20" height="20" />}
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="err" role="alert">{t(`error.${err}`)}</p>}
    </div>
  );
}

export function WalletChip() {
  const { t, wagmi, wallet } = useApp();
  if (!wagmi || !wallet.address) return null;
  return (
    <span className="chip">
      <span className="mono">{short(wallet.address)}</span>
      <button type="button" className="link" onClick={() => void disconnectWallet(wagmi)}>
        {t("common.disconnect")}
      </button>
    </span>
  );
}
