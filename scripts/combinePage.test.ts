import { afterEach, describe, expect, it, vi } from "vitest";
import { pagePath, verifyRedirect } from "./combinePage";

afterEach(() => vi.unstubAllGlobals());

describe("combinePage addresses", () => {
  it("accepts section paths and same-origin URLs, including nested slugs", () => {
    expect(pagePath("https://factura.uno/guias/hub/child").path).toBe(
      "/guias/hub/child",
    );
    expect(pagePath("guias/source").slug).toBe("source");
  });
  it.each([
    "https://evil.example/guias/source",
    "https://factura.uno/guias/source?q=1",
    "/guias/../source",
    "/guias/source#anchor",
    "/app/source",
    "/guias/",
  ])("rejects ambiguous or foreign input %s", (raw) => {
    expect(() => pagePath(raw)).toThrow();
  });
});

describe("retirement HTTP gate", () => {
  it("requires a permanent one-hop redirect and a direct successful destination", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 308,
          headers: { location: "/guias/target" },
        }),
      )
      .mockResolvedValueOnce(new Response("target"));
    vi.stubGlobal("fetch", fetcher);
    await verifyRedirect(
      "https://factura.uno",
      "/guias/source",
      "/guias/target",
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0][1].redirect).toBe("manual");
  });
  it.each([200, 301, 302, 307, 404])(
    "refuses source HTTP %s",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(null, {
              status,
              headers: { location: "/guias/target" },
            }),
          ),
      );
      await expect(
        verifyRedirect("https://factura.uno", "/guias/source", "/guias/target"),
      ).rejects.toThrow("expected 308");
    },
  );
  it("refuses a wrong destination or redirect chain", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, {
            status: 308,
            headers: { location: "/guias/target" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(null, {
            status: 308,
            headers: { location: "/guias/other" },
          }),
        ),
    );
    await expect(
      verifyRedirect("https://factura.uno", "/guias/source", "/guias/target"),
    ).rejects.toThrow("expected 200");
  });
  it("refuses an external redirect even with the expected path", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(null, {
            status: 308,
            headers: { location: "https://evil.example/guias/target" },
          }),
        ),
    );
    await expect(
      verifyRedirect("https://factura.uno", "/guias/source", "/guias/target"),
    ).rejects.toThrow("expected 308");
  });
});
