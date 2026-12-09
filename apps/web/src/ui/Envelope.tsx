// One festive packet drawn from its design colours (config/designs.json). Sealed = flap down with the red seal;
// open = flap folded back with the share card standing out of it. Used on every screen so a packet always looks the same.
import type { Design } from "../api.js";

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v * f);
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function Motif({ d }: { d: Design }) {
  const a = d.colors.accent;
  const k = d.colors.ink;
  switch (d.id) {
    case "raya":
      return (
        <g fill="none" stroke={a} strokeWidth="2">
          <path d="M60 150l20-20 20 20-20 20z" />
          <path d="M70 150l10-10 10 10-10 10z" />
          <path d="M80 170v26M74 196h12" />
        </g>
      );
    case "cny":
      return (
        <g fill="none" stroke={a} strokeWidth="3">
          <circle cx="80" cy="160" r="22" />
          <rect x="72" y="152" width="16" height="16" />
        </g>
      );
    case "deepavali":
      return (
        <g>
          <path d="M56 168q24 18 48 0z" fill={a} />
          <path d="M80 160q-8-12 0-26q8 14 0 26z" fill={k} />
        </g>
      );
    case "christmas":
      return <path d="M80 134l6 17h18l-14 11 5 17-15-10-15 10 5-17-14-11h18z" fill={a} />;
    case "birthday":
      return (
        <g>
          <rect x="74" y="146" width="12" height="40" rx="2" fill={k} />
          <path d="M80 144q-7-9 0-18q7 9 0 18z" fill={a} />
        </g>
      );
    default:
      return (
        <g fill={a}>
          <path d="M50 156l30-14 30 14-30 14z" />
          <path d="M64 164v12q16 8 32 0v-12l-16 7z" />
        </g>
      );
  }
}

export interface EnvelopeProps {
  design: Design;
  label: string;
  state: "sealed" | "closed" | "open";
  amount?: string;
  symbol?: string;
  className?: string;
}

export function Envelope({ design: d, label, state, amount, symbol, className }: EnvelopeProps) {
  const open = state === "open";
  const flapBack = <path className="flap-back" d="M0 2h160L80-62z" fill={shade(d.colors.paper, 0.72)} />;
  const flapFront = <path className="flap-front" d="M0 0h160L80 78z" fill={shade(d.colors.paper, 0.78)} />;
  return (
    <svg className={`envelope ${state}${className ? ` ${className}` : ""}`} viewBox="0 -70 160 310" role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
      {open && flapBack}
      {open && (
        <g className="card">
          <rect x="18" y="-40" width="124" height="96" rx="6" fill={d.colors.ink} />
          <text x="80" y="-16" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="17" fontWeight="600" fill={d.colors.paper}>
            {amount}
          </text>
          <text x="80" y="-2" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="11" fill={d.colors.paper}>
            {symbol}
          </text>
        </g>
      )}
      <rect x="0" y="0" width="160" height="240" rx="10" fill={d.colors.paper} />
      <rect x="10" y="100" width="140" height="130" rx="6" fill="none" stroke={d.colors.ink} strokeOpacity=".35" />
      <Motif d={d} />
      {!open && flapFront}
      {state === "sealed" && (
        <g className="seal">
          <circle cx="80" cy="76" r="17" fill="#ff2f00" />
          <circle cx="80" cy="76" r="11" fill="none" stroke={shade("#ff2f00", 0.6)} strokeWidth="2" />
          <text x="80" y="81" textAnchor="middle" fontFamily="Figtree, sans-serif" fontSize="14" fontWeight="900" fill="#fff">
            S
          </text>
        </g>
      )}
      <text x="80" y="222" textAnchor="middle" fontFamily="Figtree, sans-serif" fontSize="12" fontWeight="700" fill={d.colors.ink}>
        {label}
      </text>
    </svg>
  );
}

export function Brand() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="5" y="3" width="22" height="27" rx="3" fill="#ff2f00" />
      <path d="M5 6l11 9 11-9" fill="none" stroke="#0b1010" strokeWidth="2.4" />
      <circle cx="16" cy="15" r="3.2" fill="#fafafa" />
    </svg>
  );
}
