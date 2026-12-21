# Google Search Console for Factura

Agents working from the repository can use the read-only Bun CLI. It lists accessible properties and reads finalized Google Web Search performance data. It defaults to the domain property `sc-domain:factura.uno`; use `GSC_SITE` to select an accessible URL-prefix or domain property.

Store a Google service account JSON file outside the repository and give its service account access to the Search Console property. Enable the Search Console API in the owning Google Cloud project. In this checkout, the gitignored `.env.gsc.local` points to the credential supplied for TASK-49. For another checkout or machine, set `GSC_CREDENTIALS_FILE` in the environment or create a local `.env.gsc.local` with that variable pointing to the authorized credential file. The CLI requests only Google's `webmasters.readonly` OAuth scope. [Google service account authentication](https://developers.google.com/identity/protocols/oauth2/service-account)

The command needs HTTPS access to `oauth2.googleapis.com` and `www.googleapis.com`. It exchanges a signed assertion for a short-lived access token and keeps the token in memory during the command.

```sh
bun --env-file=.env.gsc.local scripts/search-console.ts sites
bun --env-file=.env.gsc.local scripts/search-console.ts query 2026-11-16 2026-11-26 date
bun --env-file=.env.gsc.local scripts/search-console.ts query 2026-11-16 2026-11-26 query,page --daily
```

Use `date` over a recent window to locate the latest finalized reporting day. Dates are inclusive and follow Google's Pacific Time calendar. Choose `query` for query totals, `query,page` to match query intent to landing pages, and `total` for the ungrouped property baseline. Each JSON record contains the dates, dimensions, and rows. With `--daily`, the CLI emits one record per day. Sum clicks and impressions across days, compute CTR as total clicks ÷ total impressions, and weight positions by impressions.

For a long export, direct stdout into a private directory such as `.work/` and check the exit code and date coverage before analyzing it. If interrupted, request the missing dates in a separate file, then join the runs by date. Keep raw query exports out of git. Google suppresses anonymized search terms and may omit rows, especially when requesting both query and page. [Search Console API limits and pagination](https://developers.google.com/webmaster-tools/v1/how-tos/all-your-data), [Google’s explanation of privacy filtering](https://developers.google.com/search/blog/2022/10/performance-data-deep-dive)
