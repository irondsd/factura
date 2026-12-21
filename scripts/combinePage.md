# Combining CMS pages

An agent first merges content and saves the destination working copy through CMS MCP. Review and **publish that destination in /cms** before running this command. The command never merges text or publishes the target. It permanently removes the source, including retained revisions, after verification.

```sh
bun run combinePage /guias/source /guias/target --dry-run
bun run combinePage /guias/source /guias/target
```

Paths or full https://factura.uno URLs work. Both pages must be in the same section. Production is the default: DATABASE_URL comes only from `.env.prod`; the CMS token comes from `CMS_PROD_TOKEN` in `.env.cms-prod`. Mint a token with read/write scope as a member allowed to publish at https://factura.uno/cms/tokens. Keep these gitignored files private. The agent does not execute production retirement commands.

Pass `--keep-source` to retain the source page and its revisions as a draft after the redirects pass verification. Use the same flag for the dry run and any retries.

For local rehearsal use `--local`: `.env.local`, `CMS_LOCAL_TOKEN` from `.env.cms-local`, and http://localhost:4000. This refuses a non-loopback database. Production mode refuses a loopback database.

Dry run reads the DB and checks the destination HTTP response, dependencies and source media preservation. It does not mutate CMS content, write redirects or create backup files. It cannot verify a redirect that has not been installed yet. Text, FAQ and source preservation must be reviewed editorially.

Apply checks that API and DB describe the same pages, writes a private backup to `.work/combine-page/`, points the source and all its old aliases at the target, and unpublishes the source **through CMS MCP**. That step is needed both because live pages win over redirects and because direct SQL cannot invalidate Next.js caches. The source URL and aliases must each return a one-hop 308 and the target a direct 200 before deletion. The backup includes the source row, revisions, events and redirect rows. Images are not deleted.

Keep the backup somewhere durable before housekeeping `.work`. A verification failure leaves the source as a draft and keeps the backup. Re-run the identical command to resume; version checks refuse intervening edits. If CMS unpublishing fails, the source can remain published with its redirect shadowed; correct the token/permission issue and re-run. The command does not auto-publish as a rollback. If API invalidation failed and cached content persists, resolve that operational issue before retrying. A repeated run after success verifies the existing redirect and does nothing else.

Child pages (including historical parent references), canonical references in current working/preview/published copies and featured insights block retirement. Resolve them first. Superseded canonical snapshots are archival and do not block retirement. Ordinary body links can continue through the redirect; preserve old heading anchors in the merged article when links use fragments. The command checks media paths, but cannot prove a semantic merge preserved every detail. Review remains required.

TASK-36 pairs (run each first with `--dry-run`, then without it after publishing its merged destination):

```sh
bun run combinePage /guias/como-leer-la-factura-de-edea /guias/como-pagar-la-factura-de-edea --dry-run
bun run combinePage /guias/como-leer-la-factura-de-aguas-de-catamarca /guias/como-pagar-la-factura-de-aguas-de-catamarca --dry-run
bun run combinePage /guias/como-leer-la-factura-de-aguas-de-formosa /guias/como-pagar-la-factura-de-aguas-de-formosa --dry-run
bun run combinePage /guias/como-leer-la-factura-de-spse /guias/como-pagar-la-factura-de-spse --dry-run
```
