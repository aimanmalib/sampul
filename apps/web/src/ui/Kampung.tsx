// The Sampul world: a pixel kampung at dusk, drawn at low resolution on a canvas and scaled up without smoothing.
// "ambient" (home): packets keep falling and windows light where they land.
// "packet" (/p/:id): one window per share of a real packet, lit for each opening read from the chain; a newly counted
// opening arrives as a falling packet. Only canvas drawing, no CSS filters. Reduced motion draws one still frame.
import { useEffect, useRef } from "react";
import type { Design } from "../api.js";

const SKY = ["#0b1010", "#101818", "#16201f", "#2d140e", "#4a1c0e"];
const LIT = "#ffd9a0";
const DARK = "#1f2a28";
const G = 4; // screen pixels per world pixel

interface House {
  x: number;
  w: number;
  rows: number;
  cols: number;
  base: number; // first window index
  colour: string;
}

interface Drop {
  win: number;
  x: number;
  y: number;
  to: number;
  d: Design;
}

export interface KampungProps {
  designs: Design[];
  label: string;
  mode: "ambient" | "packet";
  slots?: number;
  lit?: number;
  design?: Design;
  className?: string;
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function layout(W: number, mode: KampungProps["mode"], slots: number, designs: Design[]): House[] {
  const hw = 18;
  const gap = 6;
  const fit = Math.max(1, Math.floor((W - 8) / (hw + gap)));
  if (mode === "ambient") {
    const out: House[] = [];
    let x = 4;
    for (let i = 0; x < W - hw; i++) {
      const w = hw + ((x * 7) % 9);
      out.push({ x, w, rows: 1, cols: 2, base: i * 2, colour: designs[i % designs.length]?.colors.paper ?? LIT });
      x += w + gap + (x % 5);
    }
    return out;
  }
  const n = Math.min(fit, Math.ceil(slots / 2));
  const rows = Math.ceil(slots / (n * 2));
  const left = Math.floor((W - (n * hw + (n - 1) * gap)) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: left + i * (hw + gap), w: hw, rows, cols: 2, base: i * 2 * rows, colour: "" }));
}

export function Kampung({ designs, label, mode, slots = 0, lit = 0, design, className }: KampungProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const litRef = useRef(lit);
  const dropsRef = useRef<Drop[]>([]);
  const shownRef = useRef(0);
  // With reduced motion the frame is drawn once, so a new opening count redraws it.
  const stillLit = reduced() ? lit : -1;

  useEffect(() => {
    litRef.current = lit;
  }, [lit]);

  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext("2d");
    if (!c || !x || designs.length === 0) return;
    let W = 0;
    let H = 0;
    let houses: House[] = [];
    let stars: [number, number, number][] = [];
    let ambientLit = new Map<number, number>();
    const still = reduced();

    const size = () => {
      W = Math.max(40, Math.ceil(c.clientWidth / G));
      H = Math.max(30, Math.ceil(c.clientHeight / G));
      c.width = W;
      c.height = H;
      x.imageSmoothingEnabled = false;
      houses = layout(W, mode, slots, designs);
      stars = Array.from({ length: Math.floor(W / 3) }, (_, i) => [(i * 37) % W, (i * 53) % Math.floor(H * 0.5), i % 6]);
    };
    size();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(size) : null;
    ro?.observe(c);

    const ground = () => H - 6;
    const winPos = (h: House, k: number) => {
      const col = k % h.cols;
      const row = Math.floor(k / h.cols);
      const top = ground() - (6 + h.rows * 6) - 2;
      return { wx: h.x + 3 + col * (h.w - 9), wy: top + 3 + (h.rows - 1 - row) * 6 };
    };
    const winOf = (i: number) => {
      const h = houses.find((hh) => i >= hh.base && i < hh.base + hh.rows * hh.cols);
      return h ? { h, ...winPos(h, i - h.base) } : null;
    };
    const dropTo = (i: number, d: Design, y = -4) => {
      const w = winOf(i);
      if (w) dropsRef.current.push({ win: i, x: w.wx, y, to: w.wy, d });
    };
    const pick = () => designs[Math.floor(Math.random() * designs.length)] as Design;

    if (mode === "ambient") {
      ambientLit = new Map(houses.flatMap((h, i) => (i % 2 ? [] : [[h.base + (i % 4 ? 1 : 0), 1] as [number, number]])));
      if (!still) for (let j = 0; j < 6; j++) dropTo(Math.floor(Math.random() * houses.length * 2), pick(), Math.random() * H * 0.5);
    } else {
      // A finished reveal on first paint: lit windows fill one after another, quickly; later openings fall slowly.
      shownRef.current = still ? litRef.current : 0;
    }

    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      const band = Math.ceil(H / SKY.length);
      SKY.forEach((col, i) => {
        x.fillStyle = col;
        x.fillRect(0, i * band, W, band);
      });
      for (const [sx, sy, p] of stars) {
        x.fillStyle = Math.sin(t / 500 + p) > 0.3 ? "#fafafa" : "#3a3f3e";
        x.fillRect(sx, sy, 1, 1);
      }
      for (let my = -4; my <= 4; my++)
        for (let mx = -4; mx <= 4; mx++)
          if (mx * mx + my * my <= 16 && (mx - 2) * (mx - 2) + (my + 1) * (my + 1) > 13) {
            x.fillStyle = LIT;
            x.fillRect(W - 16 + mx, 10 + my, 1, 1);
          }
      const gy = ground();
      x.fillStyle = "#081010";
      x.fillRect(0, gy, W, H - gy);

      const shown = mode === "packet" ? shownRef.current : 0;
      for (const h of houses) {
        const hh = 6 + h.rows * 6;
        const top = gy - hh - 2;
        x.fillStyle = "#0e1716";
        x.fillRect(h.x, top, h.w, hh);
        x.fillStyle = "#1a2422";
        for (let k = 0; k < 3; k++) x.fillRect(h.x + 2 + k * Math.floor((h.w - 4) / 2), gy - 2, 1, 2);
        for (let r = 0; r < h.w / 2 + 2; r++) {
          x.fillStyle = "#26100a";
          x.fillRect(h.x - 2 + r, Math.floor(top - r * 0.7), h.w + 4 - r * 2, 1);
        }
        for (let k = 0; k < h.rows * h.cols; k++) {
          const i = h.base + k;
          if (mode === "packet" && i >= slots) continue;
          const { wx, wy } = winPos(h, k);
          let on: boolean;
          let inner = h.colour;
          if (mode === "packet") {
            on = i < shown;
            inner = design?.colors.paper ?? LIT;
          } else {
            const v = ambientLit.get(i) ?? 0;
            on = v > 0;
            if (on && !still) ambientLit.set(i, v - 0.002);
          }
          x.fillStyle = on ? LIT : DARK;
          x.fillRect(wx, wy, 4, 4);
          if (on) {
            x.fillStyle = inner;
            x.fillRect(wx + 1, wy + 1, 2, 2);
          }
        }
      }
      const speed = mode === "packet" ? 0.9 : 0.35;
      dropsRef.current = dropsRef.current.filter((p) => {
        p.y += speed;
        x.fillStyle = p.d.colors.paper;
        x.fillRect(p.x, Math.floor(p.y), 3, 4);
        x.fillStyle = p.d.colors.accent;
        x.fillRect(p.x, Math.floor(p.y), 3, 1);
        if (p.y < p.to) return true;
        if (mode === "packet") shownRef.current = Math.max(shownRef.current, p.win + 1);
        else ambientLit.set(p.win, 1);
        return false;
      });
      if (mode === "packet") {
        const target = Math.min(litRef.current, slots);
        const next = shownRef.current + dropsRef.current.length;
        if (next < target && t - last > (shownRef.current === 0 && next === 0 ? 0 : 160)) {
          dropTo(next, design ?? pick());
          last = t;
        }
      } else if (t - last > 420) {
        dropTo(Math.floor(Math.random() * houses.length * 2), pick());
        last = t;
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [designs, mode, slots, design, stillLit]);

  return <canvas ref={ref} className={`kampung${className ? ` ${className}` : ""}`} role="img" aria-label={label} />;
}
