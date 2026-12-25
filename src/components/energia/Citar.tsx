"use client";

import { useState } from "react";

/** The citation, with a button that copies it. */
export function Citar({
  texto,
  copiar,
  copiado,
}: {
  texto: string;
  copiar: string;
  copiado: string;
}) {
  const [hecho, setHecho] = useState(false);
  return (
    <div className="fd-card flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
      <p className="m-0 min-w-0 flex-1 basis-[320px] font-prose text-[13.5px] leading-[1.6] break-words text-ink">
        {texto}
      </p>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(texto);
            setHecho(true);
            window.setTimeout(() => setHecho(false), 2000);
          } catch {
            // Refused by the browser: the text is right there to select.
          }
        }}
        className="min-h-9 rounded-md border border-line px-3 font-prose text-xs text-ink transition-colors hover:border-accent hover:text-accent-text"
      >
        <span aria-live="polite">{hecho ? copiado : copiar}</span>
      </button>
    </div>
  );
}
