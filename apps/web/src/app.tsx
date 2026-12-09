// App shell state shared by every page: public config, language, wallet and a tiny history router.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Config as WagmiConfig, Connector } from "@wagmi/core";
import { api, type Design, type PublicConfig } from "./api.js";
import { DEFAULT_LANG, isLang, t as translate, type Lang } from "./i18n/index.js";
import { walletConfig, watchWallet, type WalletState } from "./wallet.js";

interface Ctx {
  cfg: PublicConfig | null;
  cfgError: string | null;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  wagmi: WagmiConfig | null;
  wallet: WalletState;
  connectors: Connector[];
  path: string;
  go: (to: string) => void;
  design: (index: number) => Design | null;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

const LANG_KEY = "sampul.lang";

function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get("lang");
  if (isLang(q)) return q;
  const saved = localStorage.getItem(LANG_KEY);
  return isLang(saved) ? saved : DEFAULT_LANG;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  const [cfgError, setCfgError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [wallet, setWallet] = useState<WalletState>({ address: null, chainId: null });
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [path, setPath] = useState(location.pathname);

  useEffect(() => {
    api.config().then(setCfg, (e: { code?: string }) => setCfgError(e.code ?? "chain_error"));
    const onPop = () => setPath(location.pathname);
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const wagmi = useMemo(() => (cfg ? walletConfig(cfg) : null), [cfg]);
  useEffect(() => (wagmi ? watchWallet(wagmi, setWallet, setConnectors) : undefined), [wagmi]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(LANG_KEY, l);
    setLangState(l);
  }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const go = useCallback((to: string) => {
    history.pushState(null, "", to);
    setPath(new URL(to, location.href).pathname);
    scrollTo(0, 0);
  }, []);
  const design = useCallback((index: number) => cfg?.designs.find((d) => d.index === index) ?? cfg?.designs[0] ?? null, [cfg]);

  const value = { cfg, cfgError, lang, setLang, t, wagmi, wallet, connectors, path, go, design };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

/** In-app link: keeps normal link behaviour (new tab, copy address) and routes plain clicks without a reload. */
export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const { go } = useApp();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
