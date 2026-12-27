"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only an article with a gallery downloads the viewer. See
// `content-system/components/boundaries.test.ts`.

export type { GalleryImage } from "./GaleriaViewerImpl";

export const GaleriaViewer = dynamic(() =>
  import("./GaleriaViewerImpl").then((mod) => mod.GaleriaViewer),
);
