// Draws the link-preview card (apps/web/public/og.png, 1200x630) and the home-screen icon (apple-touch-icon.png, 180x180)
// in the kampung world's own pixels: no browser and no image tools, just a tiny PNG encoder over node:zlib, so the files
// are the same on every machine. Colours come from config/designs.json and the shared tokens in docs/DESIGN.md.
// Run: node scripts/og-card.mjs [outDir]   (default apps/web/public; tests/og-card.test.ts checks the committed files)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const designs = JSON.parse(readFileSync(join(root, "config/designs.json"), "utf8")).designs;

const SKY = ["#0b1010", "#101818", "#16201f", "#2d140e", "#4a1c0e"];
const LIT = "#ffd9a0";
const NIGHT = "#0b1010";
const SEAL = "#ff2f00";
const TEXT = "#fafafa";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A low-resolution canvas in world pixels, written out scaled by an integer factor without smoothing. */
function canvas(w, h) {
  const px = new Uint8Array(w * h * 3);
  const rect = (x, y, rw, rh, hex) => {
    const [r, g, b] = rgb(hex);
    for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++)
      for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) px.set([r, g, b], (j * w + i) * 3);
  };
  return { w, h, px, rect };
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** PNG (8-bit RGB) of a world canvas scaled by `s`. */
export function encodePng(c, s) {
  const W = c.w * s;
  const H = c.h * s;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    const row = y * (W * 3 + 1);
    for (let x = 0; x < W; x++) {
      const src = (Math.floor(y / s) * c.w + Math.floor(x / s)) * 3;
      raw[row + 1 + x * 3] = c.px[src];
      raw[row + 2 + x * 3] = c.px[src + 1];
      raw[row + 3 + x * 3] = c.px[src + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// "Sampul" in a 5-wide pixel face (9 rows: 7 for letters, 2 for the descender of p).
const GLYPHS = {
  S: [".###.", "#...#", "#....", ".###.", "....#", "#...#", ".###.", ".....", "....."],
  a: [".....", ".....", ".###.", "....#", ".####", "#...#", ".####", ".....", "....."],
  m: [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#", ".....", "....."],
  p: [".....", ".....", "####.", "#...#", "#...#", "#...#", "####.", "#....", "#...."],
  u: [".....", ".....", "#...#", "#...#", "#...#", "#..##", ".##.#", ".....", "....."],
  l: [".##..", "..#..", "..#..", "..#..", "..#..", "..#..", ".###.", ".....", "....."],
};
function word(c, text, x, y, size, hex) {
  [...text].forEach((ch, n) =>
    GLYPHS[ch].forEach((row, j) => [...row].forEach((v, i) => v === "#" && c.rect(x + (n * 6 + i) * size, y + j * size, size, size, hex))),
  );
}

/** The sealed packet, in world pixels: paper, folded flap, inner panel line, red seal. */
function packet(c, x, y, w, d) {
  const h = Math.round(w * 1.5);
  const paper = d.colors.paper;
  const [r, g, b] = rgb(paper);
  const flap = `#${[r, g, b].map((v) => Math.round(v * 0.78).toString(16).padStart(2, "0")).join("")}`;
  c.rect(x, y, w, h, paper);
  for (let j = 0; j < Math.floor(w / 2); j++) c.rect(x + j, y + j, w - 2 * j, 1, flap);
  c.rect(x + 3, y + Math.round(h * 0.45), w - 6, 1, d.colors.accent);
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(w / 2) - 1;
  const rr = Math.max(3, Math.round(w / 9));
  for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) if (i * i + j * j <= rr * rr) c.rect(cx + i, cy + j, 1, 1, SEAL);
  c.rect(cx - 1, cy - 1, 2, 2, TEXT);
}

function kampung(c, ground) {
  const band = Math.ceil(ground / SKY.length);
  SKY.forEach((col, i) => c.rect(0, i * band, c.w, band, col));
  for (let i = 0; i < Math.floor(c.w / 3); i++) c.rect((i * 37) % c.w, (i * 53) % Math.floor(ground * 0.55), 1, 1, i % 3 ? "#3a3f3e" : TEXT);
  for (let my = -5; my <= 5; my++)
    for (let mx = -5; mx <= 5; mx++)
      if (mx * mx + my * my <= 25 && (mx - 2) * (mx - 2) + (my + 1) * (my + 1) > 20) c.rect(c.w - 22 + mx, 12 + my, 1, 1, LIT);
  c.rect(0, ground, c.w, c.h - ground, "#081010");
  let n = 0;
  for (let x = 4; x < c.w - 18; n++) {
    const w = 18 + ((x * 7) % 9);
    const top = ground - 14;
    c.rect(x, top, w, 12, "#0e1716");
    for (let k = 0; k < 3; k++) c.rect(x + 2 + k * Math.floor((w - 4) / 2), ground - 2, 1, 2, "#1a2422");
    for (let r = 0; r < w / 2 + 2; r++) c.rect(x - 2 + r, Math.floor(top - r * 0.7), w + 4 - r * 2, 1, "#26100a");
    for (let k = 0; k < 2; k++) {
      const wx = x + 3 + k * (w - 10);
      const on = (n + k) % 3 !== 1;
      c.rect(wx, top + 4, 4, 4, on ? LIT : "#1f2a28");
      if (on) c.rect(wx + 1, top + 5, 2, 2, designs[(n + k) % designs.length].colors.paper);
    }
    x += w + 6 + (x % 5);
  }
}

export function ogCard() {
  const c = canvas(200, 105); // x6 = 1200x630
  kampung(c, 92);
  // Falling packets in the six festive colours.
  designs.forEach((d, i) => {
    const px = 60 + i * 19;
    const py = 58 + ((i * 11) % 22);
    c.rect(px, py, 3, 4, d.colors.paper);
    c.rect(px, py, 3, 1, d.colors.accent);
  });
  packet(c, 14, 14, 30, designs[0]);
  word(c, "Sampul", 54, 12, 3, TEXT);
  return encodePng(c, 6);
}

export function touchIcon() {
  const c = canvas(36, 36); // x5 = 180x180
  c.rect(0, 0, 36, 36, NIGHT);
  c.rect(8, 5, 20, 26, SEAL);
  for (let j = 0; j < 10; j++) {
    c.rect(8 + j, 8 + j, 2, 2, NIGHT);
    c.rect(26 - j, 8 + j, 2, 2, NIGHT);
  }
  c.rect(16, 16, 4, 4, TEXT);
  return encodePng(c, 5);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.argv[2] ?? join(root, "apps/web/public");
  writeFileSync(join(out, "og.png"), ogCard());
  writeFileSync(join(out, "apple-touch-icon.png"), touchIcon());
  console.log(`wrote ${join(out, "og.png")} and apple-touch-icon.png`);
}
