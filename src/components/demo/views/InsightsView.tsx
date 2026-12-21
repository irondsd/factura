"use client";

import { useMemo, useState } from "react";
import { PageHeading } from "@/components/demo/PageHeading";
import { RangeControl } from "@/components/charts";
import { FilterPill } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { defaultWindow, type InsightsWindow, monthRange } from "@/lib/insights";
import { AllVendorsCharts } from "./insights/AllVendorsCharts";
import type { InsightsSource } from "./insights/shared";
import { SingleVendorCharts } from "./insights/SingleVendorCharts";

export type { InsightsSource } from "./insights/shared";

export function InsightsView({
  source,
  propertyId,
}: {
  source: InsightsSource;
  propertyId?: string;
}) {
  const tCommon = useT("common");
  const tInsights = useT("insights");
  const tNav = useT("nav");
  const [vendorId, setVendorId] = useState<string>("all");
  const [win, setWin] = useState<InsightsWindow>(defaultWindow);

  const series = source.useSeries(propertyId, win);
  const detail = source.useVendorDetail(propertyId, vendorId, win);

  const vendorsHere = series?.vendors ?? [];

  // The selectable span: earliest bill → now, widened to always contain the
  // current window (so presets that reach past the first bill still fit).
  const span = useMemo(() => {
    const lo =
      series?.bounds.earliest && series.bounds.earliest < win.from
        ? series.bounds.earliest
        : win.from;
    const hi = series?.bounds.latest ?? win.to;
    return monthRange(lo, hi < win.to ? win.to : hi);
  }, [series?.bounds.earliest, series?.bounds.latest, win.from, win.to]);

  return (
    <div className="fd-app-shell fd-app-page">
      <PageHeading
        title={tNav.insights}
        description={tInsights.title}
        action={<RangeControl span={span} value={win} onChange={setWin} />}
      />

      {/* vendor filter */}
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
            color={v.color}
            active={vendorId === v.id}
            onClick={() => setVendorId(v.id)}
          />
        ))}
      </div>

      {vendorId === "all" ? (
        <AllVendorsCharts data={series} />
      ) : (
        <SingleVendorCharts data={detail} />
      )}
    </div>
  );
}
