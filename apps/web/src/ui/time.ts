// Countdown and date helpers. Times are shown in the viewer's own clock; the chain stores unix seconds.
import { useEffect, useState } from "react";

export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "3h 04:05:06" style (day letter from the language file); hours:minutes:seconds under a day. */
export function countdown(seconds: number, dayLetter: string): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86_400);
  const hms = `${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  return d > 0 ? `${d}${dayLetter} ${hms}` : hms;
}

export function formatWhen(unix: number, lang: string): string {
  return new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(unix * 1000));
}
