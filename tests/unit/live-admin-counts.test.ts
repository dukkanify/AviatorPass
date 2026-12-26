import { describe, expect, it } from "vitest";

import {
  countLiveUsersByRole,
  countUsersByRole,
  listUsersByRole as listStoredUsersByRole,
} from "@/lib/data/auth-identity-store";
import { ROLES } from "@/constants/roles";
import { getFastCourseStats } from "@/services/courses/course-service";
import {
  getEnrollmentSeries,
  getSuperAdminDashboardPayload,
  listUsersByRole,
} from "@/services/dashboard/metrics";
import { formatMinor } from "@/services/payments/money";

describe("live admin counts", () => {
  it("returns every student when the control panel omits pageSize", () => {
    const stored = listStoredUsersByRole(ROLES.STUDENT);
    const all = listUsersByRole(ROLES.STUDENT);
    const capped = listUsersByRole(ROLES.STUDENT, { page: 1, pageSize: 200 });
    expect(all.length).toBe(stored.length);
    expect(capped.length).toBe(Math.min(200, stored.length));
    expect(all.some((user) => user.email === "student@aviatorpass.com")).toBe(true);
  });

  it("counts live students and courses for the Super Admin dashboard", () => {
    expect(countLiveUsersByRole(ROLES.STUDENT)).toBeLessThan(countUsersByRole(ROLES.STUDENT));
    expect(countLiveUsersByRole(ROLES.STUDENT)).toBeGreaterThan(0);
    expect(getFastCourseStats().totalCourses).toBeGreaterThan(0);

    const payload = getSuperAdminDashboardPayload();
    expect(payload.overview.totalStudents).toBe(countLiveUsersByRole(ROLES.STUDENT));
    expect(payload.overview.totalCourses).toBe(getFastCourseStats().totalCourses);
    expect(payload.overview.currency).toBeTruthy();
    expect(formatMinor(payload.overview.monthlyRevenue, payload.overview.currency)).toMatch(
      /KWD|AED|USD/,
    );
  });

  it("labels enrollment bars with course codes", () => {
    const series = getEnrollmentSeries();
    expect(series.length).toBeGreaterThan(0);
    expect(series.every((point) => point.name !== "course")).toBe(true);
    expect(series.some((point) => /ATPL|PPL|BASICS|CPL/.test(point.name))).toBe(true);
    expect(series.every((point) => point.value <= countLiveUsersByRole(ROLES.STUDENT))).toBe(true);
  });
});
