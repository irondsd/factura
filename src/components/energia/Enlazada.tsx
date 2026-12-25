import { Fragment } from "react";

/** A dictionary sentence with some of its `{placeholders}` as links. */
export function Enlazada({
  texto,
  partes,
}: {
  texto: string;
  partes: Record<string, { texto: string; href?: string }>;
}) {
  return texto.split(/(\{\w+\})/).map((trozo, i) => {
    const parte = partes[trozo.slice(1, -1)];
    if (!parte || !trozo.startsWith("{")) {
      return <Fragment key={i}>{trozo}</Fragment>;
    }
    return parte.href ? (
      <a
        key={i}
        href={parte.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
      >
        {parte.texto}
      </a>
    ) : (
      <Fragment key={i}>{parte.texto}</Fragment>
    );
  });
}
