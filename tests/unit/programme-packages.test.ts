import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "@/constants/navigation";
import { routes } from "@/constants/routes";
import { ONLINE_COURSE_PROGRAMMES } from "@/features/marketing/content/online-courses";
import { getJourneyEnrollMarketing } from "@/lib/marketing/journey-enroll-marketing";
import {
  getProgrammePackageMarketing,
  parseProgrammePackageMode,
  PROGRAMME_PACKAGE_PAGES,
  PROGRAMME_PACKAGE_PRICING,
  programmePageForCourse,
} from "@/lib/marketing/programme-packages";
import { ensureCustomerJourneyProducts } from "@/services/journeys/customer-journey-catalog";
import { ensurePaymentsSeeded } from "@/services/payments/seed";

describe("one course page with Live and Recorded packages", () => {
  it("keeps Basics and PPL as single menu entries, not Live/Recorded duplicates", () => {
    const courses = NAV_ITEMS.find((item) => item.label === "Online Courses");
    const labels = courses?.children?.map((child) => child.label) ?? [];
    expect(labels).toEqual([
      "ATPL Course",
      "Basics of Aviation",
      "ELP Mock Exams Live",
      "Private Pilot License",
    ]);
    expect(labels.filter((label) => label === "Basics of Aviation")).toHaveLength(1);
    expect(labels.filter((label) => label === "Private Pilot License")).toHaveLength(1);
    expect(courses?.children?.some((child) => child.href.includes("mode="))).toBe(false);
  });

  it("shows both existing checkout SKUs on each programme page", () => {
    ensurePaymentsSeeded();
    ensureCustomerJourneyProducts();
    const basics = getProgrammePackageMarketing("basics", "KW");
    const ppl = getProgrammePackageMarketing("ppl", "AE");
    expect(basics.map((pkg) => pkg.sku)).toEqual(["BASICS-RECORDED", "BASICS-LIVE"]);
    expect(ppl.map((pkg) => pkg.sku)).toEqual(["PPL-RECORDED", "PPL-LIVE"]);
    expect(basics.every((pkg) => pkg.enrollHref.startsWith("/checkout"))).toBe(true);
    expect(ppl.every((pkg) => pkg.enrollHref.startsWith("/checkout"))).toBe(true);
    expect(getJourneyEnrollMarketing("BASICS-LIVE", "KW").enrollHref).toBe(basics[1]?.enrollHref);
    expect(PROGRAMME_PACKAGE_PRICING.title).toMatch(/Recorded or Live/i);
    expect(parseProgrammePackageMode("live")).toBe("live");
    expect(parseProgrammePackageMode("recorded")).toBe("recorded");
    expect(parseProgrammePackageMode("all")).toBeNull();
  });

  it("sends hub mode chips to in-page packages, not a second course URL", () => {
    const basics = ONLINE_COURSE_PROGRAMMES.find((programme) => programme.id === "basics");
    const ppl = ONLINE_COURSE_PROGRAMMES.find((programme) => programme.id === "ppl");
    expect(basics?.href).toBe(routes.onlineCoursesBasics);
    expect(ppl?.href).toBe(routes.onlineCoursesPpl);
    expect(basics?.modes.map((mode) => mode.href)).toEqual([
      `${routes.onlineCoursesBasics}#recorded`,
      `${routes.onlineCoursesBasics}#live`,
    ]);
    expect(ppl?.modes.map((mode) => mode.href)).toEqual([
      `${routes.onlineCoursesPpl}#recorded`,
      `${routes.onlineCoursesPpl}#live`,
    ]);
  });

  it("maps LMS live/recorded lanes back to the single programme page", () => {
    expect(programmePageForCourse({ code: "BASICS-REC-01" })?.href).toBe(
      `${routes.onlineCoursesBasics}?mode=recorded`,
    );
    expect(
      programmePageForCourse({
        code: "x",
        metadata: { journeySku: "PPL-LIVE" },
      })?.href,
    ).toBe(`${routes.onlineCoursesPpl}?mode=live`);
    expect(
      programmePageForCourse({
        title: "Basics of Aviation — Recorded",
        deliveryType: "recorded",
      })?.href,
    ).toBe(`${routes.onlineCoursesBasics}?mode=recorded`);
    expect(programmePageForCourse({ code: "ATPL-010" })).toBeNull();
    expect(PROGRAMME_PACKAGE_PAGES.basics.packages).toHaveLength(2);
    expect(PROGRAMME_PACKAGE_PAGES.ppl.packages).toHaveLength(2);
  });
});
