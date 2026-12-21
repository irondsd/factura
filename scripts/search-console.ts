import { sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";

const tokenUrl = "https://oauth2.googleapis.com/token";
const apiUrl = "https://www.googleapis.com/webmasters/v3/sites";
const scope = "https://www.googleapis.com/auth/webmasters.readonly";
const pageSize = 25_000;

const credentialsSchema = z.object({
  type: z.literal("service_account"),
  client_email: z.string().min(1),
  private_key: z.string().min(1),
  private_key_id: z.string().min(1),
});
const tokenSchema = z.object({ access_token: z.string().min(1) });
const responseSchema = z.object({
  rows: z
    .array(
      z.object({
        keys: z.array(z.string()).default([]),
        clicks: z.number(),
        impressions: z.number(),
        ctr: z.number(),
        position: z.number(),
      }),
    )
    .default([]),
});

const usage = `Usage:
  bun scripts/search-console.ts sites
  bun scripts/search-console.ts query START END [query|query,page|date|total] [--daily]

Dates are inclusive and use Search Console's Pacific Time calendar.
Defaults to finalized Web Search data for sc-domain:factura.uno.
Set GSC_SITE for a different property and GSC_CREDENTIALS_FILE for the credential path.
With --daily, outputs one JSON record per day and paginates each day independently.`;

async function googleJson(url: string, request?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...request,
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error(`Could not reach ${new URL(url).hostname}.`);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const reason =
      typeof body.error?.status === "string"
        ? body.error.status
        : typeof body.error === "string"
          ? body.error
          : "";
    const suffix = /^[A-Za-z_]+$/.test(reason) ? ` (${reason})` : "";
    throw new Error(
      `Google returned HTTP ${response.status}${suffix} from ${new URL(url).hostname}.`,
    );
  }
  return response.json();
}

async function accessToken() {
  const path = process.env.GSC_CREDENTIALS_FILE;
  if (!path)
    throw new Error(
      "Set GSC_CREDENTIALS_FILE to the service account JSON path.",
    );

  let credentials: z.infer<typeof credentialsSchema>;
  try {
    credentials = credentialsSchema.parse(
      JSON.parse(await readFile(path, "utf8")),
    );
  } catch {
    throw new Error(
      "Could not read a Google service account JSON file from GSC_CREDENTIALS_FILE.",
    );
  }
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encode({
    alg: "RS256",
    typ: "JWT",
    kid: credentials.private_key_id,
  });
  const claims = encode({
    iss: credentials.client_email,
    scope,
    aud: tokenUrl,
    iat: issuedAt,
    exp: issuedAt + 3600,
  });
  const assertion = `${header}.${claims}`;
  let signature: string;
  try {
    signature = sign(
      "RSA-SHA256",
      Buffer.from(assertion),
      credentials.private_key,
    ).toString("base64url");
  } catch {
    throw new Error("Could not sign with the configured service account key.");
  }
  const response = await googleJson(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${assertion}.${signature}`,
    }),
  });
  return tokenSchema.parse(response).access_token;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

async function main(args: string[]) {
  const [command, start, end, group = "query", option, ...extra] = args;
  if (!command || command === "--help") {
    console.log(usage);
    return;
  }
  if (command === "sites" && args.length === 1) {
    const token = await accessToken();
    console.log(
      JSON.stringify(
        await googleJson(apiUrl, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        null,
        2,
      ),
    );
    return;
  }
  if (
    command !== "query" ||
    !start ||
    !end ||
    !validDate(start) ||
    !validDate(end) ||
    start > end ||
    !["query", "query,page", "date", "total"].includes(group) ||
    (option !== undefined && option !== "--daily") ||
    extra.length
  ) {
    throw new Error(usage);
  }
  const daily = option === "--daily";
  const dimensions = group === "total" ? [] : group.split(",");
  const property = process.env.GSC_SITE || "sc-domain:factura.uno";
  const queryUrl = `${apiUrl}/${encodeURIComponent(property)}/searchAnalytics/query`;
  const token = await accessToken();
  for (
    const date = new Date(start);
    date <= new Date(end);
    date.setUTCDate(date.getUTCDate() + 1)
  ) {
    const startDate = date.toISOString().slice(0, 10);
    const endDate = daily ? startDate : end;
    const rows: z.infer<typeof responseSchema>["rows"] = [];
    for (let startRow = 0; ; startRow += pageSize) {
      const response = await googleJson(queryUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate,
          endDate,
          dimensions,
          type: "web",
          dataState: "final",
          rowLimit: pageSize,
          startRow,
        }),
      });
      const page = responseSchema.parse(response).rows;
      rows.push(...page);
      if (page.length < pageSize) break;
    }
    console.log(
      JSON.stringify({ property, startDate, endDate, dimensions, rows }),
    );
    if (!daily) break;
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Search Console request failed.",
  );
  process.exitCode = 1;
}
