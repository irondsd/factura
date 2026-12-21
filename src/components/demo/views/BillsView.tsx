"use client";

import { PageHeading } from "@/components/demo/PageHeading";

import { type ComponentType, useMemo, useState } from "react";
import { Badge, Button, FilterPill, Select } from "@/components/ui";
import { interpolate } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { cn } from "@/lib/cn";
import { formatARS, formatMonthShort, formatUSD } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type {
  DemoPagedBills,
  DemoProperty,
  DemoVendor,
} from "@/lib/demo/fixtures";
import { vendorColorClass } from "@/lib/vendorColors";

/** How the public demo ledger reads its static sample data. */
export type BillsSource = {
  useVendors: () => DemoVendor[] | undefined;
  useProperties: () => DemoProperty[] | undefined;
  useVendorsPresent: (propertyId: string | undefined) => string[] | undefined;
  useListPaged: (args: {
    propertyId: string | undefined;
    vendorId: string | undefined;
    page: number;
    perPage: number;
  }) => DemoPagedBills | undefined;
};

export type BillDrawerComponent = ComponentType<{
  billId: string | null;
  onClose: () => void;
  onToast: (text: string) => void;
}>;

export function BillsView({
  source,
  Drawer,
  propertyId,
}: {
  source: BillsSource;
  Drawer: BillDrawerComponent;
  propertyId?: string;
}) {
  const { showToast } = useToast();
  const tb = useT("bills");
  const tCommon = useT("common");
  const tNav = useT("nav");
  const locale = useLocale();
  // The bill-editor drawer is local to this screen — it's the only place bills
  // are opened from.
  const [openBillId, setOpenBillId] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState<string>("all");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(0);

  // Reset to the first page whenever the filters change (render-time sync —
  // avoids a state-setting effect). Page size is included so resizing the page
  // jumps back to the start rather than landing on a now-empty page.
  const filterKey = `${propertyId ?? "all"}|${vendorId}|${perPage}`;
  const [prevFilter, setPrevFilter] = useState(filterKey);
  if (filterKey !== prevFilter) {
    setPrevFilter(filterKey);
    setPage(0);
  }

  const vendors = source.useVendors();
  const properties = source.useProperties();
  const vendorsPresent = source.useVendorsPresent(propertyId);
  const paged = source.useListPaged({
    propertyId,
    vendorId: vendorId === "all" ? undefined : vendorId,
    page,
    perPage,
  });

  // Tabs reflect vendors that actually have bills (for the current property),
  // so a vendor shows up as soon as a bill is filed under it.
  const vendorsHere = useMemo(() => {
    const ids = new Set(vendorsPresent ?? []);
    return (vendors ?? []).filter((v) => ids.has(v.id));
  }, [vendors, vendorsPresent]);

  const vendorById = useMemo(
    () => new Map((vendors ?? []).map((v) => [v.id, v])),
    [vendors],
  );
  const vendorName = (id: string | null) =>
    id ? (vendorById.get(id)?.displayName ?? "—") : tCommon.unrecognized;
  const propName = (id: string | null) =>
    (properties ?? []).find((p) => p.id === id)?.nickname ?? "—";

  const d = paged;
  const rows = d?.rows ?? [];
  const pageCount = d?.pageCount ?? 1;
  const safePage = d?.page ?? 0;

  return (
    <div className="fd-app-shell fd-app-page">
      <PageHeading
        title={tNav.bills}
        description={propertyId ? propName(propertyId) : tCommon.allProperties}
      />

      <div className="flex flex-wrap gap-1.5">
        <FilterPill
          label={tCommon.allVendors}
          active={vendorId === "all"}
          onClick={() => setVendorId("all")}
        />
        {vendorsHere.map((v) => (
          <FilterPill
            key={v.id}
            label={v.displayName}
            colorClass={vendorColorClass(v.color)}
            active={vendorId === v.id}
            onClick={() => setVendorId(v.id)}
          />
        ))}
      </div>

      <section
        className="fd-panel mt-4 overflow-hidden"
        aria-labelledby="ledger-heading"
      >
        <h2
          id="ledger-heading"
          className="px-4 py-3 font-display text-xl font-medium"
        >
          {tb.title}
        </h2>
        <div className="relative overflow-x-auto">
          <table className="fd-bill-table w-full table-fixed border-collapse">
            <thead className="bg-paper-tint">
              <tr>
                <th className="fd-th">{tb.thPeriod}</th>
                <th className="fd-th">{tb.thVendor}</th>
                {!propertyId && (
                  <th className="fd-th hidden sm:table-cell">
                    {tb.thProperty}
                  </th>
                )}
                <th className="fd-th text-right max-sm:pr-3">{tb.thAmount}</th>
                <th className="fd-th hidden text-right sm:table-cell">
                  {tb.thUsd}
                </th>
                <th className="fd-th hidden w-8 sm:table-cell">
                  <span className="sr-only">{tb.title}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const review = b.status === "needs_review";
                return (
                  <tr
                    key={b.id}
                    onClick={() => setOpenBillId(b.id)}
                    className={cn(
                      "cursor-pointer hover:bg-paper-tint/60",
                      review && "bg-accent-soft",
                    )}
                  >
                    <td
                      className={cn(
                        "fd-td",
                        review ? "text-accent-text" : "text-ink",
                      )}
                    >
                      <button
                        type="button"
                        className="text-left wrap-anywhere hover:underline focus-visible:underline"
                      >
                        {b.period
                          ? `${formatMonthShort(b.period, locale)} ${b.period.slice(0, 4)}`
                          : (b.fileName ?? "—")}
                      </button>
                    </td>
                    <td className="fd-td">
                      <span className="inline-flex items-center gap-[7px]">
                        {b.vendorId && vendorById.get(b.vendorId) && (
                          <span
                            className={cn(
                              "inline-block size-2 shrink-0",
                              vendorColorClass(
                                vendorById.get(b.vendorId)?.color,
                              ),
                            )}
                          />
                        )}
                        {vendorName(b.vendorId)}
                      </span>
                      {!propertyId && b.propertyId && (
                        <span className="mt-0.5 block font-prose text-[11px] text-muted sm:hidden">
                          {propName(b.propertyId)}
                        </span>
                      )}
                    </td>
                    {!propertyId && (
                      <td className="fd-td hidden text-muted sm:table-cell">
                        {propName(b.propertyId)}
                      </td>
                    )}
                    <td className="fd-td text-right font-mono max-sm:pr-3 max-sm:pr-3">
                      {review ? (
                        <Badge>{tCommon.needsReview}</Badge>
                      ) : (
                        <>
                          {formatARS(b.totalAmount)}
                          {b.usdAmount != null && (
                            <span className="mt-0.5 block text-[10px] text-muted sm:hidden">
                              {formatUSD(b.usdAmount)}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="fd-td hidden text-right font-mono text-muted sm:table-cell">
                      {review ? "—" : formatUSD(b.usdAmount)}
                    </td>
                    <td
                      aria-hidden="true"
                      className="fd-td hidden text-right text-muted sm:table-cell"
                    >
                      ›
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="fd-td text-center text-muted py-7">
                    {tb.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-micro uppercase tracking-[0.08em] text-muted">
              {interpolate(tb.summary, {
                total: d?.total ?? 0,
                page: safePage + 1,
                pages: pageCount,
              })}
            </span>
            <Select
              aria-label={tb.perPageAria}
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              className="py-1 text-xs"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {interpolate(tb.perPage, { n })}
                </option>
              ))}
            </Select>
          </div>
          {/* Prev/Next + a 5-page window. The labels collapse to bare arrows on mobile. */}
          <div className="flex gap-1 flex-wrap justify-end">
            <PageBtn
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
              aria-label={tb.prevAria}
            >
              ‹<span className="hidden md:inline">{tb.prev}</span>
            </PageBtn>
            {pageWindow(safePage, pageCount).map((item, idx) => (
              <PageNum
                key={typeof item === "number" ? item : `gap-${idx}`}
                item={item}
                active={item === safePage}
                onClick={setPage}
              />
            ))}
            <PageBtn
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage(safePage + 1)}
              aria-label={tb.nextAria}
            >
              <span className="hidden md:inline">{tb.next}</span>›
            </PageBtn>
          </div>
        </div>
      </section>

      <Drawer
        billId={openBillId}
        onClose={() => setOpenBillId(null)}
        onToast={showToast}
      />
    </div>
  );
}

// Condensed page list: always the first and last page, plus the current one
// and its immediate neighbours (5 numbers total), with "…" filling any gaps.
function pageWindow(current: number, count: number): (number | "…")[] {
  const range = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, i) => start + i);

  if (count <= 7) return range(0, count - 1);

  const last = count - 1;
  if (current <= 3) return [...range(0, 4), "…", last];
  if (current >= last - 3) return [0, "…", ...range(last - 4, last)];
  return [0, "…", current - 1, current, current + 1, "…", last];
}

const PAGENUM_BASE =
  "font-mono text-micro w-7 h-7 inline-flex items-center justify-center";

function PageNum({
  item,
  active,
  onClick,
}: {
  item: number | "…";
  active: boolean;
  onClick: (page: number) => void;
}) {
  if (item === "…") {
    return <span className={cn(PAGENUM_BASE, "text-muted")}>…</span>;
  }
  return (
    <button
      onClick={() => onClick(item)}
      className={cn(
        PAGENUM_BASE,
        "cursor-pointer border transition-colors",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line bg-transparent text-muted",
      )}
    >
      {item + 1}
    </button>
  );
}

function PageBtn({
  disabled,
  onClick,
  children,
  ...rest
}: {
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button size="sm" onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </Button>
  );
}
