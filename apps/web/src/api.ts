// The web app's view of the server: public config, packets, albums, stats and the two relay calls.
// Error answers carry a snake_case code that is also a key under "error." in the language files.
import type { Address, Hex } from "viem";

// Shapes are the server's own types (type-only imports, erased at build): one definition for both sides.
export type { Design } from "../../api/src/config.js";
export type { PacketView } from "../../api/src/packets.js";
export type { Album } from "../../api/src/album.js";
export type { Stats } from "../../api/src/stats.js";
export type { WallEntry } from "../../api/src/wall.js";
import type { Stats } from "../../api/src/stats.js";
import type { WallEntry } from "../../api/src/wall.js";
import type { Album } from "../../api/src/album.js";
import type { PacketView } from "../../api/src/packets.js";
import type { publicConfig } from "../../api/src/server.js";

type Stock = ReturnType<typeof publicConfig>["stocks"][number];
/** /api/config as the page uses it: stock addresses are known once deployed (the page only lists those with one). */
export type PublicConfig = Omit<ReturnType<typeof publicConfig>, "stocks" | "packet"> & { packet: Address | null; stocks: (Omit<Stock, "address"> & { address: Address | null })[] };

export interface RelayResult {
  txHash: Hex;
  packetId: string;
  keepsakeId?: string;
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(path, init);
  } catch {
    throw new ApiError("chain_error", 0);
  }
  const body = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new ApiError(body.error ?? "chain_error", r.status);
  return body as T;
}

const post = <T>(path: string, body: unknown) =>
  call<T>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  config: () => call<PublicConfig>("/api/config"),
  packet: (id: string) => call<PacketView>(`/api/packet/${encodeURIComponent(id)}`),
  album: (address: string) => call<Album>(`/api/wallet/${encodeURIComponent(address)}`),
  stats: () => call<Stats & { syncedTo: string }>("/api/stats"),
  wall: () => call<{ openings: WallEntry[] }>("/api/wall"),
  relayCreate: (body: unknown) => post<RelayResult>("/api/relay/create", body),
  relayClaim: (body: unknown) => post<RelayResult>("/api/relay/claim", body),
};
