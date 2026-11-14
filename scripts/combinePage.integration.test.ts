/** Opt-in, isolated schema; uses a local DB and a stub CMS/HTTP server on 4000.
 * COMBINE_PAGE_TEST_DATABASE_URL=postgres://... bunx vitest run scripts/combinePage.integration.test.ts */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { createServer, type Server } from "node:http";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const dbUrl = process.env.COMBINE_PAGE_TEST_DATABASE_URL;
describe.skipIf(!dbUrl)("combinePage local DB workflow", () => {
  const schema = `combine_test_${Date.now()}`;
  const sourceId = "11111111-1111-4111-8111-111111111111";
  const targetId = "22222222-2222-4222-8222-222222222222";
  const sourceRevision = "33333333-3333-4333-8333-333333333333";
  const targetRevision = "44444444-4444-4444-8444-444444444444";
  let admin: ReturnType<typeof postgres>,
    sql: ReturnType<typeof postgres>,
    server: Server;
  let dir: string;
  let failRedirect = false;
  const requests: string[] = [];
  const run = async (...args: string[]) =>
    promisify(execFile)(
      "bun",
      [
        resolve("scripts/combinePage.ts"),
        "/guias/source",
        "/guias/target",
        "--local",
        ...args,
      ],
      { cwd: dir, timeout: 45000 },
    );

  beforeAll(async () => {
    const url = new URL(dbUrl!);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
      throw new Error("Local test database only.");
    admin = postgres(url.href, { max: 1, prepare: false });
    await admin.unsafe(`create schema ${schema}`);
    url.searchParams.set("options", `-c search_path=${schema}`);
    sql = postgres(url.href, { max: 1, prepare: false });
    await sql.unsafe(`
      create table cms_page (id uuid primary key, section text, slug text, status text, lock_version int,
        published_revision_id uuid, preview_revision_id uuid, wip_revision_id uuid, checkpoint_revision_id uuid, unique(section,slug));
      create table cms_page_revision (id uuid primary key, page_id uuid references cms_page(id) on delete cascade,
        canonical_slug text, body_mdx text, parent_id uuid references cms_page(id) on delete restrict);
      alter table cms_page add foreign key (published_revision_id) references cms_page_revision(id) on delete restrict;
      create table cms_page_redirect (section text, from_slug text, page_id uuid references cms_page(id) on delete cascade, unique(section,from_slug));
      create table cms_page_event (page_id uuid references cms_page(id) on delete cascade);
      create table cms_insight (page_id uuid references cms_page(id) on delete cascade);
    `);
    dir = mkdtempSync(join(tmpdir(), "combine-page-"));
    writeFileSync(join(dir, ".env.local"), `DATABASE_URL='${url.href}'\n`);
    writeFileSync(join(dir, ".env.cms-local"), "CMS_LOCAL_TOKEN=test-only\n");
    server = createServer(async (request, response) => {
      try {
        requests.push(request.url ?? "");
        if (request.url === "/api/cms/mcp") {
          const chunks: Buffer[] = [];
          for await (const chunk of request) chunks.push(Buffer.from(chunk));
          const rpc = JSON.parse(Buffer.concat(chunks).toString());
          const { name, arguments: args } = rpc.params;
          if (name === "set_content_status") {
            await sql`update cms_page set status = 'draft', lock_version = lock_version + 1 where id = ${args.id} and lock_version = ${args.expectedLockVersion}`;
          }
          const [p] = await sql`select * from cms_page where id = ${args.id}`;
          const out = {
            document: { slug: p.slug },
            status: p.status,
            lockVersion: p.lock_version,
            publishedRevisionId: p.published_revision_id,
          };
          response.setHeader("content-type", "application/json");
          response.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              result: {
                content: [{ type: "text", text: JSON.stringify(out) }],
              },
            }),
          );
          return;
        }
        const slug = request.url?.split("/").pop() ?? "";
        const [page] = await sql`select * from cms_page where slug = ${slug}`;
        if (page?.status === "published") {
          response.end("article");
          return;
        }
        const [redirect] =
          await sql`select p.slug from cms_page_redirect r join cms_page p on p.id = r.page_id where r.from_slug = ${slug} and p.status = 'published'`;
        if (redirect && !failRedirect) {
          response.writeHead(308, { location: `/guias/${redirect.slug}` });
          response.end();
          return;
        }
        response.writeHead(404);
        response.end();
      } catch {
        response.writeHead(500);
        response.end();
      }
    });
    await new Promise<void>((resolve_, reject) => {
      server.once("error", reject);
      server.listen(4000, "127.0.0.1", resolve_);
    });
  });
  afterAll(async () => {
    if (server?.listening)
      await new Promise<void>((r) => server.close(() => r()));
    await sql?.end();
    if (admin) {
      await admin.unsafe(`drop schema if exists ${schema} cascade`);
      await admin.end();
    }
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("dry-runs without changes, refuses unpublished target edits, retains on HTTP failure, resumes and is idempotent", async () => {
    await sql`insert into cms_page (id,section,slug,status,lock_version) values (${sourceId},'guias','source','published',1), (${targetId},'guias','target','published',1)`;
    await sql`insert into cms_page_revision (id,page_id,body_mdx) values (${sourceRevision},${sourceId},'source body'),(${targetRevision},${targetId},'merged source body')`;
    await sql`update cms_page set published_revision_id = ${sourceRevision} where id = ${sourceId}`;
    await sql`update cms_page set published_revision_id = ${targetRevision} where id = ${targetId}`;
    await sql`insert into cms_page_redirect values ('guias','old-alias',${sourceId})`;
    // A superseded canonical is archival, while an active canonical needs a fix.
    await sql`insert into cms_page_revision (id,page_id,body_mdx,canonical_slug) values ('55555555-5555-4555-8555-555555555555',${targetId},'archived body','source')`;
    await sql`insert into cms_page (id,section,slug,status,lock_version) values ('66666666-6666-4666-8666-666666666666','guias','other','draft',1)`;
    await sql`insert into cms_page_revision (id,page_id,body_mdx,canonical_slug) values ('77777777-7777-4777-8777-777777777777','66666666-6666-4666-8666-666666666666','working body','source')`;
    await sql`update cms_page set wip_revision_id = '77777777-7777-4777-8777-777777777777' where slug = 'other'`;
    await expect(run("--dry-run")).rejects.toMatchObject({
      stderr: expect.stringContaining("Resolve dependencies first"),
    });
    await sql`update cms_page set wip_revision_id = null where slug = 'other'`;
    await sql`delete from cms_page where slug = 'other'`;
    const dry = await run("--dry-run");
    expect(dry.stdout).toContain("No changes made");
    expect(readdirSync(dir)).not.toContain(".work");
    expect(
      (await sql`select * from cms_page where id = ${sourceId}`)[0].status,
    ).toBe("published");
    await sql`update cms_page set wip_revision_id = ${targetRevision} where id = ${targetId}`;
    await expect(run("--dry-run")).rejects.toMatchObject({
      stderr: expect.stringContaining(
        "Publish the reviewed merged target first",
      ),
    });
    await sql`update cms_page set wip_revision_id = null where id = ${targetId}`;
    failRedirect = true;
    await expect(run()).rejects.toMatchObject({
      stderr: expect.stringContaining("Source retained as draft"),
    });
    expect(
      (await sql`select * from cms_page where id = ${sourceId}`)[0].status,
    ).toBe("draft");
    const backupDir = join(dir, ".work/combine-page");
    const backup = JSON.parse(
      readFileSync(join(backupDir, readdirSync(backupDir)[0]), "utf8"),
    );
    expect(backup.source.status).toBe("published");
    expect(backup.revisions).toHaveLength(1);
    failRedirect = false;
    requests.length = 0;
    expect((await run()).stdout).toContain("Source deleted");
    expect(requests).toContain("/guias/old-alias");
    expect(
      await sql`select * from cms_page where id = ${sourceId}`,
    ).toHaveLength(0);
    expect(
      await sql`select * from cms_page_revision where page_id = ${sourceId}`,
    ).toHaveLength(0);
    expect(
      (await sql`select * from cms_page_redirect where page_id = ${targetId}`)
        .length,
    ).toBe(2);
    expect((await run()).stdout).toContain("Already combined");
  }, 45000);
});
