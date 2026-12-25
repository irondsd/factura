"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import styles from "./atlas-cta.module.css";

export function AtlasCtaLink({
  href,
  size,
  placement,
  className,
  children,
}: {
  href: string;
  size: "large" | "medium";
  placement: "homepage" | "statistics" | "guide" | "provider";
  className?: string;
  children: ReactNode;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const link = linkRef.current;
    if (!link) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        link.dataset.entered = "";
        posthog.capture("atlas_cta_viewed", { size, placement });
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(link);
    return () => observer.disconnect();
  }, [size, placement]);

  function filterMap(event: PointerEvent<HTMLAnchorElement>) {
    const source =
      event.pointerType === "mouse" && event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-atlas-legend]")?.dataset
            .atlasLegend
        : undefined;
    const link = event.currentTarget;
    if (link.dataset.activeSource === source) return;
    if (source) link.dataset.activeSource = source;
    else delete link.dataset.activeSource;
  }

  return (
    <Link
      ref={linkRef}
      href={href}
      prefetch={false}
      className={`${styles.card} ${className ?? ""}`}
      data-atlas-cta={size}
      data-placement={placement}
      onPointerOver={size === "large" ? filterMap : undefined}
      onPointerLeave={
        size === "large"
          ? (event) => {
              delete event.currentTarget.dataset.activeSource;
            }
          : undefined
      }
      onClick={() => posthog.capture("atlas_cta_clicked", { size, placement })}
      onAuxClick={(event) => {
        if (event.button === 1)
          posthog.capture("atlas_cta_clicked", { size, placement });
      }}
    >
      {children}
    </Link>
  );
}
