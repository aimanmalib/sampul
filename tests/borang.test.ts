// The submission form text (docs/hantar/BORANG.md) never links the private GitHub repo, and the checker that guards it
// catches a planted link. Offline: visibility is passed in, not read from GitHub.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { fieldBlock, repoLinkProblems, verbatimProblems } from "../scripts/semak-borang.mjs";

const form = readFileSync(new URL("../docs/hantar/BORANG.md", import.meta.url), "utf8");

describe("submission form text", () => {
  it("has no link to the repo while it is private", () => {
    expect(repoLinkProblems(form, "PRIVATE")).toEqual([]);
    expect(form).not.toMatch(/github\.com\/aimanmalib\//i);
  });
  it("the checker flags a planted repo link unless the repo is public", () => {
    const planted = `${form}\nhttps://github.com/aimanmalib/sampul/blob/main/config/sepolia.json\n`;
    expect(repoLinkProblems(planted, "PRIVATE")).toHaveLength(1);
    expect(repoLinkProblems(planted, "UNKNOWN")).toHaveLength(1);
    expect(repoLinkProblems(planted, "PUBLIC")).toEqual([]);
  });
  it("fills the technical docs and partner fields with public pages", () => {
    expect(fieldBlock(form, "Github Repo")).toMatch(/^https:\/\/repo\.sourcify\.dev\/84532\/0x[0-9a-fA-F]{40}$/);
    expect(fieldBlock(form, "Contract Address")).toMatch(/https:\/\/sampul\.sasateguh\.com\/api\/config/);
    expect(fieldBlock(form, "Final Partner")).toMatch(/^(Bankr|Feel\.cash)$/);
  });
  it("links the Bankr catalog pull request in the form and the README, the same one", () => {
    const pr = /https:\/\/github\.com\/BankrBot\/skills\/pull\/\d+/;
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const inForm = form.match(pr)?.[0];
    expect(inForm).toBeDefined();
    expect(form).not.toContain("{bankr_pr_url}");
    expect(readme.match(pr)?.[0]).toBe(inForm);
    const readmeMs = readFileSync(new URL("../README.ms.md", import.meta.url), "utf8");
    expect(readmeMs.match(pr)?.[0]).toBe(inForm);
  });
  it("gives the same gate run and test counts in the English and Malay READMEs", () => {
    const tests = (file: string, heading: string) => {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      const section = text.split(`\n## ${heading}\n`)[1]?.split("\n## ")[0] ?? "";
      const run = section.match(/`([a-z0-9]{8,})`/)?.[1];
      const counts = section.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| ---"))
        .slice(1).map((l) => l.split("|").at(-2)?.trim().match(/^\d+/)?.[0]);
      return { run, counts };
    };
    const en = tests("README.md", "Tests");
    expect(en.run).toBeDefined();
    expect(en.counts.length).toBeGreaterThan(0);
    expect(en.counts.every(Boolean)).toBe(true);
    expect(tests("README.ms.md", "Ujian")).toEqual(en);
  });
  it("compares pasted fields with the reviewed text word for word", () => {
    const reviewed = ["### Sampul — x", "", "**One liner** — n", "```", fieldBlock(form, "One liner"), "```", "",
      "**Project Details** — n", "```", fieldBlock(form, "Project Details"), "```", "",
      "**Support needed** — n", "```", fieldBlock(form, "Support needed"), "```", "", "### Other", ""].join("\n");
    expect(verbatimProblems(form, reviewed)).toEqual([]);
    expect(verbatimProblems(form, reviewed.replace("keepsake.", "souvenir."))).toEqual(['"One liner" differs from the reviewed text']);
  });
});
