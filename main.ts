// Boost make.fun's newest posts on X — draft generator.
//
// Reads the bounty pool (pool.json) and the entrant's play codes
// (codes.json), composes one distinct X post draft per pool post, validates
// every draft against the bounty rules, and writes the drafts plus a
// posting guide to $MAKEFUN_OUTPUT_DIR (default /output).
//
// Deterministic: fixed inputs, no clock, no randomness, no network.
// Run: node main.ts

import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const BOUNTY_URL = "https://make.fun/bounty/boost-x-daily-20261205-0800";

type PoolPost = { id: string; url: string; date: string; topic: string };
type Draft = { n: number; pool_post: string; pool_url: string; code: string; text: string };

// One hook per pool post. Each hook is written in the drafter's own words
// and is unique across drafts once links, make.fun, @tags, play codes,
// emoji and punctuation are set aside (the bounty reads "own words").
const HOOKS: string[] = [
  "Three weeks from first Cursor download to a shipped local SEO platform for agencies. The 'I can't code' excuse officially expired.",
  "Never coded, rebuilt his own anxiety app with Claude Code, then shipped it. Sometimes the best mental-health tool is the one you build for yourself.",
  "Idea to App Store in one week: a peptide-dose tracker built with Claude. Your side project just ran out of excuses.",
  "Vibe-coded a recipe app that plans your whole week, and it actually works. Dinner is now a deploy.",
];

function ownWords(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/makefun-[a-z]+-[a-z]+-[a-z]+/gi, " ")
    .replace(/make\.fun/gi, " ")
    .replace(/@\w+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

function main(): void {
  const pool: PoolPost[] = JSON.parse(readFileSync(join(ROOT, "pool.json"), "utf8"));
  const codes: string[] = JSON.parse(readFileSync(join(ROOT, "codes.json"), "utf8"));

  if (pool.length !== 4) throw new Error(`expected 4 pool posts, got ${pool.length}`);
  if (codes.length !== 4) throw new Error(`expected 4 play codes, got ${codes.length}`);
  if (HOOKS.length !== 4) throw new Error(`expected 4 hooks, got ${HOOKS.length}`);

  const seenTargets = new Set<string>();
  const seenUrls = new Set<string>();
  const seenCodes = new Set<string>();
  const seenWords = new Set<string>();
  const drafts: Draft[] = pool.map((post, i) => {
    if (seenTargets.has(post.id)) throw new Error(`pool post ${post.id} used twice`);
    if (seenUrls.has(post.url)) throw new Error(`pool url ${post.url} used twice`);
    if (seenCodes.has(codes[i])) throw new Error(`play code ${codes[i]} used twice`);
    seenTargets.add(post.id);
    seenUrls.add(post.url);
    seenCodes.add(codes[i]);
    const text = `${HOOKS[i]} make.fun ${codes[i]} ${BOUNTY_URL}`;
    if (text.length > 280) throw new Error(`draft ${i} is ${text.length} chars, over 280`);
    if (!text.includes("make.fun")) throw new Error(`draft ${i} lacks make.fun`);
    if (!text.includes(codes[i])) throw new Error(`draft ${i} lacks its play code`);
    const words = ownWords(text);
    if (words.length === 0) throw new Error(`draft ${i} has no own words`);
    if (seenWords.has(words)) throw new Error(`draft ${i} repeats another draft's own words`);
    seenWords.add(words);
    return { n: i, pool_post: post.id, pool_url: post.url, code: codes[i], text };
  });

  mkdirSync(OUT, { recursive: true });

  const md = [
    "# Boost make.fun on X — posting guide",
    "",
    "Post each draft from ONE public X account, as a Quote (X's Quote button) or a",
    "direct Reply on the pool post itself. Then like that pool post from the same",
    "account. Keep the posts and likes public until the results are out.",
    "",
    ...drafts.flatMap((d) => [
      `## Draft ${d.n + 1} — quote/reply ${d.pool_url}`,
      "",
      d.text,
      "",
      `Play code: \`${d.code}\` (${d.text.length} chars)`,
      "",
    ]),
    "After posting, copy each post's link (Share → Copy link) into POSTS.json",
    "in the entry repository as {\"posts\": [\"https://x.com/<handle>/status/<id>\", ...]}.",
    "",
  ].join("\n");
  const postsJson = JSON.stringify({ drafts }, null, 2) + "\n";
  const summary = [
    "boost-x-daily-20261205-0800",
    `drafts: ${drafts.length}`,
    ...drafts.map((d) => `draft ${d.n + 1}: ${d.text.length} chars -> ${d.pool_post}`),
    "all drafts validated: <=280 chars, carry make.fun + play code, distinct pool posts, distinct own words",
    "",
  ].join("\n");

  for (const [name, content] of [
    ["drafts.md", md],
    ["posts.json", postsJson],
    ["summary.txt", summary],
  ] as const) {
    const path = join(OUT, name);
    writeFileSync(path, content, "utf8");
    chmodSync(path, 0o644);
  }

  console.log(summary);
}

main();
