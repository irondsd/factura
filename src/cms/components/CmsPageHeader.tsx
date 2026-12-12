import Link from "next/link";
import { Button } from "@/components/ui";
import type { ReactNode } from "react";
import { CmsIcon } from "../icons";

// The top of an administration page: where it sits (back link and eyebrow),
// what it is, one paragraph on how it behaves, and room for the page's primary
// action on the right. Authors and locations share it so the two read as one
// family of screens.
export function CmsPageHeader({
  back,
  eyebrow,
  title,
  action,
  children,
}: {
  back: { href: string; label: string };
  eyebrow: string;
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <Link
        href={back.href}
        className="inline-flex items-center gap-2 font-prose text-xs text-muted no-underline transition-colors hover:text-accent"
      >
        <CmsIcon name="arrowLeft" size="sm" />
        {back.label}
      </Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="m-0 font-mono text-micro tracking-label-wide text-accent-text uppercase">
            {eyebrow}
          </p>
          <h1 className="fd-content-title mt-2 mb-0 break-words">{title}</h1>
        </div>
        {action}
      </div>
      {children && <p className="fd-lede mt-3 mb-0">{children}</p>}
    </>
  );
}

/** A one-line confirmation after a save that navigated here. */
export function CmsNotice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="mt-6 mb-0 border-l-2 border-ok py-2 pl-4 font-prose text-[13px] text-ink"
    >
      {children}
    </p>
  );
}

/** The accent link-button a list page offers for "new". */
export function CmsNewLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Button href={href} variant="solid">
      <CmsIcon name="add" size="sm" />
      {children}
    </Button>
  );
}
