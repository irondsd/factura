# Reading Google, Ahrefs and Search Console

These use the person's own Chrome (`mcp__claude-in-chrome__*`). Load the tools in
one ToolSearch call, work in your own tab and close it at the end. The window
opens apart from theirs, so when you need them to click something, say which tab
it is.

`javascript_tool` cuts any string at 1,000 characters. The snippets return
arrays for that reason; do not wrap them in `JSON.stringify`.

## Google results

```
https://www.google.com/search?q=<phrase>&gl=ar&hl=es-419&pws=0
```

Wait four seconds, then run:

```js
const t = document.body.innerText;
const ai = t.split("Visión general creada por IA")[1];
({
  results: [...document.querySelectorAll("#search a h3")]
    .map((h) => `${h.innerText.slice(0, 80)} <${h.closest("a").hostname}>`)
    .slice(0, 10),
  questions: [...document.querySelectorAll(".related-question-pair")]
    .map((e) => e.innerText.split("\n")[0])
    .slice(0, 8),
  related: t.includes("También se buscó")
    ? t.split("También se buscó").pop().split("\n").filter(Boolean).slice(0, 8)
    : [],
  aiAnswer: ai
    ? [0, 900, 1800].map((i) => ai.slice(i, i + 900)).filter(Boolean)
    : "none",
});
```

If `results` is empty, take a screenshot: Google changed the page or is asking
for a human check. Treat the check like the one on Ahrefs. `get_page_text`
returns the whole page when the snippet misses something.

Several searches can go in one `browser_batch`: navigate, wait, snippet, repeat.

## Ahrefs

The free generator opens straight on a result:

```
https://ahrefs.com/keyword-generator/?country=ar&input=<seed>
```

Wait seven seconds, then run:

```js
const rows = [...document.querySelectorAll("table tr")]
  .map((r) =>
    [...r.querySelectorAll("td")]
      .slice(0, 3)
      .map((c) => c.innerText.trim().replace(/\s+/g, " "))
      .join(" | "),
  )
  .filter(Boolean);
rows.length ? rows : ["EMPTY: take a screenshot"];
```

Each row is phrase, difficulty, volume. Rows after the tenth have no difficulty
because that column needs an account.

Run one or two seeds per call, not a long batch. An empty result is usually the
"Verify you are human" box, and in a long batch you would not see it until
several more queries had gone out. It appeared after about a dozen in the trial.
When it does, leave the tab open, tell the person where it is, and carry on with
Google results until they say it is done.

The "Questions" tab needs a real click, not `.click()`. It rarely adds anything
that Google's own questions do not.

## Search Console

From the repository, when `.env.gsc.local` exists (see
`scripts/search-console.md`):

```bash
bun --env-file=.env.gsc.local scripts/search-console.ts query <start> <end> query,page
```

Without the credential, open it in the browser, filtered by page:

```
https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Afactura.uno&num_of_months=3&metrics=CLICKS%2CIMPRESSIONS%2CPOSITION&page=*%2F<slug>
```

Add `&breakdown=page` to compare pages. Only read; change nothing there. The
table shows ten rows at a time but the page holds more:

```js
[...document.querySelectorAll("table tr")].slice(0, 40).map((r) =>
  [...r.querySelectorAll("td,th")]
    .map((c) => c.innerText.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join(" | "),
);
```

A new page has no data for days or weeks. In that case look at its section, to
know what size of query the site can win.
