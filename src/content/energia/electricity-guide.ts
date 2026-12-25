import type { ContentSummary } from "@/content-system/types";
import { fold } from "@/content-system/validation/text";

// Guide categories describe the task (e.g. reading a bill), not the service.
// Vendor metadata covers guides titled only with the distributor's name.
const electricityVendors = new Set([
  "cpe",
  "dpe",
  "dpec",
  "ec sapem",
  "edea",
  "edelap",
  "edelar",
  "edemsa",
  "edenor",
  "edersa",
  "edesa",
  "edesal",
  "edese",
  "edesur",
  "edet",
  "ejesa",
  "emsa",
  "naturgy san juan",
  "enersa",
  "epe",
  "epec",
  "epen",
  "refsa",
  "secheep",
  "servicoop",
  "spse",
]);

export function isElectricityGuide({
  title,
  metadata,
}: Pick<ContentSummary, "title" | "metadata">): boolean {
  return (
    electricityVendors.has(fold(metadata.vendor?.trim() ?? "")) ||
    [title, ...metadata.keywords].some((text) =>
      /\b(?:luz|electricidad|electric[ao]s?|kwh)\b/.test(fold(text)),
    )
  );
}
