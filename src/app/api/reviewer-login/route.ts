import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { resolvePublicOrigins } from "@/config/origins";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { sessionCookieConfig } from "@/server/authCookie";
import { limitKey, take } from "@/server/rateLimit";
import { REVIEWER_EMAIL, REVIEWER_ID } from "@/server/reviewerAccount";

const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};
const loginLimit = { capacity: 10, refillPerSec: 1 / 60 };
const sessionLifetimeMs = 8 * 60 * 60 * 1000;

function verifier() {
  const value = process.env.FACTURA_REVIEWER_KEY_SHA256;
  return value && /^[a-f0-9]{64}$/.test(value)
    ? Buffer.from(value, "hex")
    : null;
}

function loginForm(status = 200) {
  const feedback =
    status === 401 ? '<p role="alert">Invalid reviewer password.</p>' : "";
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Factura reviewer sign-in</title><main><h1>Factura reviewer sign-in</h1>
    ${feedback}<form method="post">
    <input type="hidden" name="username" autocomplete="username" value="${REVIEWER_EMAIL}">
    <label>Reviewer password <input type="password" name="password"
    autocomplete="current-password" required maxlength="43"></label>
    <button type="submit">Sign in</button></form></main></html>`,
    {
      status,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}

export function GET() {
  return verifier()
    ? loginForm()
    : new Response(null, { status: 404, headers });
}

export async function POST(request: Request) {
  const expected = verifier();
  if (!expected) return new Response(null, { status: 404, headers });

  const { siteOrigin, appOrigin } = resolvePublicOrigins(process.env);
  if (request.headers.get("origin") !== siteOrigin) {
    return new Response(null, { status: 403, headers });
  }

  const limit = take(limitKey(request, "reviewer-login"), loginLimit);
  if (!limit.ok) {
    return new Response("Try again later.", {
      status: 429,
      headers: { ...headers, "Retry-After": String(limit.retryAfterSec) },
    });
  }

  const form = await request.formData().catch(() => null);
  const password = form?.get("password");
  if (typeof password !== "string" || !/^[\w-]{43}$/.test(password)) {
    return loginForm(401);
  }
  const actual = createHash("sha256").update(password).digest();
  if (!timingSafeEqual(actual, expected)) return loginForm(401);

  const reviewer = await db.query.users.findFirst({
    where: and(eq(users.id, REVIEWER_ID), eq(users.email, REVIEWER_EMAIL)),
    columns: { id: true },
  });
  if (!reviewer) return new Response(null, { status: 404, headers });

  const expires = new Date(Date.now() + sessionLifetimeMs);
  const sessionToken = randomBytes(32).toString("base64url");
  await db
    .insert(sessions)
    .values({ userId: reviewer.id, sessionToken, expires });

  const response = NextResponse.redirect(appOrigin, { status: 303, headers });
  const cookie = sessionCookieConfig();
  response.cookies.set(cookie.name, sessionToken, {
    ...cookie.options,
    expires,
  });
  return response;
}
