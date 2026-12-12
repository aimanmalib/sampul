#!/usr/bin/env node
// Copies the URLs of Sampul's published posts from the hand-lane records into the repo, so no post link is ever typed by hand.
//  Sources (host only, never committed):
//   - the Sampul hand-lane task list (dalaman/tangan/tugasan.json): finished `pos` items and their URL;
//   - the shared hand-lane folder (--j4, holds bip-urls.json and youtube.json): Sampul posts and videos made by the other lane.
//  Output: docs/hantar/posts.json (the committed record), then the blocks rendered from it in README.md, README.ms.md and
//  docs/hantar/BORANG.md. tests/posts.test.ts checks, offline, that every post link in those files comes from posts.json.
//  The README header's demo link is rendered too: YouTube once the video record exists, until then the submission post on X.
// Usage: node scripts/salin-url.mjs [--semak] [--tangan <tugasan.json>] [--j4 <dir>]
//   --semak = write nothing; exit 1 when a file would change (the repo is behind the hand-lane records).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const POSTS_FILE = "docs/hantar/posts.json";
export const POST_URL = /https:\/\/(?:x|twitter)\.com\/[A-Za-z0-9_]+\/status\/\d+|https:\/\/(?:youtu\.be\/|(?:www\.)?youtube\.com\/watch\?v=)[\w-]+|https:\/\/(?:www\.)?loom\.com\/share\/[\w-]+/g;
export const START = "<!-- posts:start (written by scripts/salin-url.mjs from the hand-lane records; do not edit) -->";
export const END = "<!-- posts:end -->";
// The README header's demo link (first 25 lines) is a second block, inline in the header paragraph.
export const VIDEO_START = "<!-- video:start (scripts/salin-url.mjs) -->";
export const VIDEO_END = "<!-- video:end -->";
const TOP = 3;

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);

function videoSeconds(media) {
  if (!media || !/\.mp4$/i.test(media) || !existsSync(media)) return null;
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", media], { encoding: "utf8" });
    const s = Math.round(Number(out.trim()));
    return Number.isFinite(s) && s > 0 ? s : null;
  } catch {
    return null;
  }
}

/** Posts from the raw hand-lane records: { tasks: tugasan.json, bip: bip-urls.json, youtube: youtube.json }. */
export function collect({ tasks, bip, youtube }, seconds = videoSeconds) {
  const posts = new Map();
  const add = (p) => {
    if (!p.url || !p.at || posts.has(p.url)) return;
    posts.set(p.url, p);
  };
  const items = Array.isArray(tasks) ? tasks : (tasks?.butir ?? tasks?.tugasan ?? []);
  for (const t of items) {
    if (t.jenis !== "pos" || t.status !== "selesai" || !t.url) continue;
    const submission = t.id === "pos-hantar";
    const video = seconds(t.media);
    add({ kind: submission ? "submission" : "progress", url: t.url, at: t.selesai, record: t.id, ...(video ? { videoSeconds: video } : {}) });
  }
  for (const p of bip?.sampul ?? []) add({ kind: "progress", url: p.url, at: p.sentAt, record: p.butir });
  for (const v of youtube?.sampul ?? [])
    add({ kind: "video", url: v.url, at: v.sentAt, record: "youtube", ...(v.tempoh_s ? { videoSeconds: Math.round(v.tempoh_s) } : {}) });
  return [...posts.values()].sort((a, b) => a.at.localeCompare(b.at) || a.url.localeCompare(b.url));
}

const DAY = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const HARI = (iso) => {
  const d = new Date(iso);
  const bulan = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"][d.getUTCMonth()];
  return `${d.getUTCDate()} ${bulan} ${d.getUTCFullYear()}`;
};

const LABEL = {
  en: {
    progress: () => "Progress post on X",
    submission: (p) => (p.videoSeconds ? `▶︎ Submission post on X with the ${p.videoSeconds}-second demo video` : "Submission post on X"),
    video: (p) => (p.videoSeconds ? `▶︎ Demo video (${p.videoSeconds} s)` : "▶︎ Demo video"),
    none: "No post yet.",
    day: DAY,
  },
  ms: {
    progress: () => "Pos kemajuan di X",
    submission: (p) => (p.videoSeconds ? `▶︎ Pos hantar di X dengan video demo ${p.videoSeconds} saat` : "Pos hantar di X"),
    video: (p) => (p.videoSeconds ? `▶︎ Video demo (${p.videoSeconds} s)` : "▶︎ Video demo"),
    none: "Belum ada pos.",
    day: HARI,
  },
};

/** The README list (dates in UTC) between the START and END markers. */
export function readmeBlock(posts, lang) {
  const l = LABEL[lang];
  const lines = posts.length ? posts.map((p) => `- **${l.day(p.at)}**: [${l[p.kind](p)}](${p.url})`) : [l.none];
  return [START, ...lines, END].join("\n");
}

/** The demo video for the README header: the newest YouTube/Loom video record, else the submission post carrying the video. */
export function headerVideo(posts) {
  const videos = posts.filter((p) => p.kind === "video" && p.videoSeconds);
  if (videos.length) return { ...videos[videos.length - 1], onX: false };
  const post = posts.find((p) => p.kind === "submission" && p.videoSeconds);
  return post ? { ...post, onX: true } : null;
}

const HEADER = {
  en: (v) => `▶︎ Demo video (${v.videoSeconds} s${v.onX ? ", on X" : ""})`,
  ms: (v) => `▶︎ Video demo (${v.videoSeconds} s${v.onX ? ", di X" : ""})`,
};

/** The header block: the demo link and its separator, or nothing before any video exists. */
export function videoBlock(posts, lang) {
  const v = headerVideo(posts);
  return VIDEO_START + (v ? `<a href="${v.url}">${HEADER[lang](v)}</a> · ` : "") + VIDEO_END;
}

/** Form field "Share your top 3 Build in Public progress Tweets": the newest progress posts first; while fewer than three
 *  exist, the submission post fills the last place. `posts` is oldest first, as collect() returns it. */
export function topPosts(posts) {
  const progress = posts.filter((p) => p.kind === "progress").reverse().slice(0, TOP);
  const submission = posts.filter((p) => p.kind === "submission").slice(0, TOP - progress.length);
  return [...progress, ...submission].map((p) => p.url);
}

function replaceBlock(text, heading, body, fenced) {
  const esc = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = fenced ? new RegExp(`(^## ${esc}\\n\\n\`\`\`\\n)[\\s\\S]*?(\\n\`\`\`)`, "m") : new RegExp(`(^## ${esc}\\n\\n)[^\\n]+`, "m");
  if (!re.test(text)) throw new Error(`no "${heading}" field`);
  return text.replace(re, fenced ? `$1${body}$2` : `$1${body}`);
}

/** Files rendered from posts: { path: newText }, given { path: currentText }. */
export function render(posts, files) {
  const out = {};
  for (const [path, lang] of [["README.md", "en"], ["README.ms.md", "ms"]]) {
    const text = files[path];
    const a = text.indexOf(START);
    const b = text.indexOf(END);
    if (a < 0 || b < a) throw new Error(`${path}: no posts block`);
    let next = text.slice(0, a) + readmeBlock(posts, lang) + text.slice(b + END.length);
    const va = next.indexOf(VIDEO_START);
    const vb = next.indexOf(VIDEO_END);
    if (va < 0 || vb < va) throw new Error(`${path}: no video block`);
    next = next.slice(0, va) + videoBlock(posts, lang) + next.slice(vb + VIDEO_END.length);
    out[path] = next;
  }
  const submission = posts.find((p) => p.kind === "submission")?.url ?? "{submission_post_url}";
  const top = topPosts(posts);
  let form = replaceBlock(files["docs/hantar/BORANG.md"], "X submission post", submission, false);
  form = replaceBlock(form, "Top 3 Build in Public progress posts", top.length ? top.join("\n") : "{bip_post_1}", true);
  out["docs/hantar/BORANG.md"] = form;
  return out;
}

/** Post links in a text that are not in the record. */
export function unrecorded(text, posts) {
  const known = new Set(posts.map((p) => p.url));
  return [...new Set(text.match(POST_URL) ?? [])].filter((u) => !known.has(u));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, dflt) => {
    const i = process.argv.indexOf(name);
    return i > 0 ? process.argv[i + 1] : dflt;
  };
  const root = fileURLToPath(new URL("../", import.meta.url));
  const j4 = arg("--j4", join(homedir(), ".local/share/pegang/j4"));
  const tasksFile = arg("--tangan", join(root, "dalaman/tangan/tugasan.json"));
  if (!existsSync(tasksFile)) {
    console.error(`hand-lane task list not found: ${tasksFile}`);
    process.exit(2);
  }
  const posts = collect({ tasks: readJson(tasksFile), bip: readJson(join(j4, "bip-urls.json")), youtube: readJson(join(j4, "youtube.json")) });
  const record = JSON.stringify({ $comment: "Written by scripts/salin-url.mjs from the hand-lane records; times are UTC. Do not edit.", posts }, null, 1) + "\n";
  const paths = ["README.md", "README.ms.md", "docs/hantar/BORANG.md"];
  const current = Object.fromEntries(paths.map((p) => [p, readFileSync(join(root, p), "utf8")]));
  const next = { ...render(posts, current), [POSTS_FILE]: record };
  const recordPath = join(root, POSTS_FILE);
  current[POSTS_FILE] = existsSync(recordPath) ? readFileSync(recordPath, "utf8") : "";
  const changed = Object.keys(next).filter((p) => next[p] !== current[p]);
  console.log(`posts: ${posts.length} (${posts.map((p) => p.kind).join(", ") || "none"}); ${changed.length ? `behind: ${changed.join(", ")}` : "repo up to date"}`);
  if (process.argv.includes("--semak")) process.exit(changed.length ? 1 : 0);
  for (const p of changed) writeFileSync(join(root, p), next[p]);
}
