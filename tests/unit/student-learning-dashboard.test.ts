import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { STUDENT_NAV } from "@/constants/dashboard-nav";
import {
  STUDENT_LEARNING_NAV_GROUPS,
  STUDENT_LEARNING_NAV_ITEMS,
  studentNavCoversAllRoutes,
} from "@/constants/student-learning-nav";
import {
  academicGpa,
  clampPercent,
  computeXp,
  countdownLabel,
  dailyMotivationQuote,
  estimatedCompletion,
  firstNameOf,
  greetingForHour,
  nextFlightMilestone,
  pilotLevelFromXp,
  weatherForCountry,
  weekDays,
  isLiveWindow,
  formatDashboardEventTime,
} from "@/features/learning/components/student-dashboard/student-dashboard-utils";

const root = process.cwd();

describe("student learning navigation", () => {
  it("shows only the approved ATPL student journey", () => {
    expect(studentNavCoversAllRoutes()).toBe(true);
    const grouped = new Set(STUDENT_LEARNING_NAV_ITEMS.map((item) => item.href));
    expect(grouped.has("/student/mock-exams")).toBe(true);
    expect(grouped.has("/student/ai")).toBe(true);
    for (const href of ["/student/bookings", "/student/checkout", "/student/community"]) {
      expect(grouped.has(href)).toBe(false);
      expect(STUDENT_NAV.some((item) => item.href === href)).toBe(true);
    }
  });

  it("groups the primary learning destinations", () => {
    const main = STUDENT_LEARNING_NAV_GROUPS.find((group) => group.id === "main");
    const learning = STUDENT_LEARNING_NAV_GROUPS.find((group) => group.id === "learning");
    expect(main?.items.map((item) => item.href)).toEqual(["/student/dashboard"]);
    expect(learning?.items.map((item) => item.href)).toEqual([
      "/student/courses",
      "/online-courses",
      "/student/schedule",
      "/student/mock-exams",
      "/student/ai",
    ]);
    expect(learning?.items.find((item) => item.href === "/online-courses")?.label).toBe(
      "Browse all courses",
    );
  });
});

describe("student dashboard copy helpers", () => {
  it("greets by time of day", () => {
    expect(greetingForHour(8)).toBe("Good Morning");
    expect(greetingForHour(14)).toBe("Good Afternoon");
    expect(greetingForHour(20)).toBe("Good Evening");
  });

  it("formats progress and first names for the hero", () => {
    expect(firstNameOf("Omar Khalil")).toBe("Omar");
    expect(clampPercent(146)).toBe(100);
    expect(clampPercent(-4)).toBe(0);
    expect(estimatedCompletion(100)).toBe("Course complete");
  });

  it("builds a Sunday-first week and live countdown", () => {
    const days = weekDays(new Date("2026-09-07T10:00:00"));
    expect(days).toHaveLength(7);
    expect(new Date(days[0]!.key).getDay()).toBe(0);
    expect(countdownLabel("2026-09-07T10:45:00.000Z", Date.parse("2026-09-07T10:00:00.000Z"))).toBe(
      "45m",
    );
    expect(isLiveWindow("2026-09-07T10:00:00.000Z", Date.parse("2026-09-07T10:05:00.000Z"))).toBe(
      true,
    );
    expect(isLiveWindow("2026-09-23T18:00:00.000Z", Date.parse("2026-09-18T10:00:00.000Z"))).toBe(
      false,
    );
    expect(
      formatDashboardEventTime("2026-09-23T18:00:00.000Z", Date.parse("2026-09-18T10:00:00.000Z")),
    ).toMatch(/23 Sep/);
  });

  it("derives pilot level, weather, and motivation from learning progress", () => {
    expect(
      pilotLevelFromXp(
        computeXp({
          completedLessons: 4,
          learningHours: 8,
          certificates: 1,
          progressPercent: 40,
        }),
      ).name,
    ).toBeTruthy();
    expect(weatherForCountry("AE").city).toBe("Dubai");
    expect(dailyMotivationQuote(new Date("2026-09-08T10:00:00"))).toContain(" ");
    expect(nextFlightMilestone(10)).toContain("Principles");
    expect(academicGpa(80, 10)).toBeGreaterThan(3);
  });
});

describe("student dashboard isolation", () => {
  it("does not mount students in the admin RoleShell", () => {
    const layout = readFileSync(resolve(root, "app/(student)/layout.tsx"), "utf8");
    expect(layout).toContain("StudentLearningShell");
    expect(layout).not.toContain("RoleShell");
    expect(layout).not.toContain("STUDENT_NAV");
  });

  it("does not reuse admin dashboard widgets on the student home", () => {
    const view = readFileSync(
      resolve(root, "features/learning/components/student-dashboard/student-dashboard-view.tsx"),
      "utf8",
    );
    expect(view).not.toContain("@/components/dashboard");
    expect(view).toContain("Continue Learning");
    expect(view).toContain("today-learning-title");
    expect(view).toContain("Upcoming Live Session");
    expect(view).toContain("Need Help?");
    expect(view).toContain("Recent Activity");
    expect(view).toContain("Achievements");
    expect(view).toContain("ACTION_LABELS.browseCourses");
    expect(view).toContain('href="/online-courses"');
    expect(view).toContain("Join Live Session");
    expect(view).toContain('href="/student/schedule"');
    expect(view).not.toContain('href="/student/calendar"');
    expect(view).not.toContain('todayItems.find((item) => item.type === "live_class") ?? liveItem');
    expect(view).toContain("ACTION_LABELS.viewTimetable");
    expect(view).toContain("/api/learning/atpl-schedule");
    expect(view).toContain("widgetsPromise");
    expect(view.indexOf("widgetsPromise")).toBeLessThan(view.indexOf("setLoading(false)"));
    expect(view).toContain("First lecture");
    expect(view).toContain("firstLectureLiveClassId");
    expect(view).toContain("confirmedFirstLectureAt");
    expect(view).toContain("ATPL_PENDING_INSTRUCTOR_ASSIGNMENT");
    expect(view).toContain("instructorAssignmentStatus");
    expect(view).toContain("firstLectureSubjectTitle");
    expect(view).toContain("ATPL_COMPLETE_PACKAGE_NAME");
    expect(view).toContain("nextSubjectTitle");
    expect(view).toContain("ATPL_PACKAGE_FIRST_LECTURE_TITLE");
    expect(view).toContain("Waiting for TKI 1 to confirm your first lecture.");
    expect(view).toContain("Your instructor sets this date after the current lecture.");
  });

  it("does not block the overview API on first-lecture hydrate", () => {
    const route = readFileSync(resolve(root, "app/api/learning/dashboard/route.ts"), "utf8");
    const schedule = readFileSync(resolve(root, "app/api/learning/atpl-schedule/route.ts"), "utf8");
    expect(route).not.toContain("ensureConfirmedFirstLectureOnTimetable");
    expect(route).toContain("getLearningDashboard");
    expect(schedule).toContain("ensureConfirmedFirstLectureOnTimetable");
  });

  it("gives the student shell a collapsible sidebar and profile menu", () => {
    const shell = readFileSync(
      resolve(root, "components/layout/student-learning-shell.tsx"),
      "utf8",
    );
    expect(shell).toContain("data-collapsed");
    expect(shell).toContain("ThemeToggle");
    expect(shell).toContain("Open profile menu");
    expect(shell).toContain("NotificationBell");
  });
});
