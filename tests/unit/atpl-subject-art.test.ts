import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ATPL_COMPLETE_PACKAGE_SUBJECTS } from "@/constants/atpl-complete-package";
import { atplSubjectArtKind } from "@/lib/marketing/atpl-subject-art";

describe("ATPL subject art", () => {
  it("gives every official package subject its own mark", () => {
    const kinds = ATPL_COMPLETE_PACKAGE_SUBJECTS.map((subject) => atplSubjectArtKind(subject.code));
    expect(kinds).toHaveLength(13);
    expect(new Set(kinds).size).toBe(13);
    expect(kinds.every((kind) => kind !== "default")).toBe(true);
  });

  it("falls back for unknown codes without breaking the grid", () => {
    expect(atplSubjectArtKind("")).toBe("default");
    expect(atplSubjectArtKind("999")).toBe("default");
  });

  it("renders subject art on the public grid when no CMS photo is set", () => {
    const cover = readFileSync(
      path.join(process.cwd(), "components/media/atpl-subject-cover.tsx"),
      "utf8",
    );
    const grid = readFileSync(
      path.join(process.cwd(), "features/marketing/components/atpl-subject-grid.tsx"),
      "utf8",
    );
    expect(cover).toContain("AtplSubjectArt");
    expect(grid).toContain("AtplSubjectCover");
    expect(grid).toContain("subject.code");
  });
});
