"use client";

import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/lib/cn";

// Use the browser's modal focus management, including returning focus to the
// ledger when the drawer unmounts. A keyed panel resets scroll for each bill.
export function BillDrawerShell({
  openKey,
  ...props
}: PanelProps & { openKey: string | null }) {
  return openKey ? <Panel key={openKey} {...props} /> : null;
}

type PanelProps = {
  onClose: () => void;
  children: (close: () => void) => ReactNode;
};

function Panel({ onClose, children }: PanelProps) {
  const nav = useT("nav");
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const finishClose = useEffectEvent(onClose);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => finishClose(), 240);
    return () => window.clearTimeout(timer);
  }, [closing]);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
    };
  }, []);

  function close() {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    setClosing(true);
  }

  return (
    <dialog
      ref={dialog}
      aria-label={nav.bills}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent open:flex open:justify-end"
    >
      <div
        onClick={close}
        className={cn(
          "absolute inset-0 bg-ink/30 motion-safe:transition-opacity duration-[240ms]",
          closing ? "opacity-0" : "opacity-100",
        )}
      />
      <div
        tabIndex={-1}
        className={cn(
          "relative focus-visible:outline-accent-text focus-visible:-outline-offset-2 h-full w-[min(460px,94vw)] overflow-y-auto overscroll-contain rounded-l-panel border-l border-line bg-card shadow-pop motion-safe:transition-transform duration-[240ms] motion-safe:starting:translate-x-full",
          closing && "translate-x-full",
        )}
      >
        {children(close)}
      </div>
    </dialog>
  );
}
