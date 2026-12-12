import type { ReactNode } from "react";

/** A chart and its attribution read as a single paper surface. */
export function FigureFrame({
  attribution,
  children,
}: {
  attribution: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fd-panel">
      <div className="[&>.fd-card]:m-0 [&>.fd-card]:rounded-none [&>.fd-card]:border-0 [&>.fd-card]:bg-transparent [&>.fd-panel]:m-0 [&>.fd-panel]:rounded-none [&>.fd-panel]:border-0 [&>.fd-panel]:bg-transparent">
        {children}
      </div>
      {attribution}
    </div>
  );
}
