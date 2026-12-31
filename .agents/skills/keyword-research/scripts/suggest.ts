#!/usr/bin/env bun
/**
 * Google autocomplete for Argentina, one block per seed.
 *
 * Run: `bun suggest.ts "deserción escolar" "analfabetismo por provincia"`
 *
 * A seed with no suggestions is a result, not a failure: hardly anyone types
 * it. A request that failed says ERROR, so the two are never confused.
 */
const seeds = [...new Set(process.argv.slice(2).map((s) => s.trim()))].filter(
  Boolean,
);
if (seeds.length === 0) {
  console.error('Usage: bun suggest.ts "seed one" "seed two" …');
  process.exit(1);
}

async function suggest(seed: string): Promise<string[]> {
  const url = new URL("https://suggestqueries.google.com/complete/search");
  url.search = new URLSearchParams({
    client: "firefox",
    hl: "es-419",
    gl: "ar",
    ie: "utf-8",
    oe: "utf-8",
    q: seed,
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const [, suggestions] = (await response.json()) as [string, string[]];
  return suggestions;
}

const blocks: string[] = new Array(seeds.length);
let next = 0;
let failed = 0;
// Three at a time with a pause: quick, and gentle enough not to be blocked.
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (next < seeds.length) {
      const i = next++;
      try {
        const found = await suggest(seeds[i]);
        blocks[i] = found.length
          ? `## ${seeds[i]}\n${found.map((s) => `  ${s}`).join("\n")}`
          : `## ${seeds[i]}\n  (no suggestions)`;
      } catch (error) {
        failed++;
        blocks[i] = `## ${seeds[i]}\n  ERROR: ${(error as Error).message}`;
      }
      await new Promise((done) => setTimeout(done, 250));
    }
  }),
);
console.log(blocks.join("\n\n"));
if (failed > 0) process.exit(1);

export {};
