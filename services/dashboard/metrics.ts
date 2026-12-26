/**
 * Dashboard metrics — live counts from auth, courses, classes, finance, and communication stores.
 */

import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import {
  countActiveSessions,
  countLiveUsersByRole,
  countLiveUsersByStatus,
  listAllUsers,
  listUsersByRole as listStoredUsersByRole,
  listStudentGrowthMonths,
} from "@/lib/data/auth-identity-store";
import { listActivityForActor, listRecentActivityLogs } from "@/lib/data/auth-activity-store";
import { findUserById, toUserProfile } from "@/services/auth/store";
import { ROLES, type Role } from "@/constants/roles";
import { ACCOUNT_STATUS } from "@/constants/account-status";
import { getCourseStats, getFastCourseStats } from "@/services/courses/course-service";
import { listStoredCourseSummaries } from "@/lib/data/lms-course-detail-store";
import { ensureCoursesSeeded } from "@/services/courses/seed";
import { listEnrollmentsForStudent, readCoursesDb } from "@/services/courses/store";
import { getClassStats, getPlatformClassCounts } from "@/services/classes/class-service";
import { listBlogPosts } from "@/services/communication/blog-service";
import { listModerationLogs } from "@/services/communication/moderation-service";
import { ensureClassesSeeded } from "@/services/classes/seed";
import { listParticipantsForUser, lookupAllLiveClasses } from "@/services/classes/store";
import type { SeriesPoint } from "@/components/dashboard/chart-types";
import type { CalendarEvent } from "@/components/dashboard/calendar-widget";
import type { ActivityItem } from "@/components/dashboard/recent-activity";
import { listWallets } from "@/services/payments/wallet-service";
import { getCalendarEventsForUser } from "@/services/classes/calendar-service";
import { getOverallProgress } from "@/services/learning/progress-service";
import { getFinanceDashboard } from "@/services/payments/report-service";
import { listOrdersByStatus } from "@/lib/data/lms-payment-ledger-store";
import { minorToMajor } from "@/services/payments/money";
import { listInstructorStudents } from "@/services/courses/instructor-students";
import { getCgiDashboardSnapshot } from "@/services/cgi/journey-service";
import {
  countExaminerMockExams,
  getStudentAssessmentStats,
} from "@/services/mock-exams/assessment-scores";
import { listCertificates } from "@/services/certificates/certificate-service";
import type { UserProfile } from "@/types";

export { ensureDemoUsersSeeded };

function emptyFinance() {
  return {
    monthlyRevenue: 0,
    pendingPayments: 0,
    monthlyGrowth: [] as Array<{ name: string; value: number }>,
    revenueByInstructor: [] as Array<{ available: number }>,
    currency: "KWD",
  };
}

function isLiveEmail(email: string | null | undefined): boolean {
  const value = (email ?? "").trim().toLowerCase();
  return Boolean(value) && !value.endsWith(".test");
}

/** Super Admin money cards follow live student orders, in minor units. */
function liveFinanceDashboard() {
  const finance = getFinanceDashboard();
  const paid = listOrdersByStatus("paid").filter((order) => isLiveEmail(order.studentEmail));
  const monthlyMap = new Map<string, number>();
  for (const order of paid) {
    const key = (order.paidAt ?? order.createdAt).slice(0, 7);
    monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + order.totalAmount);
  }
  const monthlyGrowth = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, value]) => ({ name, value }));
  const pendingPayments =
    listOrdersByStatus("pending").filter((order) => isLiveEmail(order.studentEmail)).length +
    listOrdersByStatus("failed").filter((order) => isLiveEmail(order.studentEmail)).length;
  return {
    ...finance,
    monthlyRevenue: monthlyGrowth.at(-1)?.value ?? 0,
    monthlyGrowth,
    pendingPayments,
  };
}

function buildPlatformOverview(
  finance:
    ReturnType<typeof getFinanceDashboard> | ReturnType<typeof emptyFinance> = emptyFinance(),
) {
  const students = countLiveUsersByRole(ROLES.STUDENT);
  const instructors = countLiveUsersByRole(ROLES.INSTRUCTOR);
  const admins = countLiveUsersByRole(ROLES.ADMIN) + countLiveUsersByRole(ROLES.SUPER_ADMIN);
  const courseStats = getFastCourseStats();
  const classCounts = getPlatformClassCounts();
  const growth =
    finance.monthlyGrowth.length > 1
      ? Math.round(
          ((finance.monthlyGrowth.at(-1)!.value - finance.monthlyGrowth.at(-2)!.value) /
            Math.max(1, finance.monthlyGrowth.at(-2)!.value)) *
            1000,
        ) / 10
      : 0;

  return {
    totalStudents: students,
    totalInstructors: instructors,
    totalAdmins: admins,
    totalUsers: students + instructors + admins,
    totalCourses: courseStats.totalCourses,
    publishedCourses: courseStats.publishedCourses,
    draftCourses: courseStats.draftCourses,
    activeCourseStudents: courseStats.activeStudents,
    activeClasses: classCounts.activeClasses,
    upcomingClasses: classCounts.upcomingClasses,
    cancelledClasses: classCounts.cancelledClasses,
    attendanceRate: 0,
    monthlyRevenue: finance.monthlyRevenue,
    instructorWalletBalance: finance.revenueByInstructor.reduce(
      (sum, row) => sum + row.available,
      0,
    ),
    pendingPayments: finance.pendingPayments,
    platformGrowth: growth,
    pendingApprovals: countLiveUsersByStatus(ACCOUNT_STATUS.PENDING),
    currency: "currency" in finance ? finance.currency : "KWD",
    communityReports: 0,
    blogActivity: 0,
    liveClasses: 0,
    activeSessions: countActiveSessions(),
  };
}

export function getPlatformOverviewCounts() {
  return buildPlatformOverview();
}

export function getPlatformOverview() {
  return buildPlatformOverview(liveFinanceDashboard());
}

export function getSuperAdminDashboardPayload() {
  const finance = liveFinanceDashboard();
  const journey = atplControlRoomCounts();
  return {
    journey,
    overview: buildPlatformOverview(finance),
    calendar: [],
    activity: getRecentActivityFeed(),
    charts: {
      growth: listStudentGrowthMonths(),
      revenue: (finance.monthlyGrowth.length
        ? finance.monthlyGrowth
        : [{ name: "Now", value: finance.monthlyRevenue }]
      ).map((point) => ({
        name: point.name,
        value: minorToMajor(point.value, finance.currency),
      })),
      enrollments: getEnrollmentSeries(),
      attendance: getAttendanceSeries(),
    },
  };
}

function atplControlRoomCounts() {
  const journey = getCgiDashboardSnapshot();
  const live = (email: string | null | undefined) => {
    if (!email) return false;
    return !email.trim().toLowerCase().endsWith(".test");
  };
  return {
    pendingInstructor: journey.pendingInstructorAssignments.filter((row) => live(row.email)).length,
    schedulingRequired: journey.schedulingRequired.filter((row) => live(row.studentEmail)).length,
    confirmedLectures: journey.confirmedFirstLectures.filter((row) => live(row.email)).length,
  };
}

export function getSuperAdminCountsPayload() {
  const journey = atplControlRoomCounts();
  return {
    journey,
    overview: getPlatformOverviewCounts(),
    calendar: [],
    activity: getRecentActivityFeed(),
    charts: {
      growth: listStudentGrowthMonths(),
      revenue: [],
      enrollments: getEnrollmentSeries(),
      attendance: getAttendanceSeries(),
    },
  };
}

export function getGrowthSeries(): SeriesPoint[] {
  return listStudentGrowthMonths();
}

export function getRevenueSeries(): SeriesPoint[] {
  const finance = getFinanceDashboard();
  return finance.monthlyGrowth.length
    ? finance.monthlyGrowth
    : [{ name: "Now", value: finance.monthlyRevenue }];
}

/**
 * Lightweight enrollment chart for role dashboards.
 * Avoids buildExecutiveAnalytics() — that path seeds every module and can take minutes.
 */
function courseCodeById(): Map<string, string> {
  const byId = new Map<string, string>();
  for (const course of listStoredCourseSummaries()) {
    if (course.code) byId.set(course.id, course.code);
  }
  if (byId.size > 0) return byId;
  for (const course of readCoursesDb().courses) {
    if (course.deletedAt || !course.code) continue;
    byId.set(course.id, course.code);
  }
  return byId;
}

export function getEnrollmentSeries(): SeriesPoint[] {
  const byId = courseCodeById();
  const live = new Set(
    listStoredUsersByRole(ROLES.STUDENT)
      .filter((user) => !user.email.trim().toLowerCase().endsWith(".test"))
      .map((user) => user.id),
  );
  const tallies = new Map<string, number>();
  for (const studentId of live) {
    for (const enrollment of listEnrollmentsForStudent(studentId)) {
      if (!["approved", "completed", "pending"].includes(enrollment.status)) continue;
      tallies.set(enrollment.courseId, (tallies.get(enrollment.courseId) ?? 0) + 1);
    }
  }
  const counts = [...tallies.entries()].map(([courseId, count]) => ({ courseId, count }));
  const top = counts
    .map((row) => ({
      name: byId.get(row.courseId) ?? row.courseId,
      value: row.count,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
  if (top.length) return top;

  const buckets = { PPL: 0, CPL: 0, ATPL: 0 };
  for (const row of counts) {
    const code = byId.get(row.courseId) ?? "";
    if (code.startsWith("ATPL")) buckets.ATPL += row.count;
    else if (code.startsWith("CPL")) buckets.CPL += row.count;
    else if (code.startsWith("PPL")) buckets.PPL += row.count;
  }
  return [
    { name: "PPL", value: buckets.PPL },
    { name: "CPL", value: buckets.CPL },
    { name: "ATPL", value: buckets.ATPL },
  ];
}

export function getAttendanceSeries(instructorId?: string, studentId?: string): SeriesPoint[] {
  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60_000;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const counts = new Map<string, number>();
  let allowed: Set<string> | null = null;
  if (studentId) {
    allowed = new Set(listParticipantsForUser(studentId).map((row) => row.liveClassId));
    if (!allowed.size) {
      return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => ({ name, value: 0 }));
    }
  }
  for (const cls of lookupAllLiveClasses()) {
    if (cls.deletedAt) continue;
    const start = Date.parse(cls.startsAt);
    if (!Number.isFinite(start) || start > now || start < weekAgo) continue;
    if (
      instructorId &&
      cls.instructorId !== instructorId &&
      cls.assistantInstructorId !== instructorId
    ) {
      continue;
    }
    if (allowed && !allowed.has(cls.id)) continue;
    const day = days[new Date(start).getDay()] ?? "Mon";
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => ({
    name,
    value: counts.get(name) ?? 0,
  }));
}

export function getEarningsSeries(): SeriesPoint[] {
  const finance = getFinanceDashboard();
  return finance.monthlyGrowth.map((p) => ({
    name: p.name,
    value: Math.round(p.value * 0.35),
  }));
}

export function getProgressBreakdown(studentUserId?: string | null): {
  name: string;
  value: number;
}[] {
  if (studentUserId) {
    const student = findUserById(studentUserId);
    if (student) {
      const overall = getOverallProgress(student.id);
      const completed = Math.max(0, Math.min(100, Math.round(overall.progressPercent)));
      const inProgress = Math.max(0, Math.min(100 - completed, 100 - completed));
      const notStarted = Math.max(0, 100 - completed - Math.round(inProgress * 0.5));
      const mid = Math.max(0, 100 - completed - notStarted);
      return [
        { name: "Completed", value: completed },
        { name: "In progress", value: mid },
        { name: "Not started", value: notStarted },
      ];
    }
  }
  return [
    { name: "Completed", value: 0 },
    { name: "In progress", value: 0 },
    { name: "Not started", value: 0 },
  ];
}

export function getDashboardCalendarEvents(user?: UserProfile | null): CalendarEvent[] {
  if (!user || user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ADMIN) {
    return [];
  }
  ensureClassesSeeded();
  if (user) {
    return getCalendarEventsForUser(user).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      time: e.time,
      type: e.type,
    }));
  }
  return [];
}

export function getRecentActivityFeed(actorUserId?: string | null): ActivityItem[] {
  const logs = actorUserId ? listActivityForActor(actorUserId) : listRecentActivityLogs(8);
  return logs.slice(0, 8).map((log) => ({
    id: log.id,
    title: log.action,
    description: [log.entityType, log.entityId?.slice(0, 8)].filter(Boolean).join(" · "),
    timestamp: log.createdAt,
    badge: log.action.split(".")[0],
  }));
}

export function listUsersByRole(
  role?: Role,
  options?: { page?: number; pageSize?: number; columns?: "profile" | "full" },
) {
  ensureDemoUsersSeeded();
  const users = (role ? listAllUsers().filter((u) => u.role === role) : listAllUsers())
    .slice()
    // Newest accounts first so fresh registrations appear at the top of the control panel.
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
  // Control-panel lists omit pageSize and need every matching account.
  // A silent cap of 200 hid older real students behind newer `.test` fixtures.
  if (!options?.pageSize) return users.map(toUserProfile);
  const pageSize = Math.min(200, Math.max(1, options.pageSize));
  const page = Math.max(1, options.page ?? 1);
  const start = (page - 1) * pageSize;
  return users.slice(start, start + pageSize).map(toUserProfile);
}

export function getInstructorOverview(instructorUserId?: string | null) {
  ensureCoursesSeeded();
  ensureClassesSeeded();
  const instructor = instructorUserId ? findUserById(instructorUserId) : null;
  if (
    !instructor ||
    (instructor.role !== ROLES.INSTRUCTOR && instructor.role !== ROLES.CHIEF_GROUND_INSTRUCTOR)
  ) {
    return {
      myCourses: 0,
      todaysClasses: 0,
      upcomingClasses: 0,
      students: 0,
      assignments: 0,
      quizzes: 0,
      earnings: 0,
      walletBalance: 0,
    };
  }
  const mine = listCoursesForMetrics({
    role: "instructor",
    instructorId: instructor.id,
  });
  const classStats = getClassStats(instructor.id);
  const students = listInstructorStudents(instructor.id).reduce((set, row) => {
    set.add(row.studentId);
    return set;
  }, new Set<string>()).size;
  return {
    myCourses: mine,
    todaysClasses: classStats.today,
    upcomingClasses: classStats.upcoming,
    students,
    assignments: 0,
    quizzes: countExaminerMockExams(instructor.id),
    earnings: listWallets().find((w) => w.instructorId === instructor.id)?.lifetimeEarned ?? 0,
    walletBalance:
      listWallets().find((w) => w.instructorId === instructor.id)?.availableBalance ?? 0,
  };
}

export function getStudentOverview(studentUserId?: string | null) {
  const student = studentUserId ? findUserById(studentUserId) : null;
  if (student && student.role !== ROLES.STUDENT) {
    return {
      currentCourses: 0,
      nextLiveClass: "None scheduled",
      progress: 0,
      certificates: 0,
      notifications: 0,
      assignments: 0,
      quizzes: 0,
      weeklyProgress: 0,
      attendance: 0,
      learningHours: 0,
    };
  }
  if (student) {
    const overall = getOverallProgress(student.id);
    const assessment = getStudentAssessmentStats(student.id);
    return {
      currentCourses: overall.activeCourses,
      nextLiveClass: "None scheduled",
      progress: Math.round(overall.progressPercent),
      certificates: listCertificates({ studentId: student.id, status: "issued" }).length,
      notifications: 0,
      assignments: 0,
      quizzes: assessment.attemptCount,
      weeklyProgress: Math.round(assessment.averageScore),
      attendance: 0,
      learningHours: overall.learningHours,
    };
  }
  // Never fall back to another student's demo profile — empty for this account only.
  return {
    currentCourses: 0,
    nextLiveClass: "None scheduled",
    progress: 0,
    certificates: 0,
    notifications: 0,
    assignments: 0,
    quizzes: 0,
    weeklyProgress: 0,
    attendance: 0,
    learningHours: 0,
  };
}

function listCoursesForMetrics(opts: {
  role: "instructor" | "student";
  instructorId?: string | null;
}): number {
  const db = readCoursesDb();
  const users = listAllUsers();
  if (opts.role === "instructor") {
    const instructor =
      (opts.instructorId ? findUserById(opts.instructorId) : null) ??
      users.find((u) => u.role === ROLES.INSTRUCTOR);
    if (!instructor) return 0;
    const ids = new Set(
      db.instructors.filter((i) => i.userId === instructor.id).map((i) => i.courseId),
    );
    for (const course of db.courses) {
      if (!course.deletedAt && course.primaryInstructorId === instructor.id) {
        ids.add(course.id);
      }
    }
    return db.courses.filter((c) => !c.deletedAt && ids.has(c.id)).length;
  }
  const student = users.find((u) => u.role === ROLES.STUDENT && u.status === ACCOUNT_STATUS.ACTIVE);
  if (!student) return 0;
  return listEnrollmentsForStudent(student.id).filter((e) =>
    ["approved", "completed", "pending"].includes(e.status),
  ).length;
}

export function getAdminDashboardPayload(user?: UserProfile | null) {
  return {
    journey: atplControlRoomCounts(),
    overview: getAdminOverview(),
    growth: getGrowthSeries(),
    enrollments: getEnrollmentSeries(),
    activity: getRecentActivityFeed(),
    calendar: getDashboardCalendarEvents(user),
  };
}

function countLiveRole(role: Role): number {
  return listStoredUsersByRole(role).filter(
    (user) => !user.email.trim().toLowerCase().endsWith(".test"),
  ).length;
}

function countLivePending(): number {
  return [ROLES.STUDENT, ROLES.INSTRUCTOR, ROLES.ADMIN].reduce(
    (total, role) =>
      total +
      listStoredUsersByRole(role).filter(
        (user) =>
          user.status === ACCOUNT_STATUS.PENDING &&
          !user.email.trim().toLowerCase().endsWith(".test"),
      ).length,
    0,
  );
}

export function getAdminOverview() {
  const courseStats = getCourseStats();
  const classes = getClassStats();

  return {
    students: countLiveRole(ROLES.STUDENT),
    instructors: countLiveRole(ROLES.INSTRUCTOR),
    courses: courseStats.totalCourses,
    liveClasses: classes.liveNow,
    pendingApprovals: countLivePending(),
    communityReports: listModerationLogs(100).length,
    blogActivity: listBlogPosts({ status: "published" }).length,
  };
}
