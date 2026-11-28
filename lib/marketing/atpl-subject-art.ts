const OFFICIAL_CODES = [
  "010",
  "021",
  "022",
  "031",
  "032",
  "033",
  "034",
  "040",
  "050",
  "061",
  "062",
  "070",
  "081",
  "082",
  "090",
] as const;

export type AtplSubjectArtCode = (typeof OFFICIAL_CODES)[number];

export const ATPL_SUBJECT_ART_CODES: readonly AtplSubjectArtCode[] = OFFICIAL_CODES;

export function atplSubjectArtKind(code?: string | null): AtplSubjectArtCode | "default" {
  const key = (code ?? "").trim();
  return (OFFICIAL_CODES as readonly string[]).includes(key)
    ? (key as AtplSubjectArtCode)
    : "default";
}
