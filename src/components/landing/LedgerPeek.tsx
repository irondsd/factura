import { interpolate, type Dictionary, type Locale } from "@/i18n/config";
import type { demoOverview } from "@/lib/demo/fixtures";
import { formatMoney, formatMonth, formatMonthShort } from "@/lib/format";
import { cn } from "@/lib/cn";

type Overview = ReturnType<typeof demoOverview>;

type Props = {
  overview: Overview;
  locale: Locale;
  t: Dictionary;
};

export function LedgerSummary({ overview, locale, t }: Props) {
  const series = overview.byCurrency.ARS.series.slice(-6);
  const ceiling = Math.max(...series.map((entry) => entry.total), 1);
  const received = overview.awaiting.filter((bill) => bill.received);
  const billsIn = interpolate(t.overview.billsIn, {
    in: overview.billsIn,
    expected: overview.billsExpected,
  });

  return (
    <figure className="min-w-0 rounded-[20px] border border-line bg-paper-stage px-3 pt-4 sm:px-6 sm:pt-6 lg:px-9 lg:pt-8 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:15px_15px]">
      <div className="fd-panel overflow-hidden shadow-receipt">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
          <span className="font-display text-xl leading-none font-semibold">
            {overview.property.nickname}
          </span>
          <span className="font-mono text-xs text-ink-secondary">
            {formatMonth(overview.month, locale)}
          </span>
        </div>
        <div className="px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div>
              <p className="mb-1 font-mono text-xs text-ink-secondary">
                {t.peek.monthTotal}
              </p>
              <p className="font-display text-[clamp(2rem,4vw,3rem)] leading-none font-semibold tracking-[-0.04em]">
                {formatMoney(overview.thisMonthTotal, "ARS")}
              </p>
            </div>
            <span className="rounded bg-paper-tint px-2 py-1 font-mono text-micro text-ink-secondary">
              {billsIn}
            </span>
          </div>

          <ul
            aria-label={t.peek.totalSpend}
            className="mt-5 mb-3 grid list-none grid-cols-6 gap-2 p-0 sm:gap-3"
          >
            {series.map(({ month, total }, i) => (
              <li
                key={month}
                className="flex min-w-0 flex-col gap-1 text-center font-mono text-micro text-ink-secondary"
              >
                <span aria-hidden="true" className="flex h-[74px] items-end">
                  <span
                    className={cn(
                      "w-full rounded-t",
                      i === series.length - 1 ? "bg-accent" : "bg-line",
                    )}
                    style={{ height: `${(total / ceiling) * 96}%` }}
                  />
                </span>
                <span aria-hidden="true">
                  {formatMonthShort(month, locale)}
                </span>
                <span className="sr-only">
                  {formatMonth(month, locale)}: {formatMoney(total, "ARS")}
                </span>
              </li>
            ))}
          </ul>

          <table
            aria-label={t.bills.title}
            className="w-full border-collapse font-prose text-[13px]"
          >
            <thead className="text-left text-ink-secondary">
              <tr className="border-t border-line">
                <th scope="col" className="py-1.5 font-medium">
                  {t.bills.thVendor}
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  {t.bills.thAmount}
                </th>
              </tr>
            </thead>
            <tbody>
              {received.map((bill) => (
                <tr key={bill.accountId} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-normal">
                    {bill.vendor.displayName}
                  </th>
                  <td className="py-1.5 text-right font-mono">
                    {formatMoney(bill.amount, "ARS")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <figcaption className="py-2.5 text-center font-mono text-micro text-ink-secondary">
        {t.peek.sample}
      </figcaption>
    </figure>
  );
}

export function LedgerPeek({ overview, locale, t }: Props) {
  const { series, share } = overview.byCurrency.ARS;
  const ceiling = Math.max(...series.map((entry) => entry.total), 1);
  const vendorsById = new Map(
    overview.vendors.map((vendor) => [vendor.id, vendor]),
  );
  const total = share.reduce((sum, entry) => sum + entry.value, 0);
  const stops = [];
  let offset = 0;
  for (const entry of share) {
    const end = offset + (entry.value / total) * 100;
    stops.push(`${vendorsById.get(entry.vendorId)?.color} ${offset}% ${end}%`);
    offset = end;
  }

  return (
    <div className="fd-panel grid gap-6 p-4 sm:p-6 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
      <figure className="min-w-0">
        <figcaption>
          <h3 className="font-display text-xl font-semibold">
            {t.peek.totalSpend}
          </h3>
          <p className="font-prose text-sm text-ink-secondary">
            {t.peek.stackedByVendor} · ARS
          </p>
        </figcaption>
        <ul className="mt-4 grid list-none grid-cols-6 gap-x-2.5 gap-y-3 p-0 sm:grid-cols-12 sm:gap-x-1.5">
          {series.map(({ month, total, byVendor }) => (
            <li
              key={month}
              className="min-w-0 text-center font-mono text-micro text-ink-secondary"
            >
              <span
                aria-hidden="true"
                className="flex h-16 items-end border-b border-line sm:h-28"
              >
                <span
                  className="flex w-full flex-col-reverse overflow-hidden rounded-t-sm"
                  style={{ height: `${(total / ceiling) * 100}%` }}
                >
                  {overview.vendors.map((vendor) => (
                    <span
                      key={vendor.id}
                      style={{
                        flexGrow: byVendor[vendor.id] ?? 0,
                        background: vendor.color,
                      }}
                    />
                  ))}
                </span>
              </span>
              <span aria-hidden="true">{formatMonthShort(month, locale)}</span>
              <span className="sr-only">
                {formatMonth(month, locale)}: {formatMoney(total, "ARS")}
              </span>
            </li>
          ))}
        </ul>
      </figure>
      <figure className="min-w-0 border-t border-line pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
        <figcaption className="mb-4">
          <h3 className="font-display text-xl font-semibold">
            {t.peek.whereMoneyGoes}
          </h3>
          <p className="font-prose text-sm text-ink-secondary">
            {t.peek.completedMonths}
          </p>
        </figcaption>
        <div className="flex flex-wrap items-center gap-4">
          <div
            aria-hidden="true"
            className="grid size-24 shrink-0 place-items-center rounded-full sm:size-28"
            style={{ background: `conic-gradient(${stops.join(", ")})` }}
          >
            <span className="grid size-16 place-items-center rounded-full bg-card font-mono text-sm">
              ARS
            </span>
          </div>
          <ul className="m-0 grid flex-1 list-none gap-2 p-0 font-prose text-sm">
            {share.map(({ vendorId, value }) => {
              const vendor = vendorsById.get(vendorId)!;
              return (
                <li key={vendorId} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: vendor.color }}
                  />
                  <span>{vendor.displayName}</span>
                  <span className="ml-auto font-mono text-xs">
                    {Math.round((value / total) * 100)}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </figure>
    </div>
  );
}
