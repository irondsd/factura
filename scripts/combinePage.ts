#!/usr/bin/env bun
/** Human-run retirement after an editorial merge; never copies or publishes text. */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";
import postgres from "postgres";

const SECTIONS = [
  "guias",
  "noticias",
  "estadisticas",
  "investigaciones",
  "proveedores",
  "energia",
];
export function pagePath(raw: string): {
  section: string;
  slug: string;
  path: string;
} {
  const value = raw.startsWith("https://") ? new URL(raw) : null;
  if (
    value &&
    (value.origin !== "https://factura.uno" || value.search || value.hash)
  )
    throw new Error("Use a factura.uno URL without query or fragment.");
  const pathname = value?.pathname ?? raw;
  const [section, ...parts] = pathname.replace(/^\//, "").split("/");
  if (
    !SECTIONS.includes(section) ||
    !parts.length ||
    parts.some((p) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p))
  )
    throw new Error("Use /section/slug (nested slugs are supported).");
  return {
    section,
    slug: parts.join("/"),
    path: `/${section}/${parts.join("/")}`,
  };
}

type Page = {
  id: string;
  section: string;
  slug: string;
  status: string;
  lock_version: number;
  published_revision_id: string | null;
  wip_revision_id: string | null;
};
type Snapshot = {
  source: Page;
  target: Page;
  revisions: Record<string, unknown>[];
  redirects: { section: string; from_slug: string; page_id: string }[];
  events: Record<string, unknown>[];
};

export async function verifyRedirect(base: string, from: string, to: string) {
  const response = await fetch(base + from, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
    headers: { "Cache-Control": "no-cache" },
  });
  const location = response.headers.get("location");
  await response.body?.cancel();
  if (
    response.status !== 308 ||
    !location ||
    new URL(location, base + from).href !== base + to
  )
    throw new Error(
      `${from}: expected 308 to ${to}, got ${response.status} ${location ?? ""}`,
    );
  const target = await fetch(base + to, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  await target.body?.cancel();
  if (target.status !== 200)
    throw new Error(`${to}: expected 200, got ${target.status}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log(
      "bun run combinePage /guias/source /guias/target [--dry-run] [--local] [--keep-source]\nPublish the merged target first. Apply backs up, redirects, unpublishes and verifies. Use --keep-source to retain the source as a draft. See scripts/combinePage.md.",
    );
    return;
  }
  const dry = args.includes("--dry-run"),
    local = args.includes("--local"),
    keepSource = args.includes("--keep-source");
  if (
    args.some(
      (a) =>
        a.startsWith("--") &&
        !["--dry-run", "--local", "--keep-source"].includes(a),
    )
  )
    throw new Error("Unknown option.");
  const positional = args.filter((a) => !a.startsWith("--"));
  if (positional.length !== 2)
    throw new Error("Expected source and target paths. See --help.");
  const sourcePath = pagePath(positional[0]),
    targetPath = pagePath(positional[1]);
  if (
    sourcePath.section !== targetPath.section ||
    sourcePath.path === targetPath.path
  )
    throw new Error(
      "Choose two different pages in the same section (redirects are section-scoped).",
    );
  const envFile = local ? ".env.local" : ".env.prod";
  const vars = parse(readFileSync(resolve(envFile)));
  if (!vars.DATABASE_URL) throw new Error(`${envFile} needs DATABASE_URL.`);
  const dbUrl = new URL(vars.DATABASE_URL);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname);
  if (local !== loopback)
    throw new Error(
      "Database host does not match --local / production selection.",
    );
  const base = local ? "http://localhost:4000" : "https://factura.uno";
  console.log(
    `${dry ? "DRY RUN" : "APPLY"}: ${base}${sourcePath.path} → ${targetPath.path} (DB host: ${dbUrl.hostname})`,
  );
  const sql = postgres(vars.DATABASE_URL, {
    max: 1,
    prepare: false,
    fetch_types: false,
  });
  try {
    const [source] = await sql<
      Page[]
    >`select * from cms_page where section = ${sourcePath.section} and slug = ${sourcePath.slug}`;
    const [target] = await sql<
      Page[]
    >`select * from cms_page where section = ${targetPath.section} and slug = ${targetPath.slug}`;
    if (
      !target ||
      target.status !== "published" ||
      !target.published_revision_id ||
      target.wip_revision_id
    )
      throw new Error(
        "Publish the reviewed merged target first; it must be published with no working copy.",
      );
    const [revision] =
      await sql`select canonical_slug, body_mdx from cms_page_revision where id = ${target.published_revision_id}`;
    if (revision.canonical_slug)
      throw new Error("Target must have its own canonical URL.");
    if (!source) {
      const [redirect] =
        await sql`select page_id from cms_page_redirect where section = ${sourcePath.section} and from_slug = ${sourcePath.slug}`;
      if (redirect?.page_id !== target.id)
        throw new Error("Source is missing without the expected redirect.");
      await verifyRedirect(base, sourcePath.path, targetPath.path);
      console.log("Already combined; redirect verified. Nothing changed.");
      return;
    }
    const key = createHash("sha256")
      .update(`${base}:${source.id}:${target.id}`)
      .digest("hex")
      .slice(0, 20);
    const backupFile = resolve(`.work/combine-page/${key}.json`);
    const previous: Snapshot | null = existsSync(backupFile)
      ? JSON.parse(readFileSync(backupFile, "utf8"))
      : null;
    if (source.wip_revision_id)
      throw new Error(
        "Source has a working copy; review it before retiring it.",
      );
    if (
      source.status !== "published" &&
      !(
        source.status === "draft" &&
        previous?.source.id === source.id &&
        previous.target.id === target.id &&
        source.lock_version === previous.source.lock_version + 1
      )
    )
      throw new Error(
        "Source must be published, or an unchanged draft from this command's interrupted run.",
      );
    if (
      previous &&
      (previous.source.lock_version + (source.status === "draft" ? 1 : 0) !==
        source.lock_version ||
        previous.target.lock_version !== target.lock_version)
    )
      throw new Error(
        `Pages changed since backup ${backupFile}. Review the backup and changes before moving that backup aside and starting again.`,
      );
    const blockers = await sql`
      select distinct p.section, p.slug, 'child' as reason from cms_page_revision r join cms_page p on p.id = r.page_id where r.parent_id = ${source.id}
      union select distinct p.section, p.slug, 'canonical' as reason from cms_page_revision r join cms_page p on p.id = r.page_id
        where p.id <> ${source.id} and p.section = ${source.section} and r.canonical_slug = ${source.slug}
          and r.id in (p.wip_revision_id, p.published_revision_id, p.preview_revision_id)
      union select p.section, p.slug, 'featured insight' as reason from cms_insight i join cms_page p on p.id = i.page_id where p.id = ${source.id}`;
    if (blockers.length)
      throw new Error(
        `Resolve dependencies first: ${JSON.stringify(blockers)}`,
      );
    const revisions =
      await sql`select * from cms_page_revision where page_id = ${source.id}`;
    const liveSource = revisions.find(
      (r) => r.id === source.published_revision_id,
    );
    if (!liveSource) throw new Error("Source publication is missing.");
    const images = [
      ...String(liveSource.body_mdx).matchAll(
        /\/media\/[a-f0-9-]+\/[^\s)"<>]+/g,
      ),
    ].map((m) => m[0]);
    const missing = images.filter(
      (image) => !String(revision.body_mdx).includes(image),
    );
    if (missing.length)
      throw new Error(`Target is missing source media: ${missing.join(", ")}`);
    const currentAliases = await sql<
      Snapshot["redirects"]
    >`select * from cms_page_redirect where page_id = ${source.id} or (section = ${source.section} and from_slug = ${source.slug})`;
    // On resume the old aliases already point at the target, so they no
    // longer appear in the query above. Keep verifying the backed-up set.
    const aliases = [
      ...new Map(
        [...(previous?.redirects ?? []), ...currentAliases].map((row) => [
          `${row.section}/${row.from_slug}`,
          row,
        ]),
      ).values(),
    ];
    if (aliases.some((a) => a.page_id !== source.id && a.page_id !== target.id))
      throw new Error("Source path already redirects to a different page.");
    console.log(
      `Source: ${source.id} v${source.lock_version}; target: ${target.id} v${target.lock_version}. ${images.length} source media references preserved; ${aliases.length} redirect rows. Text/FAQ/source coverage requires editorial review.`,
    );
    const targetResponse = await fetch(base + targetPath.path, {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    await targetResponse.body?.cancel();
    if (targetResponse.status !== 200)
      throw new Error(
        `Target HTTP status is ${targetResponse.status}, expected 200.`,
      );
    if (dry) {
      console.log(
        `Would back up to ${backupFile}, redirect source and aliases, unpublish via CMS (cache invalidation), verify every 308 and destination 200, then ${keepSource ? "retain the source as a draft" : "delete source and its revisions"}. No changes made.`,
      );
      return;
    }
    const cmsVars = parse(
      readFileSync(resolve(local ? ".env.cms-local" : ".env.cms-prod")),
    );
    const token = local ? cmsVars.CMS_LOCAL_TOKEN : cmsVars.CMS_PROD_TOKEN;
    if (!token)
      throw new Error(
        "Missing CMS token. Mint one at /cms/tokens; see scripts/combinePage.md.",
      );
    async function cms(name: string, arguments_: Record<string, unknown>) {
      const res = await fetch(base + "/api/cms/mcp", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, arguments: arguments_ },
        }),
      });
      let body = await res.text();
      if (
        body.includes("\ndata:") ||
        body.startsWith("data:") ||
        body.startsWith("event:")
      )
        body = body
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5))
          .join("");
      if (!res.ok)
        throw new Error(
          `CMS returned ${res.status}; source retained. Check the token and retry.`,
        );
      const rpc = JSON.parse(body);
      if (rpc.error || rpc.result?.isError)
        throw new Error(
          `CMS ${name} failed; source retained. Check CMS and retry.`,
        );
      return (
        rpc.result.structuredContent ??
        JSON.parse(
          rpc.result.content.find((c: { type: string }) => c.type === "text")
            .text,
        )
      );
    }
    // Bind the API's database to the direct connection before any mutation.
    for (const page of [source, target]) {
      const remote = await cms("get_content", { id: page.id });
      if (
        remote.lockVersion !== page.lock_version ||
        remote.document.slug !== page.slug ||
        remote.status !== page.status ||
        remote.publishedRevisionId !== page.published_revision_id
      )
        throw new Error(
          "CMS/API and database disagree, or a page changed. Nothing retired; re-read and retry.",
        );
    }
    if (!previous) {
      const events =
        await sql`select * from cms_page_event where page_id = ${source.id}`;
      mkdirSync(resolve(".work/combine-page"), {
        recursive: true,
        mode: 0o700,
      });
      writeFileSync(
        backupFile,
        JSON.stringify(
          { source, target, revisions, redirects: aliases, events },
          null,
          2,
        ),
        { flag: "wx", mode: 0o600 },
      );
    }
    console.log(`Backup: ${backupFile}`);
    await sql.begin(async (tx) => {
      const pages = await tx<
        Page[]
      >`select * from cms_page where id in (${source.id}, ${target.id}) order by id for update`;
      if (
        pages.find((p) => p.id === source.id)?.lock_version !==
          source.lock_version ||
        pages.find((p) => p.id === target.id)?.lock_version !==
          target.lock_version
      )
        throw new Error("Concurrent edit; retry after review.");
      await tx`insert into cms_page_redirect (section, from_slug, page_id) values (${source.section}, ${source.slug}, ${target.id})
        on conflict (section, from_slug) do update set page_id = excluded.page_id where cms_page_redirect.page_id in (${source.id}, ${target.id})`;
      await tx`update cms_page_redirect set page_id = ${target.id} where page_id = ${source.id}`;
    });
    let expectedLock = source.lock_version;
    if (source.status !== "draft") {
      await cms("set_content_status", {
        id: source.id,
        expectedLockVersion: source.lock_version,
        status: "draft",
      });
      expectedLock++;
    }
    const paths = new Set([
      sourcePath.path,
      ...aliases.map((a) => `/${a.section}/${a.from_slug}`),
    ]);
    for (let attempt = 0; ; attempt++) {
      try {
        for (const from of paths)
          await verifyRedirect(base, from, targetPath.path);
        break;
      } catch (error) {
        if (attempt >= 5)
          throw new Error(
            `Redirect verification failed. Source retained as draft, backup at ${backupFile}. Retry this command after fixing caches/HTTP. ${error instanceof Error ? error.message : ""}`,
          );
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    await sql.begin(async (tx) => {
      const pages = await tx<
        Page[]
      >`select * from cms_page where id in (${source.id}, ${target.id}) order by id for update`;
      const current = pages.find((p) => p.id === source.id),
        destination = pages.find((p) => p.id === target.id);
      if (
        current?.lock_version !== expectedLock ||
        current.status !== "draft" ||
        destination?.lock_version !== target.lock_version ||
        destination.status !== "published"
      )
        throw new Error(
          "Concurrent edit after HTTP verification; source retained.",
        );
      const redirected =
        await tx`select * from cms_page_redirect where section = ${source.section} and from_slug = ${source.slug} and page_id = ${target.id} for update`;
      if (!redirected.length)
        throw new Error("Redirect changed; source retained.");
      if (keepSource) return;
      // Parent references are also guarded by a RESTRICT foreign key.
      const deps =
        await tx`select 1 from cms_page_revision r join cms_page p on p.id = r.page_id where (r.parent_id = ${source.id}) or (p.id <> ${source.id} and p.section = ${source.section} and r.canonical_slug = ${source.slug} and r.id in (p.wip_revision_id, p.published_revision_id, p.preview_revision_id)) limit 1`;
      const insights =
        await tx`select 1 from cms_insight where page_id = ${source.id} limit 1`;
      if (deps.length || insights.length)
        throw new Error("New dependency; source retained.");
      await tx`update cms_page set published_revision_id = null, preview_revision_id = null, wip_revision_id = null, checkpoint_revision_id = null where id = ${source.id}`;
      await tx`delete from cms_page where id = ${source.id}`;
    });
    if (keepSource) {
      console.log(
        `Combined: ${sourcePath.path} → ${targetPath.path}. Source retained as a draft; backup retained at ${backupFile}.`,
      );
      return;
    }
    try {
      for (const from of paths)
        await verifyRedirect(base, from, targetPath.path);
    } catch (error) {
      throw new Error(
        `Source was deleted after successful pre-deletion checks, but the final HTTP check failed. Backup: ${backupFile}. ${error instanceof Error ? error.message : ""}`,
      );
    }
    console.log(
      `Combined: ${sourcePath.path} → ${targetPath.path}. Source deleted; backup retained at ${backupFile}.`,
    );
  } finally {
    await sql.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "combinePage failed",
    );
    process.exitCode = 1;
  });
}
