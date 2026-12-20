/**
 * Unit: Mock Exam Booking System (CR007).
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ROLES } from "@/constants/roles";
import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { readAuthDb } from "@/services/auth/store";
import { getMockExamSlots } from "@/services/mock-exams/availability-service";
import {
  bookMockExam,
  completeMockExamSession,
  getMockExamCertificate,
  getMockExamSettings,
  updateMockExamSettings,
} from "@/services/mock-exams/booking-service";
import { quoteMockExam } from "@/services/mock-exams/pricing-service";
import {
  defaultMockExamSettings,
  readMockExamsDb,
  resetMockExamsDbCache,
  writeMockExamsDb,
} from "@/services/mock-exams/store";

describe("mock exam booking (CR007)", () => {
  beforeEach(() => {
    ensureDemoUsersSeeded();
    resetMockExamsDbCache();
    writeMockExamsDb((db) => {
      db.sessions = [];
      db.certificates = [];
      db.seeded = true;
      // Open every day 00–24 for predictable slots in tests
      db.settings.workingHours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        startHour: 0,
        endHour: 24,
        active: true,
      }));
      db.settings.minNoticeMinutes = 0;
      db.settings.timezone = "Asia/Kuwait";
      db.settings.pricingMode = "dynamic";
      db.settings.peakStartHour = 16;
      db.settings.peakEndHour = 21;
      db.settings.autoCreateZoom = true;
      db.settings.autoIssueCertificate = true;
      for (const fee of db.extraFees) {
        if (fee.code === "RUSH_12H" || fee.code === "RUSH_24H") {
          fee.active = true;
          fee.autoApply = true;
        }
      }
    });
  });

  afterEach(() => {
    writeMockExamsDb((db) => {
      db.settings.workingHours = defaultMockExamSettings().workingHours;
    });
  });

  it("quotes dynamic pricing and extra fees", () => {
    const exam = getMockExamSettings();
    expect(exam.enabled).toBe(true);
    const examType = readMockExamsDb().examTypes[0]!;

    const peak = new Date();
    peak.setUTCDate(peak.getUTCDate() + 3);
    peak.setUTCHours(17, 0, 0, 0);
    const peakQuote = quoteMockExam({
      examTypeId: examType.id,
      startsAt: peak.toISOString(),
    });
    expect(peakQuote.multiplier).toBe(examType.peakMultiplier);

    // ELP rush bands (legacy RUSH is inactive by default).
    const within24h = new Date(Date.now() + 18 * 3_600_000);
    within24h.setUTCMinutes(0, 0, 0);
    const rushQuote = quoteMockExam({
      examTypeId: examType.id,
      startsAt: within24h.toISOString(),
    });
    expect(rushQuote.extraFees.some((f) => f.code === "RUSH_24H")).toBe(true);

    const within12h = new Date(Date.now() + 8 * 3_600_000);
    within12h.setUTCMinutes(0, 0, 0);
    const urgentQuote = quoteMockExam({
      examTypeId: examType.id,
      startsAt: within12h.toISOString(),
    });
    expect(urgentQuote.extraFees.some((f) => f.code === "RUSH_12H")).toBe(true);
  });

  it("books available slot with Zoom, completes session, issues certificate", async () => {
    const student = readAuthDb().users.find(
      (u) => u.role === ROLES.STUDENT && u.status === "active",
    )!;
    const examiner = readAuthDb().users.find((u) => u.role === ROLES.INSTRUCTOR)!;
    const examType = readMockExamsDb().examTypes[0]!;

    const day = new Date(Date.now() + 4 * 86_400_000);
    const date = day.toISOString().slice(0, 10);
    const slots = getMockExamSlots({
      date,
      examinerId: examiner.id,
      examTypeId: examType.id,
    });
    const open = slots.filter((s) => s.available).at(-1) ?? slots.find((s) => s.available);
    expect(open).toBeTruthy();

    const session = await bookMockExam({
      studentId: student.id,
      examinerId: examiner.id,
      examTypeId: examType.id,
      startsAt: open!.startsAt,
      selectedExtraFeeIds: [],
      markPaid: true,
      actorId: student.id,
    });

    expect(session.status).toBe("confirmed");
    expect(session.zoom?.joinUrl).toBeTruthy();
    expect(session.quote.total).toBeGreaterThan(0);

    const completed = await completeMockExamSession({
      sessionId: session.id,
      scorePercent: 82,
      passed: true,
      notes: "Strong performance",
      actorId: examiner.id,
    });
    expect(completed.status).toBe("completed");
    expect(completed.certificateId).toBeTruthy();

    const cert = getMockExamCertificate(completed.certificateId!);
    expect(cert?.passed).toBe(true);
    expect(cert?.verificationCode).toMatch(/^ME-/);

    updateMockExamSettings({ pricingMode: "fixed" });
    expect(getMockExamSettings().pricingMode).toBe("fixed");
  });

  it("updates exam base prices and rush fees from admin settings", () => {
    const before = readMockExamsDb();
    const elp = before.examTypes.find((t) => t.code === "ELP-MOCK")!;
    const rush24 = before.extraFees.find((f) => f.code === "RUSH_24H")!;
    const previousBase = elp.basePrice;
    const previousRush = rush24.amount;

    try {
      updateMockExamSettings({
        examTypes: before.examTypes.map((exam) =>
          exam.id === elp.id ? { ...exam, basePrice: 55_000 } : exam,
        ),
        extraFees: before.extraFees.map((fee) =>
          fee.id === rush24.id ? { ...fee, amount: 18_000 } : fee,
        ),
      });

      const next = readMockExamsDb();
      expect(next.examTypes.find((t) => t.code === "ELP-MOCK")?.basePrice).toBe(55_000);
      expect(next.extraFees.find((f) => f.code === "RUSH_24H")?.amount).toBe(18_000);

      const startsAt = new Date(Date.now() + 5 * 24 * 3_600_000);
      startsAt.setUTCMinutes(0, 0, 0);
      const quote = quoteMockExam({
        examTypeId: elp.id,
        startsAt: startsAt.toISOString(),
      });
      expect(quote.baseAmount).toBe(55_000);
    } finally {
      updateMockExamSettings({
        examTypes: readMockExamsDb().examTypes.map((exam) =>
          exam.id === elp.id ? { ...exam, basePrice: previousBase } : exam,
        ),
        extraFees: readMockExamsDb().extraFees.map((fee) =>
          fee.id === rush24.id ? { ...fee, amount: previousRush } : fee,
        ),
      });
    }
  });

  it("issues an Aviator Pass certificate after examiner approval even when not passed", async () => {
    const student = readAuthDb().users.find(
      (u) => u.role === ROLES.STUDENT && u.status === "active",
    )!;
    const examiner = readAuthDb().users.find((u) => u.role === ROLES.INSTRUCTOR)!;
    const examType = readMockExamsDb().examTypes[0]!;
    const day = new Date(Date.now() + 4 * 86_400_000);
    const slots = getMockExamSlots({
      date: day.toISOString().slice(0, 10),
      examinerId: examiner.id,
      examTypeId: examType.id,
    });
    const session = await bookMockExam({
      studentId: student.id,
      examinerId: examiner.id,
      examTypeId: examType.id,
      startsAt: (slots.filter((s) => s.available).at(-1) ?? slots.find((s) => s.available))!
        .startsAt,
      markPaid: true,
      actorId: student.id,
    });
    const completed = await completeMockExamSession({
      sessionId: session.id,
      scorePercent: 40,
      passed: false,
      actorId: examiner.id,
    });
    expect(completed.status).toBe("completed");
    expect(completed.certificateId).toBeTruthy();
    const cert = getMockExamCertificate(completed.certificateId!);
    expect(cert?.passed).toBe(false);
    expect(cert?.htmlSnapshot).toContain("Aviator Pass");
  });
});
