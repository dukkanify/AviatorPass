import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ATPL_DESCRIPTION } from "@/features/marketing/content/atpl-course-landing";
import {
  BASICS_PAGE,
  COURSE_DESCRIPTION_HEADINGS,
  ELP_PAGE,
  PPL_PAGE,
} from "@/features/marketing/content/online-courses";
import { listSiteCopySnapshots } from "@/services/marketing/site-copy-service";

describe("course page descriptions", () => {
  it("exposes CMS slots for intro, audience, includes, and benefits", () => {
    const ppl = listSiteCopySnapshots().find((page) => page.id === "online-courses-ppl");
    const keys = ppl?.fields.map((field) => field.key) ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "intro",
        "detailsKicker",
        "detailsTitle",
        "whatIs",
        "whoFor",
        "includes",
        "benefits",
        "detailsDownload",
      ]),
    );
    const atpl = listSiteCopySnapshots().find((page) => page.id === "atpl");
    expect(atpl?.fields.map((field) => field.key) ?? []).toEqual(
      expect.arrayContaining(["whatIs", "whoFor", "includes", "benefits", "detailsDownload"]),
    );
    expect(BASICS_PAGE.whoFor.toLowerCase()).toContain("not sure whether aviation is your career");
    expect(BASICS_PAGE.benefits.toLowerCase()).toContain("personal use");
    expect(PPL_PAGE.whoFor.toLowerCase()).toContain("ppl");
    expect(ATPL_DESCRIPTION.benefits.toLowerCase()).toContain("competency-based");
    expect(ELP_PAGE.whatIs.toLowerCase()).toContain("all aviators must take it");
    expect(ELP_PAGE.whoFor.toLowerCase()).toContain("upcoming elp test");
  });

  it("renders the four description headings on programme and ATPL pages", () => {
    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/course-description-section.tsx"),
      "utf8",
    );
    expect(source).toContain("COURSE_DESCRIPTION_HEADINGS");
    expect(source).toContain("CopyBlocks");
    expect(COURSE_DESCRIPTION_HEADINGS.whatIs).toBe("What is the course?");
    expect(COURSE_DESCRIPTION_HEADINGS.whoFor).toBe("Who should take this course?");
    expect(COURSE_DESCRIPTION_HEADINGS.includes).toBe("What does this course include?");
    expect(COURSE_DESCRIPTION_HEADINGS.benefits).toBe("What are the benefits?");

    const page = readFileSync(
      path.join(process.cwd(), "features/marketing/components/programme-course-page.tsx"),
      "utf8",
    );
    expect(page).toContain("CourseDescriptionSection");
    const atpl = readFileSync(
      path.join(process.cwd(), "features/marketing/components/atpl-program-page.tsx"),
      "utf8",
    );
    expect(atpl).toContain("CourseDescriptionSection");
  });
});
