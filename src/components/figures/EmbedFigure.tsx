import type { ReactNode } from "react";
import { FigureFrame } from "./FigureFrame";
import { EmbedFigureControls } from "./EmbedFigureControls";

export function EmbedFigure({
  sourceHref,
  section,
  componentName,
  componentProps,
  title,
  children,
}: {
  sourceHref: string;
  section: "estadisticas" | "investigaciones";
  componentName: string;
  componentProps: Record<string, unknown>;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="my-7" data-embed-figure={componentName}>
      <FigureFrame
        attribution={
          <EmbedFigureControls
            sourceHref={sourceHref}
            section={section}
            componentName={componentName}
            componentProps={componentProps}
            title={title}
          />
        }
      >
        {children}
      </FigureFrame>
    </div>
  );
}
