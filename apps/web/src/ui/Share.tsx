// Share a packet link: WhatsApp (the channel packets travel in) and copy, with the link itself visible and selectable.
import { useState } from "react";
import { useApp } from "../app.js";

export function ShareActions({ url, text }: { url: string; text: string }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the field stays selectable */
    }
  };
  return (
    <div className="share">
      <input className="mono linkbox" readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={t("common.copyLink")} />
      <div className="row">
        <a className="btn main" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          {t("common.shareWhatsApp")}
        </a>
        <button type="button" className="btn alt" onClick={() => void copy()}>
          {copied ? t("common.copied") : t("common.copyLink")}
        </button>
      </div>
    </div>
  );
}
