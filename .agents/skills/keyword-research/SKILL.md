---
name: keyword-research
description: Finds the search keywords a factura.uno page should target and works them into it, using Google autocomplete, Ahrefs volumes, a check of who ranks for each phrase, and Search Console. Use it whenever someone wants keywords, search volume, SEO improvements, more Google traffic, a better title or description, or article ideas for a guía, noticia, estadística, investigación, proveedor or energía page, existing or planned. That includes "why doesn't this page rank", "what should this page be about", «подобрать ключи», «собрать семантику», «проверить ключи в ahrefs», «оптимизировать страницу», «palabras clave», and CMS tasks that say to find or check keywords, even when the word "keyword" is not used.
---

# Keyword research for a Factura page

The result is a decision about every phrase you looked at (use it, add a
section, write another article, or drop it) with the evidence next to it. For a
page that exists, it is also an edited working copy, ready to publish.

The site is small, so it wins specific questions that nobody answers well, not
big generic terms. Most of the value is in finding the few phrases where the
page has the answer and the current results do not.

Answer in the language the person writes in. Keywords and page copy are always
Argentine Spanish.

## Before you start

Read `src/content/AUTHORING.md` and `src/content/STYLE.md` in full. If the
checkout is behind (`git fetch`, then `git status -sb`), read them with
`git show origin/main:src/content/AUTHORING.md`, because the rules change often.
For two or more pages, the project's `AGENTS.md` says how to split the work.

## 1. Learn the page

For a page that exists, `get_content` and write down:

- the questions it answers today, one per section, and the data behind each one
  with its dates;
- its current keywords, title and description;
- its neighbours: `list_content` by topic and by synonym. A phrase another page
  already owns is not a candidate.

For a planned page, take the same from the brief or the CMS task.

If the page has been published for more than about four weeks, look at Search
Console before anything else. Real queries beat any estimate: a phrase with
impressions at positions 5 to 20 is the best candidate there is.
[references/browser.md](references/browser.md#search-console) has the command
and the browser fallback.

## 2. Expand the phrases

Turn each section into two or three seeds: the plain topic, the topic with "en
argentina" or "por provincia", and the question a person would ask. Then run:

```bash
bun .agents/skills/keyword-research/scripts/suggest.ts "deserción escolar en argentina" "analfabetismo por provincia"
```

It returns what Google autocomplete offers in Argentina, dozens of seeds in a
few seconds. How to read it:

- **Nothing comes back, or only something unrelated:** hardly anyone types that phrase. Check the current
  main keyword this way first. In the trial run it led only to the title of an
  unrelated report.
- **Only the seed itself comes back:** it is typed now and then, without enough
  variety to build a page on. Fine as a secondary phrase.
- **Spain, México or Colombia come back:** the phrase is not used that way here.
  "Abandono escolar por provincia" is a Spanish query.
- **Years, "indec", "pdf", "por provincia" come back:** that is what the
  searcher wants the page to have.

## 3. Get volumes

Use the Ahrefs free generator for Argentina, following
[references/browser.md](references/browser.md#ahrefs). It gives buckets
(from `>10,000` down to `<100`) and 20 phrases per seed, sorted by volume.

- Spend it on short, broad seeds. "Analfabetismo" returns the long variants
  too; a long seed returns little. Plan on about ten per session.
- **If "Verify you are human" appears, stop and ask the person to click it.**
  Do not click it, reload past it or change browser. Do step 4 meanwhile.
- `<100` can mean 90 or 0. Use the order of the list and the autocomplete result
  to tell them apart.
- The volume of a bare term is not the volume of its Argentine version. Report
  both and do not present the big one as the opportunity.
- "Easy" describes links, not whether we match what people want. Step 4 does.

The Ahrefs browser extension adds nothing here: without a paid account its
"Keyword ideas" and "People also ask" are Google's own lists, which step 4 reads.

## 4. Look at who ranks

This is the step that changes decisions, so do not skip it for a phrase just
because its volume looks good. For the six to ten best candidates, open the
Google results with the snippet in
[references/browser.md](references/browser.md#google-results) and answer:

1. **What does the searcher want?** Look at the results, not the words.
   "Secundario completo" looks like education statistics; the phrases around it
   are about jobs that do not require it. "Mapa de la educación argentina" is
   people looking for a school.
2. **Can we get in?** Forum threads, opinion columns, PDFs and tables that end
   years ago are openings. A first page of ministries and Wikipedia answering
   exactly the question is not.
3. **One page or two?** If two phrases show mostly the same results, one page
   covers both. If the results differ, they are different pages.
4. **What is missing from ours?** The questions and related searches that repeat
   across several results are the sections and FAQ entries to add.
5. **Is the AI answer right?** Compare it with our data. When Google and the top
   results repeat a mistake, correcting it with the primary source is the best
   thing the page can offer. Our page can also be the one that is wrong, so
   check before writing.

## 5. Decide

Give every phrase one verdict:

| Verdict     | When                                                                    |
| ----------- | ----------------------------------------------------------------------- |
| Main        | The page answers it best, people type it, and the results are beatable  |
| Secondary   | Same results page as the main one, or a section that answers it fully   |
| New section | Wanted by the same reader, missing here, and there is a source for it   |
| New article | Different results page or different reader                              |
| Drop        | Wrong intent, wrong country, no evidence of use, or another page has it |

`metadata.keywords` takes 3 to 6, main one first, all of them answered by the
page once your edits are in. Prefer a phrase with a modest volume that we answer
over a big one that we half answer.

Judge new articles by volume, by how weak the results are, and by how close the
topic is to household bills and money, since that is who the site is for. Say
when a topic is seasonal, because it has to be published before the peak.

## 6. Edit the working copy

`update_content` saves a copy no reader sees, so apply the changes instead of
describing them: keywords, body, FAQ and sources.

On a page that has already been published, **propose** title, `titleTag`,
description and any other editorial field, and wait for a yes. AUTHORING §0
explains why. Validate the proposal with `validate_content` and a `patch`, so
that a yes can be applied at once.

- Put the main phrase in the first sentence or two, in a sentence someone would
  write. Repeating it more does not help.
- Keep existing headings: links point at their anchors. Add new ones.
- A new section needs a source you have opened. Read the study, the law or the
  questionnaire itself, not the news about it. If a PDF cannot be read by the
  usual tools, extract its text before giving up on it.
- Copy what the source supports. "Más riesgo entre quienes trabajan" is not
  "dejan porque trabajan".
- Give every number its period, so the next data refresh does not make it false.
- FAQ entries come from questions seen in step 4, not from imagination.

Then `validate_content` at `level: "publish"`, and re-read STYLE §2.

## 7. Report and publish

Use this shape, and keep it short:

1. What was wrong with the current targeting, if anything.
2. The keyword table: phrase, evidence, verdict, and the date the volumes were
   checked. Name what you dropped and why.
3. What changed in the page.
4. Ideas for other articles, best first, with their evidence.
5. The proposed title and description, and a question: change them? publish?

Be honest about size. Say what the volumes are, whether an AI answer sits above
the results, and what you did not check.

After an explicit yes, `set_content_status`, then fetch the live URL and confirm
that the new title and sections are there. Offer, without doing it unasked:

- `bun run indexnow /section/slug`, which tells Bing and others about the change;
- a CMS task to look at Search Console again in about four weeks, with the
  keyword table in it, so the choice can be judged on real queries.
