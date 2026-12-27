<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Package manager

Use `bun`. `bun.lock` is the tracked lockfile and it's what pins the versions
this project actually runs on. Fall back to `npm` only when `bun` isn't
installed on the machine — and when you do, don't commit the
`package-lock.json` it leaves behind: npm resolves the caret ranges in
`package.json` independently of `bun.lock`, so a stray npm lockfile pins a
second, conflicting set of versions.

# Verifying changes

Always compile first: `build`, `lint`, `typecheck`, and `test`. That is the
floor, not the finish line — if a change is observable in a browser, run it and
look at it rather than handing the user a diff and a promise.

Exception: do not run `build`, `lint`, `typecheck`, or `test` for CMS-only work,
such as creating or editing articles through the `factura-cms` MCP server or
`/cms`. CMS content changes do not change the codebase, so use the CMS's own
validation and preview workflow instead. If the task also changes code,
configuration, or repository files, the normal verification requirements above
still apply.

Public / unauthenticated pages you can just open. `/app/*` needs a session, and
you can sign yourself in — see below — so "it's behind auth" is not a reason to
skip runtime verification. Hand off to the user only for what the sign-in below
genuinely can't reach.

## Signing in as an agent

Local dev runs without `RESEND_API_KEY`, and `sendOtpEmail` prints the one-time
code to the server console instead of mailing it. That is the whole trick: you
can drive the real sign-in flow end to end.

1. Start the dev server (port 4000) and make sure the Postgres container is up
   (`docker compose ps`; `docker compose up -d db` if not).
2. Open `/login`, choose "Ingresar con correo", and submit an address you own as
   the agent — use `claude@example.com` so agent-made accounts are obvious in
   the local DB. Any address works; nothing is actually sent.
3. Read the code out of the dev server's log:
   `[email] RESEND_API_KEY unset — OTP for claude@example.com: 145848`
4. Enter the six digits. You land on `/app` with a real session.

First sign-in creates the account, one property called "Home", and adopts the
official parsers, so `/app`, `/app/properties`, `/app/parsers`, `/app/builder`,
`/app/profile`, and `/app/sessions` are all immediately worth looking at.

Note the browser tooling may report a `0x0` viewport, which makes coordinate
clicks land nowhere. `form_input` against a `ref` from `read_page` works
regardless; for buttons, `requestSubmit()` or `.click()` via the JS console is a
reliable fallback.

## Filling an empty account

A fresh agent account has no bills, so anything that reads real data — the
dashboard totals, `/app/insights`, forecasts, the bill drawer, monthly reports,
vendor colours on real rows — renders its empty state and proves nothing. Ingest
the sample bill the repo ships to get past that:

```
TOKEN=$(docker compose exec -T db psql -U factura -d factura -tAc \
  "select s.session_token from session s join users u on u.id = s.user_id \
   where u.email = 'claude@example.com' order by s.expires desc limit 1;" | tr -d '[:space:]')
curl -s -X POST http://localhost:4000/api/bills/ingest \
  -H "Cookie: authjs.session-token=$TOKEN" \
  -F "file=@public/samples/edesur-ejemplo.pdf;type=application/pdf"
```

That returns a parsed Edesur bill and it shows up in the ledger. Repeat with
other PDFs to build up history. Reading the session token straight out of the
local DB is fine _because it is the local DB_ — never do this against
`.env.prod`, and never point any of this at the production database.

## What still needs the user

Anything the steps above can't reach on a local, single-user account: Google
sign-in, real transactional email, shared apartments and invites (needs a second
real account), R2/production storage behaviour, and anything depending on their
actual bill history. Say plainly which parts you verified and which you didn't.

## Language

Even though the content of the website is largely in Spanish, respond in the language user talked to you.
Don't let Spanish content to confuse you to respond in Spanish to a question asked in English.

# Writing articles

Public content for `/guias`, `/noticias`, `/estadisticas`, `/investigaciones`
and the pages under `/energia` lives in PostgreSQL, not in `src/content/**`.
Editing an `.mdx` file there changes nothing a reader sees. Articles are written through
the `factura-cms` MCP server, or by hand at `/cms`.

**`src/content/AUTHORING.md` is the spec, and reading it is a standing
instruction — the person does not have to ask for it, and nothing summarised
here replaces it.** Read it in full _before_ you start, planning included, if
the request is to:

- write, draft, outline or plan a guía, noticia, estadística or investigación —
  or "an article", "a page", "a post", "something about X" for the public site;
- change anything on a page that already exists: body copy, title, `titleTag`,
  description, summary, CTA, slug, keywords, categories, locations, FAQ,
  sources, images, author, the editorial tree;
- publish, unpublish, preview, or restore a version;
- work a CMS task tagged `content` («Contenido» on the board), see below;
- or anything else that ends up calling a `factura-cms` tool.

The trigger is what the request _does_, not the words it uses. A one-line typo
fix counts: the field limits, keyword rules, dedupe check and voice in that file
are what make an edit valid, and the validator rejects work that ignores them.

The three rules that matter most, so they are never a surprise. They are §0 of
the spec — knowing them is not a reason to skip the rest:

- **You cannot delete content, and should not look for a way.** The MCP has no
  delete tool. A page that should go away goes back to `draft`.
- **Ask before publishing or unpublishing.** `set_content_status` is the only
  tool that changes what the public sees; it needs the user's explicit yes every
  time, in both directions.
- **Editing an already-published page needs no confirmation.** Fix it and save.

## Several pages at once

When the work touches **two or more pages** (writing, rewriting, editing,
checking, verifying, auditing or fixing them, from a CMS task or a direct
request), use the `editorial-desk` skill (`.claude/skills/editorial-desk/`,
also at `.agents/skills/editorial-desk/`), whichever model you are. You
supervise and own the result; each page goes to its own Luna subagent
(`gpt-6-luna`, reasoning `max`), and you review, fix and save every page
yourself. A single page you do yourself.

## CMS tasks

The `/cms` task board (`list_tasks`, `get_task`, `move_task` on `factura-cms`)
holds work items with a `TASK-N` reference. When you pick up a task tagged
`content` («Contenido»):

- **Read `src/content/AUTHORING.md` and `src/content/STYLE.md` in full before
  you plan anything**, whether or not the task or the person mentions them.
  The task description is a brief written earlier, possibly in another
  language and before the site changed; where it disagrees with those files
  or with what is on the site now, the spec wins and you say so (AUTHORING §0,
  "the brief can be wrong").
- **The content goes to production** through `factura-cms`, as drafts, unless
  the task or the person asks for the local CMS (whose only purpose is saving
  Neon egress; finished pages then go to prod with
  `bun scripts/cms.ts transfer`). Tasks written before the move back to prod
  (early October 2026) may say "local CMS" or `cms-local.ts` out of habit: if
  one gives no reason for it, ask before writing locally.
- Leave new pages in `draft`; publishing still needs the person's yes. A task
  can move to `done` once the content exists as a draft, with the page URLs in
  `completionNote`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
