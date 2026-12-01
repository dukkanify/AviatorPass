import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  BASICS_PAGE,
  COURSE_DESCRIPTION_HEADINGS,
  PPL_PAGE,
} from "@/features/marketing/content/online-courses";
import { listSiteCopySnapshots } from "@/services/marketing/site-copy-service";

describe("course page descriptions", () => {
  it("exposes CMS slots for intro, audience, includes, and benefits", () => {
    const ppl = listSiteCopySnapshots().find((page) => page.id === "online-courses-ppl");
    const keys = ppl?.fields.map((field) => field.key) ?? [];
    expect(keys).toEqual(
      expect.arrayContaining(["intro", "whatIs", "whoFor", "includes", "benefits", "detailsDownload"]),
    );
    expect(BASICS_PAGE.benefits.toLowerCase()).toContain("personal use");
    expect(PPL_PAGE.whoFor.toLowerCase()).toContain("ppl");
  });

  it("renders the four description headings on programme course pages", () => {
    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/course-description-section.tsx"),
      "utf8",
    );
    expect(source).toContain("COURSE_DESCRIPTION_HEADINGS");
    expect(COURSE_DESCRIPTION_HEADINGS.whatIs).toBe("What is the course?");
    expect(COURSE_DESCRIPTION_HEADINGS.whoFor).toBe("Who should take this course?");
    expect(COURSE_DESCRIPTION_HEADINGS.includes).toBe("What does this course include?");
    expect(COURSE_DESCRIPTION_HEADINGS.benefits).toBe("What are the benefits?");

    const page = readFileSync(
      path.join(process.cwd(), "features/marketing/components/programme-course-page.tsx"),
      "utf8",
    );
    expect(page).toContain("CourseDescriptionSection");
  });
});
