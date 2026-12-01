import { describe, expect, it } from "vitest";

import { siteStatic } from "@/config/site-static";
import { NAV_ITEMS } from "@/constants/navigation";
import { routes } from "@/constants/routes";
import { ABOUT, HERO, INSTRUCTORS } from "@/features/marketing/content/atpl-pass-home";
import { ATPL_FAQS, ATPL_LIVE_TRAINING } from "@/features/marketing/content/atpl-course-landing";
import { OFFICIAL_ATPL_SUBJECTS } from "@/services/marketing/atpl-subjects-seed";
import { ONLINE_COURSE_PROGRAMMES } from "@/features/marketing/content/online-courses";
import { DEFAULT_PLATFORM_SETTINGS } from "@/services/settings/defaults";

describe("final client review copy", () => {
  it("brands the platform as Aviator Pass", () => {
    expect(siteStatic.name).toBe("Aviator Pass");
    expect(siteStatic.shortName).toBe("AviatorPass");
    expect(HERO.primaryCta).toBe("Explore Online Courses");
    expect(ABOUT.whoWeAre).toMatch(/EASA and FAA certified instructors and pilots/i);
    expect(ABOUT.whoWeAre).toMatch(/aviation foundation courses/i);
    expect(ABOUT.whoWeAre).toMatch(/Private Pilot License \(PPL\)/);
    expect(ABOUT.whoWeAre).toMatch(/PPL and ATPL/);
    expect(ABOUT.whoWeAre).toMatch(/consultations/i);
    expect(ABOUT.whoWeAre).not.toMatch(/Instrumentation, General Navigation/);
    expect(ABOUT.whoWeAre).not.toMatch(/focused exclusively on Airline Transport Pilot License/i);
  });

  it("uses the approved contact and support mailboxes", () => {
    expect(siteStatic.contactEmail).toBe("info@aviatorpass.com");
    expect(siteStatic.supportEmail).toBe("support@aviatorpass.com");
  });

  it("lists the four academy locations", () => {
    expect([...siteStatic.locations]).toEqual(["Dubai", "Copenhagen", "Kuwait", "Qatar"]);
    expect(DEFAULT_PLATFORM_SETTINGS.general.primaryLocations).toEqual([
      "Dubai",
      "Copenhagen",
      "Kuwait",
      "Qatar",
    ]);
  });

  it("highlights EASA Certified Instructors and the official ATPL syllabus", () => {
    expect(INSTRUCTORS.title).toBe("EASA Certified Instructors");
    expect(OFFICIAL_ATPL_SUBJECTS).toHaveLength(16);
    expect(OFFICIAL_ATPL_SUBJECTS.some((s) => s.code === "090")).toBe(true);
    expect(OFFICIAL_ATPL_SUBJECTS.some((s) => s.title === "Dynamic Management")).toBe(true);
    expect(ATPL_LIVE_TRAINING.body).toMatch(/Recordings are not available to students/i);
    expect(ATPL_LIVE_TRAINING.body).toMatch(/quality assurance/i);
  });

  it("adds the Pilot100 teaching-platform FAQ", () => {
    const faq = ATPL_FAQS.find((item) => /Which platform will you teach me from/i.test(item.q));
    expect(faq?.a).toMatch(/Pilot100 ATPL Question Bank/);
    expect(faq?.a).toMatch(/exclusive discount/);
  });

  it("orders marketing nav About, Online Courses, Contact, Q&A", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "About",
      "Online Courses",
      "Contact",
      "Q&A",
    ]);
    expect(NAV_ITEMS.some((item) => item.label === "Instructors")).toBe(false);
    expect(NAV_ITEMS.find((item) => item.label === "Q&A")?.href).toBe(routes.qa);
    expect(NAV_ITEMS.some((item) => /private session/i.test(item.label))).toBe(false);
    const courses = NAV_ITEMS.find((item) => item.label === "Online Courses");
    expect(courses?.href).toBe(routes.onlineCourses);
    expect(courses?.children?.map((child) => [child.label, child.hint ?? "", child.href])).toEqual([
      ["ATPL Course", "Airline Transport Pilot License, Live", routes.atpl],
      ["Basics of Aviation", "Introduction to aviation", routes.onlineCoursesBasics],
      ["ELP Mock Exams Live", "English Language Proficiency, Live", routes.onlineCoursesElp],
      ["Private Pilot License", "PPL ground school", routes.onlineCoursesPpl],
    ]);
    expect(ONLINE_COURSE_PROGRAMMES.map((p) => p.title)).toEqual([
      "ATPL Course",
      "Basics of Aviation",
      "ELP Mock Exams Live",
      "Private Pilot License",
    ]);
  });
});
