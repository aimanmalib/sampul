// Wallet connection through @wagmi/core: browser wallets found by EIP-6963 plus window.ethereum, and the Coinbase Wallet
// SDK. Sampul never sends a transaction from the user's wallet: it only asks for EIP-712 signatures (gas is relayed).
import { coinbaseWallet, injected } from "@wagmi/connectors";
import {
  connect,
  createConfig,
  disconnect,
  getConnection,
  getConnectors,
  http,
  reconnect,
  signTypedData,
  switchChain,
  watchConnection,
  watchConnectors,
  type Config,
  type Connector,
} from "@wagmi/core";
import { defineChain, type Address, type Hex } from "viem";
import type { PublicConfig } from "./api.js";
import { createTypes, domain, openTypes } from "./sign.js";
import type { CreateTerms } from "../../api/src/eip712.js";

export function walletConfig(c: PublicConfig): Config {
  const rpc = c.rpc ?? undefined;
  const chain = defineChain({
    id: c.chainId,
    name: c.chainName,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: rpc ? [rpc] : [] } },
    blockExplorers: { default: { name: "Blockscout", url: c.explorer } },
  });
  return createConfig({
    chains: [chain],
    connectors: [injected(), coinbaseWallet({ appName: c.name })],
    transports: { [chain.id]: http(rpc) },
    multiInjectedProviderDiscovery: true,
  });
}

export interface WalletState {
  address: Address | null;
  chainId: number | null;
}

/** Wallets worth showing: injected entries only when a provider really exists, one entry per name. */
export function usableConnectors(list: readonly Connector[]): Connector[] {
  const hasInjected = typeof window !== "undefined" && "ethereum" in window;
  const seen = new Set<string>();
  return list.filter((c) => {
    if (c.id === "injected" && (!hasInjected || list.some((o) => o.type === "injected" && o.id !== "injected"))) return false;
    if (seen.has(c.name)) return false;
    seen.add(c.name);
    return true;
  });
}

export function watchWallet(config: Config, on: (s: WalletState) => void, onConnectors: (c: Connector[]) => void): () => void {
  const read = () => {
    const a = getConnection(config);
    on({ address: (a.address as Address | undefined) ?? null, chainId: a.chainId ?? null });
  };
  read();
  onConnectors(usableConnectors(getConnectors(config)));
  void reconnect(config).catch(() => undefined);
  const stopA = watchConnection(config, { onChange: read });
  const stopC = watchConnectors(config, { onChange: (c) => onConnectors(usableConnectors(c)) });
  return () => {
    stopA();
    stopC();
  };
}

export const connectWith = (config: Config, connector: Connector, chainId: number) => connect(config, { connector, chainId });
export const disconnectWallet = (config: Config) => disconnect(config);

async function onChain(config: Config, chainId: number): Promise<void> {
  if (getConnection(config).chainId !== chainId) await switchChain(config, { chainId });
}

export async function signCreate(config: Config, c: PublicConfig, terms: CreateTerms): Promise<Hex> {
  await onChain(config, c.chainId);
  return signTypedData(config, {
    account: terms.creator,
    domain: domain(c.chainId, c.packet as Address),
    types: createTypes,
    primaryType: "Create",
    message: terms,
  });
}

export async function signOpen(config: Config, c: PublicConfig, account: Address, packetId: bigint, deadline: bigint): Promise<Hex> {
  await onChain(config, c.chainId);
  return signTypedData(config, {
    account,
    domain: domain(c.chainId, c.packet as Address),
    types: openTypes,
    primaryType: "Open",
    message: { packetId, deadline },
  });
}

/** Maps wallet errors to language-file codes under "error.". */
export function walletErrorCode(e: unknown): string {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/reject|denied|cancel/i.test(msg)) return "rejected";
  if (/chain/i.test(msg)) return "wrong_chain";
  return "chain_error";
}
