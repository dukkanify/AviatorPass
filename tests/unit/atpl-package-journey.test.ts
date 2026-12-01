import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import {
  ATPL_COMPLETE_PACKAGE_SUBJECTS,
  ATPL_PACKAGE_CONFIRMED_NOTICE,
  ATPL_PACKAGE_JOINING_TERMS,
  ATPL_PACKAGE_SKU_FIVE,
  ATPL_PACKAGE_SKU_FULL,
  ATPL_PACKAGE_SKU_SINGLE,
  atplPackageJoiningTermsForSku,
  ATPL_PACKAGE_LECTURE_TITLE,
  ATPL_PACKAGE_LMS_COURSE_CODES,
  ATPL_PACKAGE_MIN_NOTICE_HOURS,
  ATPL_PACKAGE_NEXT_SUBJECT_NOTICE,
  ATPL_PACKAGE_SUBJECT_COMPLETED_NOTICE,
  ATPL_PACKAGE_OPENING_SUBJECT_CODE,
  ATPL_PACKAGE_OPENING_SUBJECT_TITLE,
  ATPL_PACKAGE_TKI_NOTICE,
  atplPackageLectureLessonId,
  atplPackageScheduleIssue,
  formatAtplLectureTitle,
  formatLocalDateInput,
  validAtplPackageSchedule,
} from "@/constants/atpl-complete-package";
import { ACTION_LABELS } from "@/constants/programme-terms";
import { ROLES } from "@/constants/roles";
import { listAtplPackageReviewSubjects } from "@/services/marketing/atpl-package-review";
import {
  listPublicAtplSubjects,
  updateAtplLandingSubject,
} from "@/services/marketing/atpl-subjects-service";
import { resetAtplMarketingDbForTests } from "@/services/marketing/atpl-subjects-store";
import { ensureCoursesSeeded } from "@/services/courses/seed";
import { writeCoursesDb } from "@/services/courses/store";
import { listStudentEnrollments } from "@/services/courses/enrollment-service";
import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { readAuthDb } from "@/services/auth/store";
import { ensurePaymentsSeeded } from "@/services/payments/seed";
import { getWelcomeByOrderId, payGuestCheckout } from "@/services/payments/purchase-first-service";
import {
  confirmAtplPackageSchedule,
  completeAtplPackageSubject,
  ensureConfirmedFirstLectureOnTimetable,
  getAtplPackageProduct,
  getCgiDashboardSnapshot,
  getJourneySettings,
  getStudentAtplPackageSchedule,
  listAssignedFirstLectures,
  listAtplCourses,
  listAtplStudents,
  listStudentSubjectPlan,
  ensureStudentSubjectPlan,
  openNextAtplPackageSubject,
} from "@/services/cgi/journey-service";
import { writeCgiDb } from "@/services/cgi/store";
import { getLiveClass } from "@/services/classes/class-service";
import { writeClassesDb } from "@/services/classes/store";
import {
  getScheduleOverview,
  listScheduleSessions,
} from "@/services/schedule/dynamic-schedule-service";
import { guestCheckoutSchema } from "@/utils/validation";

const CLIENT_TITLES = [
  "Instrumentation",
  "General Navigation",
  "Radio Navigation",
  "Meteorology",
  "Human Performance and Limitations",
  "Aircraft General Knowledge",
  "Air Law",
  "Flight Planning and Monitoring",
  "Performance",
  "Operational Procedures",
  "Principles of Flight",
  "Mass and Balance",
  "Communications",
];

function uniqueLectureSlot(offsetDays: number, hour: number) {
  const when = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  when.setHours(hour, 0, 0, 0);
  return {
    studyStartDate: formatLocalDateInput(when),
    lectureTime: `${String(hour).padStart(2, "0")}:00`,
  };
}

function cancelLeftoverAtplSubjectLectures() {
  writeClassesDb((db) => {
    const prefix = `${ATPL_PACKAGE_LECTURE_TITLE} ·`;
    for (const row of db.classes) {
      if (!row.title.startsWith(prefix)) continue;
      row.status = "cancelled";
      row.cancelledAt = new Date().toISOString();
    }
  });
}

describe("ATPL Complete Package journey", () => {
  beforeEach(() => {
    resetAtplMarketingDbForTests();
    cancelLeftoverAtplSubjectLectures();
  });

  it("reviews the client's 13 subjects in the agreed order", () => {
    expect(ATPL_COMPLETE_PACKAGE_SUBJECTS).toHaveLength(13);
    expect(ATPL_COMPLETE_PACKAGE_SUBJECTS.map((s) => s.title)).toEqual(CLIENT_TITLES);
    const review = listAtplPackageReviewSubjects();
    expect(review).toHaveLength(13);
    expect(review.map((s) => s.title)).toEqual(CLIENT_TITLES);
    expect(review.every((s) => s.shortDescription.trim().length > 0)).toBe(true);
    expect(review.map((s) => s.title)).not.toContain("Dynamic Management");
    expect(listPublicAtplSubjects()).toHaveLength(13);
  });

  it("keeps hidden CMS extras off the package review without dropping a required subject", async () => {
    const airLaw = listPublicAtplSubjects().find((s) => s.code === "010");
    expect(airLaw).toBeTruthy();
    await updateAtplLandingSubject({
      id: airLaw!.id,
      patch: { visible: false },
    });
    expect(listPublicAtplSubjects().some((s) => s.code === "010")).toBe(false);
    expect(
      listAtplPackageReviewSubjects().some((s) => s.code === "010" && s.title === "Air Law"),
    ).toBe(true);
  });

  it("requires a first lecture at least 72 hours ahead", () => {
    const tooSoon = new Date(Date.now() + 24 * 60 * 60 * 1000);
    expect(atplPackageScheduleIssue(formatLocalDateInput(tooSoon), "10:00")).toMatch(/72 hours/);
    const ok = validAtplPackageSchedule();
    expect(atplPackageScheduleIssue(ok.studyStartDate, ok.firstLectureTime)).toBeNull();
    expect(ATPL_PACKAGE_MIN_NOTICE_HOURS).toBe(72);
    expect(ATPL_PACKAGE_TKI_NOTICE).toMatch(/TKI 1/);
    expect(ATPL_PACKAGE_JOINING_TERMS.length).toBeGreaterThanOrEqual(4);
    expect(atplPackageJoiningTermsForSku(ATPL_PACKAGE_SKU_FULL)[0]).toContain("13");
    expect(atplPackageJoiningTermsForSku(ATPL_PACKAGE_SKU_FIVE)[0]).toContain("5");
    expect(atplPackageJoiningTermsForSku(ATPL_PACKAGE_SKU_SINGLE)[0]).toContain("1");
    expect(atplPackageJoiningTermsForSku(ATPL_PACKAGE_SKU_FIVE).slice(1)).toEqual([
      ...ATPL_PACKAGE_JOINING_TERMS.slice(1),
    ]);
  });

  it("rejects guest checkout payloads without a valid package schedule", () => {
    const base = {
      firstName: "Lina",
      lastName: "Pilot",
      email: "lina.schedule@aviatorpass.test",
      phone: "+96550001111",
      country: "KW",
    };
    expect(guestCheckoutSchema.safeParse(base).success).toBe(false);
    expect(
      guestCheckoutSchema.safeParse({
        acceptJoiningTerms: true,
        ...base,
        studyStartDate: formatLocalDateInput(new Date()),
        firstLectureTime: "09:00",
      }).success,
    ).toBe(false);
    expect(
      guestCheckoutSchema.safeParse({
        ...base,
        ...validAtplPackageSchedule(),
        acceptJoiningTerms: true,
      }).success,
    ).toBe(true);
    expect(
      guestCheckoutSchema.safeParse({
        ...base,
        ...validAtplPackageSchedule(),
        acceptJoiningTerms: false,
      }).success,
    ).toBe(false);
  });

  it("stores the requested start on the paid order and welcome snapshot", async () => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    ensurePaymentsSeeded();
    const schedule = validAtplPackageSchedule();
    const result = await payGuestCheckout({
      acceptJoiningTerms: true,
      firstName: "Huda",
      lastName: "Farid",
      email: `package.schedule.${Date.now()}@aviatorpass.test`,
      phone: "+96550007777",
      country: "KW",
      billingName: "Huda Farid",
      billingAddress: "Kuwait City",
      ...schedule,
      methodBrand: "card",
      paymentToken: "tok_4242",
      idempotencyKey: `package-schedule-${Date.now()}`,
    });
    expect(result.order.status).toBe("paid");
    expect(result.order.metadata.studyStartDate).toBe(schedule.studyStartDate);
    expect(result.order.metadata.firstLectureTime).toBe(schedule.firstLectureTime);
    expect(result.order.metadata.scheduleProvisional).toBe(true);
    expect(result.order.metadata.requestedStudyStartDate).toBe(schedule.studyStartDate);
    expect(result.order.metadata.requestedFirstLectureTime).toBe(schedule.firstLectureTime);
    expect(String(result.order.metadata.scheduleNotice)).toMatch(/TKI 1/);
    const welcome = getWelcomeByOrderId(result.order.id);
    expect(welcome?.studyStartDate).toBe(schedule.studyStartDate);
    expect(welcome?.firstLectureTime).toBe(schedule.firstLectureTime);
    const cgiStudent = listAtplStudents().find((s) => s.email === result.order.studentEmail);
    expect(cgiStudent?.requestedStudyStartDate).toBe(schedule.studyStartDate);
    expect(cgiStudent?.requestedFirstLectureTime).toBe(schedule.firstLectureTime);
    expect(cgiStudent?.scheduleProvisional).toBe(true);
    expect(cgiStudent?.requestedFirstLectureLabel).toBeTruthy();
    expect(result.order.metadata.instructorAssignmentStatus).toBe("pending");
    expect(cgiStudent?.instructorAssignmentStatus).toBe("pending");
    expect(cgiStudent?.instructorAssignmentLabel).toBe("Pending Instructor Assignment");
    expect(welcome?.instructorAssignmentStatus).toBe("pending");
  });

  it("keeps checkout on the guest form so the schedule is collected before Stripe", () => {
    const checkoutPage = readFileSync(
      path.join(process.cwd(), "app/(marketing)/checkout/page.tsx"),
      "utf8",
    );
    expect(checkoutPage).toContain("GuestCheckoutView");
    expect(checkoutPage).not.toContain("startHostedCheckout");
    expect(checkoutPage).not.toContain("StripeCheckoutRedirect");

    const checkoutView = readFileSync(
      path.join(process.cwd(), "features/payments/components/guest-checkout-view.tsx"),
      "utf8",
    );
    expect(checkoutView).toContain("studyStartDate");
    expect(checkoutView).toContain("firstLectureTime");
    expect(checkoutView).toContain("Time for the first lecture (UTC)");
    expect(checkoutView).toContain("ATPL_PACKAGE_TKI_NOTICE");
    expect(checkoutView).toContain("Before You Enrol");
    expect(checkoutView).toContain("atplPackageJoiningTermsForSku");
    expect(checkoutView).toContain("acceptJoiningTerms");
    expect(checkoutView).toContain("countryOptionLabel");
    expect(checkoutView).toContain("applyCountryDialCode");

    const program = readFileSync(
      path.join(process.cwd(), "features/marketing/components/atpl-program-page.tsx"),
      "utf8",
    );
    expect(program).toContain("joining-terms");
    expect(program).toContain("ATPL_PACKAGE_JOINING_TERMS");
    expect(program).toContain("ACTION_LABELS.chooseThisPackage");
    expect(ACTION_LABELS.chooseThisPackage).toBe("Choose this package");
    expect(ACTION_LABELS.chooseAtplPackage).toBe("Choose ATPL Complete Package");

    const homepage = readFileSync(
      path.join(process.cwd(), "features/marketing/components/atpl-pass-homepage.tsx"),
      "utf8",
    );
    expect(homepage).not.toContain("hero-cta-secondary");
    expect(homepage).not.toContain("hero.secondaryCta");

    const atplPage = readFileSync(
      path.join(process.cwd(), "app/(marketing)/atpl/page.tsx"),
      "utf8",
    );
    expect(atplPage).toContain("listAtplPackageReviewSubjects");
    expect(listAtplPackageReviewSubjects()).toHaveLength(13);
  });

  it("seeds all 13 package subjects in the LMS and opens with Instrumentation", () => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    ensurePaymentsSeeded();
    writeCgiDb((db) => {
      db.settings.defaultFirstSubjectCourseId = null;
    });
    const courses = listAtplCourses();
    expect(courses.map((course) => course.code)).toEqual([...ATPL_PACKAGE_LMS_COURSE_CODES]);
    expect(courses[0]?.code).toBe(`ATPL-${ATPL_PACKAGE_OPENING_SUBJECT_CODE}`);
    expect(courses[0]?.subjectCode).toBe(ATPL_PACKAGE_OPENING_SUBJECT_CODE);
    const product = getAtplPackageProduct();
    expect(product?.metadata.courseIds).toHaveLength(13);
    expect(new Set(product?.metadata.courseIds as string[]).size).toBe(13);
  });

  it("heals CGI default and existing plans onto Instrumentation", async () => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    ensurePaymentsSeeded();
    const opening = listAtplCourses().find(
      (course) => course.code === `ATPL-${ATPL_PACKAGE_OPENING_SUBJECT_CODE}`,
    )!;
    const generalNav = listAtplCourses().find((course) => course.code === "ATPL-061")!;
    expect(opening?.id).toBeTruthy();
    expect(generalNav?.id).toBeTruthy();
    writeCgiDb((db) => {
      db.settings.defaultFirstSubjectCourseId = generalNav.id;
      db.settings.openingDefaultHealedAt = null;
    });
    const settings = getJourneySettings();
    expect(settings.defaultFirstSubjectCourseId).toBe(opening.id);
    expect(settings.openingDefaultHealedAt).toBeTruthy();
    expect(getCgiDashboardSnapshot().defaultFirstSubjectCourseId).toBe(opening.id);

    const paid = await payGuestCheckout({
      acceptJoiningTerms: true,
      firstName: "Maha",
      lastName: "Saleh",
      email: `tki.opening.${Date.now()}@aviatorpass.test`,
      phone: "+96550005555",
      country: "KW",
      billingName: "Maha Saleh",
      billingAddress: "Kuwait City",
      ...validAtplPackageSchedule(),
      methodBrand: "card",
      paymentToken: "tok_4242",
      idempotencyKey: `tki-opening-${Date.now()}`,
    });
    const student = listAtplStudents().find((s) => s.email === paid.order.studentEmail);
    expect(student?.studentId).toBeTruthy();
    const seeded = ensureStudentSubjectPlan(student!.studentId, student!.studentId);
    expect(seeded[0]?.courseId).toBe(opening.id);
    expect(seeded[0]?.status).toBe("available");

    writeCgiDb((db) => {
      for (const row of db.subjectAssignments) {
        if (row.studentId !== student!.studentId) continue;
        if (row.courseId === opening.id) {
          row.sortOrder = 3;
          row.status = "locked";
          row.unlockedAt = null;
        }
        if (row.courseId === generalNav.id) {
          row.sortOrder = 1;
          row.status = "available";
          row.unlockedAt = row.unlockedAt ?? new Date().toISOString();
        }
      }
    });
    const healed = ensureStudentSubjectPlan(student!.studentId, student!.studentId);
    expect(healed[0]?.courseId).toBe(opening.id);
    expect(healed[0]?.status).toBe("available");
  });

  it("heals a paid student onto all 13 official subjects", async () => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    ensurePaymentsSeeded();
    const paid = await payGuestCheckout({
      acceptJoiningTerms: true,
      firstName: "Noura",
      lastName: "Saleh",
      email: `package.heal.${Date.now()}@aviatorpass.test`,
      phone: "+96550006666",
      country: "KW",
      billingName: "Noura Saleh",
      billingAddress: "Kuwait City",
      ...validAtplPackageSchedule(),
      methodBrand: "card",
      paymentToken: "tok_4242",
      idempotencyKey: `package-heal-${Date.now()}`,
    });
    const student = listAtplStudents().find((s) => s.email === paid.order.studentEmail);
    expect(student?.studentId).toBeTruthy();
    const studentId = student!.studentId;
    const keep = listAtplCourses()
      .slice(0, 5)
      .map((course) => course.id);
    writeCoursesDb((db) => {
      db.enrollments = db.enrollments.filter(
        (row) => row.studentId !== studentId || keep.includes(row.courseId),
      );
    });
    writeCgiDb((db) => {
      db.subjectAssignments = db.subjectAssignments.filter((row) => row.studentId !== studentId);
      db.subjectAssignments.push(
        ...keep.slice(0, 4).map((courseId, index) => ({
          id: `heal-plan-${index}`,
          studentId,
          courseId,
          subjectCode: `ATPL-${index}`,
          sortOrder: index + 1,
          status: index === 0 ? ("available" as const) : ("locked" as const),
          assignedInstructorId: null,
          unlockedAt: index === 0 ? new Date().toISOString() : null,
          completedAt: null,
          notes: "partial plan",
          assignedById: studentId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
      );
    });
    expect(listStudentEnrollments(studentId).length).toBeLessThan(13);
    expect(listStudentSubjectPlan(studentId)).toHaveLength(4);

    const healed = await ensureConfirmedFirstLectureOnTimetable(
      studentId,
      paid.order.studentEmail!,
    );
    expect(healed.packageOwned).toBe(true);
    expect(healed.subjects).toHaveLength(13);
    expect(healed.subjects.map((subject) => subject.title)).toEqual(CLIENT_TITLES);
    expect(healed.subjects[0]?.opening).toBe(true);
    expect(healed.subjects[0]?.title).toBe(ATPL_PACKAGE_OPENING_SUBJECT_TITLE);
    expect(listStudentSubjectPlan(studentId)).toHaveLength(13);
    expect(
      listStudentEnrollments(studentId).filter(
        (row) => !["dropped", "rejected"].includes(row.status),
      ),
    ).toHaveLength(13);
  });

  it(
    "lets TKI 1 confirm the requested first lecture or a different time",
    { timeout: 300_000 },
    async () => {
      ensureDemoUsersSeeded();
      ensureCoursesSeeded();
      ensurePaymentsSeeded();
      writeCgiDb((db) => {
        db.settings.defaultFirstSubjectCourseId = null;
      });
      const cgi = readAuthDb().users.find((u) => u.role === ROLES.CHIEF_GROUND_INSTRUCTOR)!;
      const requested = validAtplPackageSchedule();
      const paid = await payGuestCheckout({
        acceptJoiningTerms: true,
        firstName: "Rami",
        lastName: "Nasser",
        email: `tki.confirm.${Date.now()}@aviatorpass.test`,
        phone: "+96550008888",
        country: "KW",
        billingName: "Rami Nasser",
        billingAddress: "Kuwait City",
        ...requested,
        methodBrand: "card",
        paymentToken: "tok_4242",
        idempotencyKey: `tki-confirm-${Date.now()}`,
      });
      const student = listAtplStudents().find((s) => s.email === paid.order.studentEmail);
      expect(student?.studentId).toBeTruthy();
      expect(
        getCgiDashboardSnapshot().pendingFirstLectures.some(
          (s) => s.email === paid.order.studentEmail,
        ),
      ).toBe(true);

      const confirmed = await confirmAtplPackageSchedule({
        studentId: student!.studentId,
        actorId: cgi.id,
      });
      expect(confirmed.scheduleProvisional).toBe(false);
      expect(confirmed.confirmedStudyStartDate).toBe(requested.studyStartDate);
      expect(confirmed.confirmedFirstLectureTime).toBe(requested.firstLectureTime);
      expect(confirmed.scheduleNotice).toBe(ATPL_PACKAGE_CONFIRMED_NOTICE);
      expect(confirmed.firstLectureLiveClassId).toBeTruthy();
      expect(confirmed.firstLectureOnTimetable).toBe(true);
      expect(confirmed.confirmedFirstLectureAt).toBeTruthy();
      expect(confirmed.firstLectureSubjectCode).toBe(ATPL_PACKAGE_OPENING_SUBJECT_CODE);
      expect(confirmed.firstLectureSubjectTitle).toBe(ATPL_PACKAGE_OPENING_SUBJECT_TITLE);
      const booked = listScheduleSessions({
        userId: student!.studentId,
        role: ROLES.STUDENT,
        from: new Date().toISOString(),
      });
      expect(booked.some((session) => session.id === confirmed.firstLectureLiveClassId)).toBe(true);
      expect(
        booked.find((session) => session.id === confirmed.firstLectureLiveClassId)?.title,
      ).toContain(ATPL_PACKAGE_OPENING_SUBJECT_TITLE);

      const missingId = confirmed.firstLectureLiveClassId!;
      writeClassesDb((db) => {
        db.classes = db.classes.filter((row) => row.id !== missingId);
        db.participants = db.participants.filter((row) => row.liveClassId !== missingId);
      });
      expect(
        listScheduleSessions({
          userId: student!.studentId,
          role: ROLES.STUDENT,
          from: new Date().toISOString(),
        }).some((session) => session.id === missingId),
      ).toBe(false);
      const restored = await ensureConfirmedFirstLectureOnTimetable(
        student!.studentId,
        paid.order.studentEmail!,
      );
      expect(restored.firstLectureOnTimetable).toBe(true);
      expect(restored.firstLectureLiveClassId).toBeTruthy();
      expect(
        listScheduleSessions({
          userId: student!.studentId,
          role: ROLES.STUDENT,
          from: new Date().toISOString(),
        }).some((session) => session.id === restored.firstLectureLiveClassId),
      ).toBe(true);

      const restoredId = restored.firstLectureLiveClassId!;
      writeClassesDb((db) => {
        db.participants = db.participants.filter(
          (row) => !(row.liveClassId === restoredId && row.userId === student!.studentId),
        );
      });
      const reenrolled = await ensureConfirmedFirstLectureOnTimetable(
        student!.studentId,
        paid.order.studentEmail!,
      );
      expect(reenrolled.firstLectureOnTimetable).toBe(true);
      expect(
        listScheduleSessions({
          userId: student!.studentId,
          role: ROLES.STUDENT,
          from: new Date().toISOString(),
        }).some((session) => session.id === reenrolled.firstLectureLiveClassId),
      ).toBe(true);
      expect(
        getCgiDashboardSnapshot().pendingFirstLectures.some(
          (s) => s.email === paid.order.studentEmail,
        ),
      ).toBe(false);
      expect(
        getStudentAtplPackageSchedule(student!.studentId, paid.order.studentEmail!).orderId,
      ).toBe(paid.order.id);

      const later = validAtplPackageSchedule();
      const paidAgain = await payGuestCheckout({
        acceptJoiningTerms: true,
        firstName: "Sara",
        lastName: "Hadi",
        email: `tki.replace.${Date.now()}@aviatorpass.test`,
        phone: "+96550009999",
        country: "KW",
        billingName: "Sara Hadi",
        billingAddress: "Kuwait City",
        ...later,
        methodBrand: "card",
        paymentToken: "tok_4242",
        idempotencyKey: `tki-replace-${Date.now()}`,
      });
      const studentTwo = listAtplStudents().find((s) => s.email === paidAgain.order.studentEmail)!;
      const newDate = formatLocalDateInput(new Date(Date.now() + 10 * 24 * 60 * 60 * 1000));
      const replaced = await confirmAtplPackageSchedule({
        studentId: studentTwo.studentId,
        actorId: cgi.id,
        studyStartDate: newDate,
        firstLectureTime: "19:30",
      });
      expect(replaced.requestedStudyStartDate).toBe(later.studyStartDate);
      expect(replaced.requestedFirstLectureTime).toBe(later.firstLectureTime);
      expect(replaced.confirmedStudyStartDate).toBe(newDate);
      expect(replaced.confirmedFirstLectureTime).toBe("19:30");
      expect(replaced.scheduleProvisional).toBe(false);
      expect(replaced.firstLectureLiveClassId).toBeTruthy();
      const replacedSessions = listScheduleSessions({
        userId: studentTwo.studentId,
        role: ROLES.STUDENT,
        from: new Date().toISOString(),
      });
      expect(
        replacedSessions.some((session) => session.id === replaced.firstLectureLiveClassId),
      ).toBe(true);
      const live = getLiveClass(reenrolled.firstLectureLiveClassId!);
      expect(live?.instructorId).toBeTruthy();
      expect(
        listAssignedFirstLectures({ instructorId: live!.instructorId }).some(
          (row) =>
            row.studentId === student!.studentId &&
            row.onTimetable &&
            row.subjectTitle === ATPL_PACKAGE_OPENING_SUBJECT_TITLE,
        ),
      ).toBe(true);
      const instructorOverview = getScheduleOverview({
        userId: live!.instructorId,
        role: ROLES.INSTRUCTOR,
      });
      expect(
        instructorOverview.firstLectures.some((row) => row.studentId === student!.studentId),
      ).toBe(true);
      expect(
        instructorOverview.upcoming.some(
          (session) => session.id === reenrolled.firstLectureLiveClassId,
        ),
      ).toBe(true);
    },
  );

  it("keeps TKI 1 confirmation on the CGI console and student surfaces", () => {
    const cgiRoute = readFileSync(path.join(process.cwd(), "app/api/cgi/route.ts"), "utf8");
    const cgiView = readFileSync(
      path.join(process.cwd(), "features/cgi/components/cgi-console-view.tsx"),
      "utf8",
    );
    const dash = readFileSync(
      path.join(
        process.cwd(),
        "features/learning/components/student-dashboard/student-dashboard-view.tsx",
      ),
      "utf8",
    );
    const scheduleHub = readFileSync(
      path.join(process.cwd(), "features/schedule/components/schedule-hub-view.tsx"),
      "utf8",
    );
    expect(cgiRoute).toContain("confirm_first_lecture");
    expect(cgiView).toContain("confirm_first_lecture");
    expect(cgiView).toContain("ACTION_LABELS.confirmRequestedFirstLecture");
    expect(cgiView).toContain("books the first lecture");
    expect(ACTION_LABELS.confirmRequestedFirstLecture).toBe("Confirm requested time");
    expect(ACTION_LABELS.confirmDifferentFirstLecture).toBe("Confirm a different time");
    expect(dash).toContain("/api/learning/atpl-schedule");
    expect(dash).toContain("First lecture");
    expect(dash).toContain("confirmedFirstLectureAt");
    expect(scheduleHub).toContain("/api/learning/atpl-schedule");
    expect(scheduleHub).toContain("ATPL_PACKAGE_FIRST_LECTURE_TITLE");
    expect(scheduleHub).toContain("First lectures assigned by TKI 1");
    const instructorDash = readFileSync(
      path.join(process.cwd(), "features/dashboard/instructor-dashboard-view.tsx"),
      "utf8",
    );
    expect(instructorDash).toContain("assigned to you by TKI 1");
    expect(instructorDash).toContain("Teach now");
    expect(instructorDash).toContain("Mark subject complete");
    expect(instructorDash).toContain("/instructor/schedule");
    expect(cgiView).toContain("Pending Instructor Assignment");
    expect(cgiView).toContain("Confirmed first lectures");
    expect(cgiView).toContain("Instrumentation");
    expect(cgiView).toContain("always opens with Instrumentation");
    expect(dash).toContain("ATPL_PENDING_INSTRUCTOR_ASSIGNMENT");
    expect(dash).toContain("ACTION_LABELS.instructorAssignmentStep");
    expect(dash).toContain("ACTION_LABELS.stepIncomplete");
    expect(dash).toContain("instructorAssignmentStatus");
    expect(dash).toContain("firstLectureSubjectTitle");
    expect(dash).toContain("atplSchedule.subjects");
    expect(dash).toContain("Your instructor sets this date after the current lecture.");
    expect(scheduleHub).toContain("atplSchedule.subjects");
    expect(getCgiDashboardSnapshot()).toHaveProperty("confirmedFirstLectures");
    expect(getCgiDashboardSnapshot()).toHaveProperty("pendingInstructorAssignments");
  });

  it("lets TKI 1 open General Navigation and book that lecture after Instrumentation", async () => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    ensurePaymentsSeeded();
    writeCgiDb((db) => {
      db.settings.defaultFirstSubjectCourseId = null;
    });
    const cgi = readAuthDb().users.find((u) => u.role === ROLES.CHIEF_GROUND_INSTRUCTOR)!;
    const requested = validAtplPackageSchedule();
    const paid = await payGuestCheckout({
      acceptJoiningTerms: true,
      firstName: "Nour",
      lastName: "Salem",
      email: `tki.next.${Date.now()}@aviatorpass.test`,
      phone: "+96550006666",
      country: "KW",
      billingName: "Nour Salem",
      billingAddress: "Kuwait City",
      ...requested,
      methodBrand: "card",
      paymentToken: "tok_4242",
      idempotencyKey: `tki-next-${Date.now()}`,
    });
    const student = listAtplStudents().find((s) => s.email === paid.order.studentEmail);
    expect(student?.studentId).toBeTruthy();

    await expect(
      openNextAtplPackageSubject({
        studentId: student!.studentId,
        actorId: cgi.id,
        studyStartDate: requested.studyStartDate,
        lectureTime: "16:00",
      }),
    ).rejects.toThrow(/Confirm the first lecture/);

    const confirmed = await confirmAtplPackageSchedule({
      studentId: student!.studentId,
      actorId: cgi.id,
    });
    expect(confirmed.firstLectureSubjectTitle).toBe(ATPL_PACKAGE_OPENING_SUBJECT_TITLE);
    expect(confirmed.nextSubjectCode).toBe("061");
    expect(confirmed.nextSubjectTitle).toBe("General Navigation");
    expect(confirmed.nextSubjectStatus).toBe("locked");
    expect(confirmed.nextLectureLiveClassId).toBeNull();
    expect(
      getCgiDashboardSnapshot().readyForNextSubject.some(
        (s) => s.email === paid.order.studentEmail && s.nextSubjectTitle === "General Navigation",
      ),
    ).toBe(true);

    const nextWhen = uniqueLectureSlot(41, 7);
    const opened = await openNextAtplPackageSubject({
      studentId: student!.studentId,
      actorId: cgi.id,
      studyStartDate: nextWhen.studyStartDate,
      lectureTime: nextWhen.lectureTime,
    });
    expect(opened.nextSubjectCode).toBe("061");
    expect(opened.nextSubjectTitle).toBe("General Navigation");
    expect(opened.nextSubjectStatus).toBe("available");
    expect(opened.subjects.find((subject) => subject.code === "022")?.status).toBe("completed");
    expect(opened.nextLectureLiveClassId).toBeTruthy();
    expect(opened.nextLectureLabel).toBeTruthy();
    expect(formatAtplLectureTitle("General Navigation")).toBe(
      `${ATPL_PACKAGE_LECTURE_TITLE} · General Navigation`,
    );
    expect(atplPackageLectureLessonId("061")).toBe("atpl-lecture-061");
    expect(ATPL_PACKAGE_NEXT_SUBJECT_NOTICE).toMatch(/next subject/);

    const booked = listScheduleSessions({
      userId: student!.studentId,
      role: ROLES.STUDENT,
      from: new Date().toISOString(),
    });
    expect(booked.some((session) => session.id === opened.nextLectureLiveClassId)).toBe(true);
    expect(booked.find((session) => session.id === opened.nextLectureLiveClassId)?.title).toContain(
      "General Navigation",
    );
    expect(getLiveClass(opened.nextLectureLiveClassId!)?.instructorId).toBeTruthy();
    expect(
      getCgiDashboardSnapshot().readyForNextSubject.some(
        (s) => s.email === paid.order.studentEmail,
      ),
    ).toBe(false);

    const following = await openNextAtplPackageSubject({
      studentId: student!.studentId,
      actorId: cgi.id,
      studyStartDate: nextWhen.studyStartDate,
      lectureTime: "17:00",
    });
    expect(following.subjects.find((subject) => subject.code === "061")?.status).toBe("completed");
    expect(following.nextSubjectCode).toBe("062");
    expect(following.nextSubjectStatus).toBe("available");
  });

  it(
    "lets TKI 1 complete General Navigation then open Radio Navigation",
    { timeout: 300_000 },
    async () => {
      ensureDemoUsersSeeded();
      ensureCoursesSeeded();
      ensurePaymentsSeeded();
      writeCgiDb((db) => {
        db.settings.defaultFirstSubjectCourseId = null;
      });
      const cgi = readAuthDb().users.find((u) => u.role === ROLES.CHIEF_GROUND_INSTRUCTOR)!;
      const requested = validAtplPackageSchedule();
      const paid = await payGuestCheckout({
        acceptJoiningTerms: true,
        firstName: "Lina",
        lastName: "Farah",
        email: `tki.complete.${Date.now()}@aviatorpass.test`,
        phone: "+96550007777",
        country: "KW",
        billingName: "Lina Farah",
        billingAddress: "Kuwait City",
        ...requested,
        methodBrand: "card",
        paymentToken: "tok_4242",
        idempotencyKey: `tki-complete-${Date.now()}`,
      });
      const student = listAtplStudents().find((s) => s.email === paid.order.studentEmail);
      expect(student?.studentId).toBeTruthy();

      await expect(
        completeAtplPackageSubject({ studentId: student!.studentId, actorId: cgi.id }),
      ).rejects.toThrow(/Confirm the first lecture/);

      await confirmAtplPackageSchedule({
        studentId: student!.studentId,
        actorId: cgi.id,
      });
      await expect(
        completeAtplPackageSubject({ studentId: student!.studentId, actorId: cgi.id }),
      ).rejects.toThrow(/Open General Navigation/);

      const nextWhen = uniqueLectureSlot(43, 8);
      const opened = await openNextAtplPackageSubject({
        studentId: student!.studentId,
        actorId: cgi.id,
        studyStartDate: nextWhen.studyStartDate,
        lectureTime: nextWhen.lectureTime,
      });
      expect(opened.nextSubjectTitle).toBe("General Navigation");
      expect(opened.nextSubjectStatus).toBe("available");
      expect(
        getCgiDashboardSnapshot().readyToCompleteSubject.some(
          (s) => s.email === paid.order.studentEmail && s.nextSubjectTitle === "General Navigation",
        ),
      ).toBe(true);

      const completed = await completeAtplPackageSubject({
        studentId: student!.studentId,
        actorId: cgi.id,
      });
      expect(completed.subjects.find((subject) => subject.code === "061")?.status).toBe(
        "completed",
      );
      expect(completed.nextSubjectCode).toBe("062");
      expect(completed.nextSubjectTitle).toBe("Radio Navigation");
      expect(completed.nextSubjectStatus).toBe("locked");
      expect(ATPL_PACKAGE_SUBJECT_COMPLETED_NOTICE).toMatch(/marked this subject complete/);
      expect(
        getCgiDashboardSnapshot().readyToCompleteSubject.some(
          (s) => s.email === paid.order.studentEmail,
        ),
      ).toBe(false);
      expect(
        getCgiDashboardSnapshot().readyForNextSubject.some(
          (s) => s.email === paid.order.studentEmail && s.nextSubjectTitle === "Radio Navigation",
        ),
      ).toBe(true);

      const radioWhen = uniqueLectureSlot(52, 9);
      const radio = await openNextAtplPackageSubject({
        studentId: student!.studentId,
        actorId: cgi.id,
        studyStartDate: radioWhen.studyStartDate,
        lectureTime: radioWhen.lectureTime,
      });
      expect(radio.nextSubjectCode).toBe("062");
      expect(radio.nextSubjectTitle).toBe("Radio Navigation");
      expect(radio.nextSubjectStatus).toBe("available");
      expect(radio.nextLectureLiveClassId).toBeTruthy();
    },
  );

  it("keeps next-subject opening on the CGI console and student surfaces", () => {
    const cgiRoute = readFileSync(path.join(process.cwd(), "app/api/cgi/route.ts"), "utf8");
    const cgiView = readFileSync(
      path.join(process.cwd(), "features/cgi/components/cgi-console-view.tsx"),
      "utf8",
    );
    const dash = readFileSync(
      path.join(
        process.cwd(),
        "features/learning/components/student-dashboard/student-dashboard-view.tsx",
      ),
      "utf8",
    );
    const scheduleHub = readFileSync(
      path.join(process.cwd(), "features/schedule/components/schedule-hub-view.tsx"),
      "utf8",
    );
    expect(cgiRoute).toContain("open_next_subject");
    expect(cgiRoute).toContain("complete_subject");
    expect(cgiView).toContain("open_next_subject");
    expect(cgiView).toContain("complete_subject");
    expect(cgiView).toContain("ACTION_LABELS.openNextSubject");
    expect(cgiView).toContain("ACTION_LABELS.completeCurrentSubject");
    expect(cgiView).toContain("Open next official subject");
    expect(cgiView).toContain("Complete current subject");
    expect(ACTION_LABELS.openNextSubject).toBe("Open next subject");
    expect(ACTION_LABELS.completeCurrentSubject).toBe("Mark subject complete");
    expect(dash).toContain("nextSubjectTitle");
    expect(dash).toContain("Your instructor sets this date after the current lecture.");
    expect(cgiView).toContain("marks the previous subject complete");
    expect(scheduleHub).toContain("nextSubjectTitle");
    expect(getCgiDashboardSnapshot()).toHaveProperty("readyForNextSubject");
    expect(getCgiDashboardSnapshot()).toHaveProperty("readyToCompleteSubject");
  });
});
