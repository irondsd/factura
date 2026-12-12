import type { ReactNode } from "react";

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
      <div className="min-w-0">
        <h1 className="fd-content-title">{title}</h1>
        {description && (
          <p className="mt-1.5 font-prose text-sm text-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
