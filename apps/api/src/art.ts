// Packet and keepsake art: one parametrised SVG template (an envelope with a flap and a seal) coloured from
// config/designs.json, plus ERC-721 metadata. All user text is escaped; the greeting is not drawn (it can be long).
import type { Design, Localised } from "./config.js";

export interface ArtInput {
  tokenId: bigint;
  kind: "packet" | "keepsake";
  packetId: bigint;
  design: Design;
  symbol: string;
  amount: string;
  appName: string;
}

export function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] ?? c);
}

export function packetSvg(a: ArtInput): string {
  const { paper, ink, accent } = a.design.colors;
  const e = escapeXml;
  const label = a.kind === "packet" ? `#${a.packetId}` : `#${a.packetId} · ${a.tokenId}`;
  // Opened keepsakes show the flap folded back; sealed packets keep it closed over the seal.
  const flap = a.kind === "packet" ? "M40 120 L300 330 L560 120 Z" : "M40 120 L300 -60 L560 120 Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800" role="img" aria-label="${e(a.appName)} ${e(label)}">
<rect width="600" height="800" fill="${ink}"/>
<rect x="40" y="120" width="520" height="620" rx="18" fill="${paper}"/>
<path d="${flap}" fill="${accent}" opacity="0.92"/>
<circle cx="300" cy="${a.kind === "packet" ? 330 : 120}" r="46" fill="${ink}" stroke="${accent}" stroke-width="6"/>
<text x="300" y="${a.kind === "packet" ? 342 : 132}" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="34" font-weight="700" fill="${paper}">${e(a.appName.slice(0, 1))}</text>
<text x="300" y="520" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="64" font-weight="800" fill="${ink}">${e(a.amount)}</text>
<text x="300" y="572" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="30" fill="${ink}">${e(a.symbol)}</text>
<text x="300" y="660" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="28" fill="${ink}">${e(a.design.name.en)}</text>
<text x="300" y="700" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="22" fill="${ink}" opacity="0.8">${e(label)}</text>
</svg>`;
}

export interface MetaInput extends ArtInput {
  url: string;
  sealedUntil: bigint;
  demo: boolean;
  testnetNote: Localised;
}

export function metadata(m: MetaInput) {
  const what = m.kind === "packet" ? "Packet" : "Keepsake";
  const attributes: { trait_type: string; value: string | number; display_type?: string }[] = [
    { trait_type: "Kind", value: what },
    { trait_type: "Design", value: m.design.name.en },
    { trait_type: "Packet", value: Number(m.packetId) },
    { trait_type: "Test share", value: m.symbol },
    { trait_type: "Amount", value: m.amount },
    { trait_type: "Sealed until", value: Number(m.sealedUntil), display_type: "date" },
  ];
  if (m.demo) attributes.push({ trait_type: "Demo", value: "yes" });
  return {
    name: `${m.appName} ${what} #${m.kind === "packet" ? m.packetId : m.tokenId}`,
    description: `${m.design.greeting.en} ${m.testnetNote.en}`,
    image: `${m.url}/art/${m.tokenId}.svg`,
    external_url: `${m.url}/p/${m.packetId}`,
    attributes,
  };
}
