import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ES module script without type declarations
import { END, POSTS_FILE, START, VIDEO_END, VIDEO_START, collect, headerVideo, render, topPosts, unrecorded } from "../scripts/salin-url.mjs";

// Post links are copied from the hand-lane records by scripts/salin-url.mjs into docs/hantar/posts.json; no post link in the
// READMEs, the form text or the build log may come from anywhere else, and the rendered blocks must match the record.
type Post = { kind: "progress" | "submission" | "video"; url: string; at: string; record: string; videoSeconds?: number };
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const posts: Post[] = JSON.parse(read(POSTS_FILE)).posts;
const rendered = ["README.md", "README.ms.md", "docs/hantar/BORANG.md"];
const files: Record<string, string> = Object.fromEntries([...rendered, "docs/BUILD-LOG.md"].map((f) => [f, read(f)]));
const file = (f: string): string => files[f] ?? "";

describe("published post links", () => {
  it("the record holds well-formed posts from the owner's account, oldest first, at most one submission post", () => {
    expect(posts.length).toBeGreaterThan(0);
    for (const p of posts) {
      expect(["progress", "submission", "video"]).toContain(p.kind);
      if (p.kind !== "video") expect(p.url).toMatch(/^https:\/\/x\.com\/aimanmalib_\/status\/\d+$/);
      expect(Number.isNaN(Date.parse(p.at))).toBe(false);
    }
    expect([...posts].sort((a, b) => a.at.localeCompare(b.at))).toEqual(posts);
    expect(posts.filter((p) => p.kind === "submission").length).toBeLessThanOrEqual(1);
  });

  it("every post link in the READMEs, the form text and the build log is in the record", () => {
    for (const [file, text] of Object.entries(files)) expect(unrecorded(text, posts), file).toEqual([]);
  });

  it("a link typed by hand is caught", () => {
    const typed = file("README.md") + "\nSee https://x.com/aimanmalib_/status/1999999999999999999 too.\n";
    expect(unrecorded(typed, posts)).toEqual(["https://x.com/aimanmalib_/status/1999999999999999999"]);
    expect(unrecorded("https://youtu.be/abcDEF12345", posts)).toEqual(["https://youtu.be/abcDEF12345"]);
  });

  it("the README lists and the form fields are exactly what the record renders", () => {
    const out = render(posts, files);
    for (const f of rendered) expect(files[f], f).toBe(out[f]);
    const edited = file("README.ms.md").replace(START, `${START}\n- **1 Jan 2026**: [x](https://x.com/aimanmalib_/status/1)`);
    expect(render(posts, { ...files, "README.ms.md": edited })["README.ms.md"]).toBe(files["README.ms.md"]);
    expect(file("README.md").indexOf(END)).toBeGreaterThan(file("README.md").indexOf(START));
  });

  it("the README header's demo link, in the first 25 lines, is the record's video: YouTube when recorded, else the X post", () => {
    const want = headerVideo(posts);
    expect(want).not.toBeNull();
    for (const f of ["README.md", "README.ms.md"]) {
      const head = file(f).split("\n").slice(0, 25).join("\n");
      const block = head.slice(head.indexOf(VIDEO_START), head.indexOf(VIDEO_END));
      expect(head.indexOf(VIDEO_START), f).toBeGreaterThan(-1);
      const link = block.match(/<a href="([^"]+)">▶︎ [^<]*\b(\d+) s/);
      expect(link?.[1], f).toBe(want.url);
      expect(Number(link?.[2]), f).toBe(want.videoSeconds);
    }
  });

  it("a YouTube record replaces the X fallback in the header, and a header link not from the record is caught", () => {
    // X posts only, so the case holds whether or not the real record already has a video.
    const xPosts = posts.filter((p) => p.kind !== "video");
    const yt: Post = { kind: "video", url: "https://youtu.be/abcDEF12345", at: "2026-12-11T13:00:00Z", record: "youtube", videoSeconds: 76 };
    const out = render([...xPosts, yt], files);
    for (const f of ["README.md", "README.ms.md"]) {
      expect(out[f]).toContain('<a href="https://youtu.be/abcDEF12345">▶︎ ');
      expect(out[f]).toMatch(/▶︎ [^<]*\(76 s\)/);
      expect(out[f]).not.toContain(", on X)");
    }
    expect(headerVideo(xPosts.filter((p) => p.kind !== "submission"))).toBeNull();
    const sabotaged = file("README.md").replace(/(<!-- video:start[^>]*><a href=")[^"]+/, "$1https://youtu.be/notRecorded1");
    expect(render(posts, { ...files, "README.md": sabotaged })["README.md"]).toBe(files["README.md"]);
    expect(unrecorded(sabotaged, posts)).toEqual(["https://youtu.be/notRecorded1"]);
  });

  it("collects finished posts only, without duplicates, and picks two progress posts and the submission for the form", () => {
    const tasks = {
      butir: [
        { id: "faucet", jenis: "faucet", status: "selesai", url: "https://example.org/tx" },
        { id: "pos-a", jenis: "pos", status: "dilangkau", url: null },
        { id: "pos-hantar", jenis: "pos", status: "selesai", url: "https://x.com/u/status/9", selesai: "2026-12-10T17:00:00Z", media: "m.mp4" },
        { id: "pos-b", jenis: "pos", status: "selesai", url: "https://x.com/u/status/3", selesai: "2026-12-11T10:00:00Z" },
      ],
    };
    const bip = {
      sampul: [
        { url: "https://x.com/u/status/1", sentAt: "2026-12-10T02:00:00Z", butir: "lane-1" },
        { url: "https://x.com/u/status/2", sentAt: "2026-12-11T00:00:00Z", butir: "lane-2" },
        { url: "https://x.com/u/status/3", sentAt: "2026-12-11T10:00:00Z", butir: "lane-dup" },
      ],
      sharefeed: [{ url: "https://x.com/u/status/7", sentAt: "2026-12-10T05:00:00Z", butir: "other" }],
    };
    const got: Post[] = collect({ tasks, bip, youtube: { sampul: [] } }, (m: string | undefined) => (m ? 75 : null));
    expect(got.map((p) => p.url.split("/").pop())).toEqual(["1", "9", "2", "3"]);
    expect(got.find((p) => p.kind === "submission")?.videoSeconds).toBe(75);
    // Three progress posts: the newest three, newest first; the submission post is left out.
    expect(topPosts(got).map((u: string) => u.split("/").pop())).toEqual(["3", "2", "1"]);
    // Fewer than three: the progress posts there are, newest first, then the submission post.
    const two = got.filter((p) => p.url !== "https://x.com/u/status/3");
    expect(topPosts(two).map((u: string) => u.split("/").pop())).toEqual(["2", "1", "9"]);
    expect(topPosts([])).toEqual([]);
  });
});
