import { describe, expect, it } from "vitest";

import { WHY_CHOOSE } from "@/features/marketing/content/atpl-pass-home";

describe("Why Choose Aviator Pass cards", () => {
  it("names instructors as EASA and FAA certified pilots", () => {
    const instructors = WHY_CHOOSE.features[0];
    expect(instructors?.title).toBe("EASA and FAA Certified Instructors");
    expect(instructors?.body).toMatch(/EASA and FAA certified instructors and pilots/i);
    expect(instructors?.body).not.toMatch(/strongest academic differentiator/i);
  });

  it("describes industry standards as an EASA approved syllabus", () => {
    const standards = WHY_CHOOSE.features.find((feature) =>
      /EASA Approved Syllabus|Industry Standards/i.test(feature.title),
    );
    expect(standards?.title).toBe("EASA Approved Syllabus");
    expect(standards?.body).toMatch(/Curriculum aligned with EASA theory requirements/i);
    expect(standards?.body).not.toMatch(/international theory requirements/i);
  });
});
