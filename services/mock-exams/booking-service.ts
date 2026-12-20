/**
 * Mock Exam booking, Zoom, completion, certificate (CR007).
 */

import { generateId, generateToken } from "@/lib/security/crypto";
import { formatMockExamMeetingTopic, formatZonedDateTime } from "@/lib/datetime/zoned";
import { ROLES } from "@/constants/roles";
import { findUserById } from "@/services/auth/store";
import {
  isLiveZoomConfigured,
  isPlaceholderZoomMeeting,
  provisionStandaloneZoomMeeting,
} from "@/services/classes/zoom-service";
import { createNotification } from "@/services/notifications/notification-service";
import { dispatchEmailEvent } from "@/services/email/automation-service";
import { AVIATORPASS_CEO_EMAIL } from "@/services/email/instructor-assignment-ops-email";
import { sendEmail } from "@/services/email/mailer";
import { renderBrandedEmail } from "@/services/settings/email-templates";
import { getAdminNotificationEmail } from "@/services/settings/settings-service";
import { getMockExamSlots, listMockExaminers } from "@/services/mock-exams/availability-service";
import { MockExamError, quoteMockExam } from "@/services/mock-exams/pricing-service";
import {
  ensureMockExamsSeeded,
  readMockExamsDb,
  writeMockExamsDb,
} from "@/services/mock-exams/store";
import { formatMinor } from "@/services/payments/money";
import { ensurePaymentsSeeded } from "@/services/payments/seed";
import { writePaymentsDb } from "@/services/payments/store";
import type {
  MockExamCertificate,
  MockExamExtraFee,
  MockExamSettings,
  MockExamSession,
  MockExamSessionWithNames,
  MockExamType,
  MockExamWorkingHours,
} from "@/types/mock-exams";

function nowIso() {
  return new Date().toISOString();
}

function displayName(userId: string) {
  const u = findUserById(userId);
  if (!u) return { name: null, email: null };
  return {
    name: [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.email,
    email: u.email,
  };
}

function withNames(session: MockExamSession): MockExamSessionWithNames {
  const student = displayName(session.studentId);
  const examiner = displayName(session.examinerId);
  return {
    ...session,
    studentName: student.name,
    studentEmail: student.email,
    examinerName: examiner.name,
  };
}

export function getMockExamSettings(): MockExamSettings {
  ensureMockExamsSeeded();
  return readMockExamsDb().settings;
}

export function listMockExamTypes(): MockExamType[] {
  ensureMockExamsSeeded();
  return readMockExamsDb().examTypes.filter((t) => t.active);
}

export function listMockExamExtraFees(): MockExamExtraFee[] {
  ensureMockExamsSeeded();
  return readMockExamsDb().extraFees.filter((f) => f.active);
}

function normalizeMoneyAmount(value: unknown, label: string): number {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new MockExamError(`${label} must be a number that is 0 or greater`);
  }
  return Math.round(amount);
}

function syncElpCatalogBasePrice(basePrice: number, currency: string) {
  try {
    ensurePaymentsSeeded();
    writePaymentsDb((db) => {
      const product = db.products.find((row) => row.metadata?.sku === "ELP-MOCK");
      if (!product) return;
      product.priceAmount = basePrice;
      product.currency = currency || product.currency;
      product.updatedAt = nowIso();
    });
  } catch {
    // Catalog sync is best-effort; mock exam store remains the booking source of truth.
  }
}

export function updateMockExamSettings(
  patch: Partial<MockExamSettings> & {
    examTypes?: MockExamType[];
    extraFees?: MockExamExtraFee[];
  },
): {
  settings: MockExamSettings;
  examTypes: MockExamType[];
  extraFees: MockExamExtraFee[];
} {
  ensureMockExamsSeeded();
  writeMockExamsDb((db) => {
    const { examTypes, extraFees, ...settingsPatch } = patch;
    db.settings = {
      ...db.settings,
      ...settingsPatch,
      updatedAt: nowIso(),
    };
    if (Array.isArray(examTypes)) {
      const byId = new Map(db.examTypes.map((exam) => [exam.id, exam]));
      db.examTypes = examTypes.map((incoming) => {
        const existing = byId.get(incoming.id);
        if (!existing) {
          return {
            ...incoming,
            basePrice: normalizeMoneyAmount(incoming.basePrice, incoming.name || "Exam price"),
          };
        }
        return {
          ...existing,
          ...incoming,
          id: existing.id,
          code: existing.code,
          basePrice: normalizeMoneyAmount(incoming.basePrice ?? existing.basePrice, existing.name),
          peakMultiplier:
            typeof incoming.peakMultiplier === "number"
              ? incoming.peakMultiplier
              : existing.peakMultiplier,
          offPeakMultiplier:
            typeof incoming.offPeakMultiplier === "number"
              ? incoming.offPeakMultiplier
              : existing.offPeakMultiplier,
          active: typeof incoming.active === "boolean" ? incoming.active : existing.active,
        };
      });
    }
    if (Array.isArray(extraFees)) {
      const byId = new Map(db.extraFees.map((fee) => [fee.id, fee]));
      db.extraFees = extraFees.map((incoming) => {
        const existing = byId.get(incoming.id);
        if (!existing) {
          return {
            ...incoming,
            amount: normalizeMoneyAmount(incoming.amount, incoming.label || "Fee amount"),
          };
        }
        return {
          ...existing,
          ...incoming,
          id: existing.id,
          code: existing.code,
          amount: normalizeMoneyAmount(incoming.amount ?? existing.amount, existing.label),
          active: typeof incoming.active === "boolean" ? incoming.active : existing.active,
          autoApply:
            typeof incoming.autoApply === "boolean" ? incoming.autoApply : existing.autoApply,
        };
      });
    }
  });
  const db = readMockExamsDb();
  const elp = db.examTypes.find((exam) => exam.code === "ELP-MOCK");
  if (elp) syncElpCatalogBasePrice(elp.basePrice, db.settings.currency);
  return { settings: db.settings, examTypes: db.examTypes, extraFees: db.extraFees };
}

export function listMockExamSessions(filters?: {
  studentId?: string;
  examinerId?: string;
  status?: string;
}): MockExamSessionWithNames[] {
  ensureMockExamsSeeded();
  return readMockExamsDb()
    .sessions.filter((s) => {
      if (filters?.studentId && s.studentId !== filters.studentId) return false;
      if (filters?.examinerId && s.examinerId !== filters.examinerId) return false;
      if (filters?.status && s.status !== filters.status) return false;
      return true;
    })
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .map(withNames);
}

export function getMockExamSession(id: string): MockExamSessionWithNames | null {
  const row = readMockExamsDb().sessions.find((s) => s.id === id);
  return row ? withNames(row) : null;
}

export async function ensureLiveMockExamZoom(
  sessionId: string,
): Promise<MockExamSessionWithNames | null> {
  const row = readMockExamsDb().sessions.find((s) => s.id === sessionId);
  if (!row) return null;
  if (!["confirmed", "in_progress"].includes(row.status)) return withNames(row);
  if (row.zoom && !isPlaceholderZoomMeeting(row.zoom)) return withNames(row);
  const next = await provisionZoom(row);
  return withNames(getMockExamSession(next.id)!);
}

async function notifyBookingConfirmed(session: MockExamSession) {
  const student = findUserById(session.studentId);
  const examiner = findUserById(session.examinerId);
  const when = formatZonedDateTime(new Date(session.startsAt), session.timezone);
  const join = session.zoom?.joinUrl ?? "";
  const start = session.zoom?.startUrl || join;
  const studentName =
    [student?.firstName, student?.lastName].filter(Boolean).join(" ").trim() ||
    student?.email ||
    "Student";
  const price = formatMinor(session.quote.total, session.currency);

  if (student?.email) {
    const template = renderBrandedEmail({
      title: "ELP mock exam confirmed",
      preheader: `${session.examTypeName} · ${when}`,
      bodyHtml: `<p>Hello ${studentName},</p>
        <p>Your <strong>${session.examTypeName}</strong> is confirmed.</p>
        <p>Date and time: <strong>${when}</strong> (${session.timezone})</p>
        <p>Total paid: <strong>${price}</strong></p>
        ${join ? `<p><a href="${join}">Join the meeting room</a></p>` : ""}
        <p>Open AviatorPass → Mock Exams to review the booking and, after the session, your certificate.</p>`,
    });
    await sendEmail({
      to: student.email,
      subject: template.subject,
      html: template.html,
      text: template.text,
      meta: { kind: "mock_exam_student", sessionId: session.id },
    });
    await dispatchEmailEvent({
      event: "student_alert",
      to: student.email,
      userIds: [student.id],
      data: {
        title: "Mock exam confirmed",
        detail: `${session.examTypeName} on ${when}`,
        reference: session.id,
      },
      system: true,
    });
  }

  if (examiner?.email) {
    const template = renderBrandedEmail({
      title: "New ELP mock exam booking",
      preheader: `${studentName} · ${when}`,
      bodyHtml: `<p>Hello ${examiner.firstName || "Instructor"},</p>
        <p>A mock exam is booked with you.</p>
        <p>Student: <strong>${studentName}</strong></p>
        <p>Date and time: <strong>${when}</strong> (${session.timezone})</p>
        ${start ? `<p><a href="${start}">Open the meeting room</a></p>` : ""}
        <p>After the session, approve it in Instructor → Mock Exams so the Aviator Pass certificate is issued.</p>`,
    });
    await sendEmail({
      to: examiner.email,
      subject: template.subject,
      html: template.html,
      text: template.text,
      meta: { kind: "mock_exam_instructor", sessionId: session.id },
    });
    await dispatchEmailEvent({
      event: "instructor_alert",
      to: examiner.email,
      userIds: [examiner.id],
      data: {
        title: "Mock exam booked",
        detail: `${studentName} · ${when}`,
        reference: session.id,
      },
      system: true,
    });
  }

  const adminEmail = getAdminNotificationEmail();
  if (adminEmail) {
    const template = renderBrandedEmail({
      title: "ELP mock exam booking",
      preheader: `${studentName} · ${when}`,
      bodyHtml: `<p>A new mock exam booking needs ops follow-up.</p>
        <ul>
          <li>Student: ${studentName} (${student?.email ?? "-"})</li>
          <li>Examiner: ${[examiner?.firstName, examiner?.lastName].filter(Boolean).join(" ") || "-"}</li>
          <li>Service: ${session.examTypeName}</li>
          <li>When: ${when}</li>
        </ul>`,
    });
    await sendEmail({
      to: adminEmail,
      subject: template.subject,
      html: template.html,
      text: template.text,
      meta: { kind: "mock_exam_admin", sessionId: session.id, system: true },
    });
    const ceoTemplate = renderBrandedEmail({
      title: "ELP mock exam payment",
      preheader: `${studentName} · ${price}`,
      bodyHtml: `<p>Mock exam payment for the CEO record.</p>
        <ul>
          <li>Student: ${studentName} (${student?.email ?? "-"})</li>
          <li>Service: ${session.examTypeName}</li>
          <li>When: ${when}</li>
          <li>Total: ${price}</li>
        </ul>`,
    });
    await sendEmail({
      to: AVIATORPASS_CEO_EMAIL,
      subject: ceoTemplate.subject,
      html: ceoTemplate.html,
      text: ceoTemplate.text,
      meta: { kind: "mock_exam_ceo_payment", sessionId: session.id, system: true },
    });
    await dispatchEmailEvent({
      event: "admin_alert",
      to: adminEmail,
      data: {
        title: "Mock exam booking",
        detail: `${studentName} · ${when}`,
        reference: session.id,
      },
      system: true,
    });
  }
}

async function provisionZoom(session: MockExamSession): Promise<MockExamSession> {
  const settings = getMockExamSettings();
  if (!settings.autoCreateZoom && !isLiveZoomConfigured()) return session;
  if (session.zoom && !isPlaceholderZoomMeeting(session.zoom)) return session;
  const student = findUserById(session.studentId);
  const topic = formatMockExamMeetingTopic({
    lastName: student?.lastName || student?.firstName || "Student",
    startsAt: session.startsAt,
    timeZone: session.timezone,
  });
  const zoom = await provisionStandaloneZoomMeeting({
    topic,
    agenda: `${session.examTypeName} · ${topic}`,
    startsAt: session.startsAt,
    durationMinutes: session.durationMinutes,
    timezone: session.timezone,
    mockJoinPath: `/mock-exams/join/${session.id}`,
    waitingRoom: settings.zoomWaitingRoom,
    passcode: settings.zoomPasscode,
    actorId: session.examinerId,
  });
  const stamp = nowIso();
  writeMockExamsDb((db) => {
    const row = db.sessions.find((s) => s.id === session.id);
    if (!row) return;
    row.zoom = {
      meetingNumber: zoom.meetingNumber,
      joinUrl: zoom.joinUrl,
      startUrl: zoom.startUrl,
      password: zoom.password,
      waitingRoom: zoom.waitingRoom,
      providerMode: zoom.providerMode,
      provisionedAt: stamp,
      topic,
    };
    row.updatedAt = stamp;
  });
  return readMockExamsDb().sessions.find((s) => s.id === session.id)!;
}

export async function bookMockExam(input: {
  studentId: string;
  examinerId: string;
  examTypeId: string;
  startsAt: string;
  selectedExtraFeeIds?: string[];
  /** When true, mark paid immediately (demo / admin-confirmed) */
  markPaid?: boolean;
  actorId: string;
}): Promise<MockExamSessionWithNames> {
  ensureMockExamsSeeded();
  const settings = getMockExamSettings();
  if (!settings.enabled) throw new MockExamError("Mock exam booking is disabled", 403);

  const student = findUserById(input.studentId);
  if (!student || student.role !== ROLES.STUDENT) {
    throw new MockExamError("Student not found", 404);
  }
  if (!listMockExaminers().some((e) => e.id === input.examinerId)) {
    throw new MockExamError("Examiner not available", 400);
  }

  const exam = readMockExamsDb().examTypes.find((t) => t.id === input.examTypeId && t.active);
  if (!exam) throw new MockExamError("Exam type not available", 404);

  const startsAtIso = new Date(input.startsAt).toISOString();
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: settings.timezone || "Asia/Kuwait",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(startsAtIso));
  const slots = getMockExamSlots({
    date,
    examinerId: input.examinerId,
    examTypeId: input.examTypeId,
    selectedExtraFeeIds: input.selectedExtraFeeIds,
  });
  const targetMs = Date.parse(startsAtIso);
  const slot = slots.find((s) => Date.parse(s.startsAt) === targetMs && s.available);
  if (!slot) {
    throw new MockExamError("Selected slot is not available", 409);
  }

  const quote = quoteMockExam({
    examTypeId: input.examTypeId,
    startsAt: slot.startsAt,
    selectedExtraFeeIds: input.selectedExtraFeeIds,
  });

  const stamp = nowIso();
  const endsAt = new Date(Date.parse(slot.startsAt) + exam.durationMinutes * 60_000).toISOString();

  let session: MockExamSession = {
    id: generateId(),
    examTypeId: exam.id,
    examTypeName: exam.name,
    studentId: input.studentId,
    examinerId: input.examinerId,
    startsAt: slot.startsAt,
    endsAt,
    durationMinutes: exam.durationMinutes,
    status: input.markPaid ? "confirmed" : "pending_payment",
    timezone: settings.timezone,
    currency: settings.currency,
    quote,
    selectedExtraFeeIds: input.selectedExtraFeeIds ?? [],
    zoom: null,
    documents: [],
    certificateId: null,
    scorePercent: null,
    passed: null,
    completionNotes: null,
    paidAt: input.markPaid ? stamp : null,
    completedAt: null,
    cancelledAt: null,
    cancelReason: null,
    createdAt: stamp,
    updatedAt: stamp,
  };

  writeMockExamsDb((db) => {
    db.sessions.unshift(session);
  });

  if (session.status === "confirmed") {
    session = await provisionZoom(session);
    await notifyBookingConfirmed(session);
  }

  await createNotification({
    userId: input.studentId,
    title: session.status === "confirmed" ? "Mock exam booked" : "Mock exam reserved, payment due",
    body: `${exam.name} on ${formatZonedDateTime(new Date(session.startsAt), session.timezone)} · ${formatMinor(quote.total, quote.currency)}`,
    type: "mock_exam.booked",
    data: { sessionId: session.id },
  });

  return withNames(getMockExamSession(session.id)!);
}

export async function confirmMockExamPayment(
  sessionId: string,
  actorId: string,
): Promise<MockExamSessionWithNames> {
  const existing = readMockExamsDb().sessions.find((s) => s.id === sessionId);
  if (!existing) throw new MockExamError("Session not found", 404);
  if (existing.status !== "pending_payment") {
    throw new MockExamError("Session is not awaiting payment");
  }
  const stamp = nowIso();
  writeMockExamsDb((db) => {
    const row = db.sessions.find((s) => s.id === sessionId);
    if (!row) return;
    row.status = "confirmed";
    row.paidAt = stamp;
    row.updatedAt = stamp;
  });
  let session = readMockExamsDb().sessions.find((s) => s.id === sessionId)!;
  session = await provisionZoom(session);
  await notifyBookingConfirmed(session);
  void actorId;
  return withNames(getMockExamSession(session.id)!);
}

export function attachMockExamDocument(input: {
  sessionId: string;
  name: string;
  url: string;
  actorId: string;
}): MockExamSessionWithNames {
  const existing = readMockExamsDb().sessions.find((s) => s.id === input.sessionId);
  if (!existing) throw new MockExamError("Session not found", 404);
  const name = input.name.trim();
  const url = input.url.trim();
  if (!name || !url) throw new MockExamError("Document name and URL are required");
  const doc = {
    id: generateId(),
    name,
    url,
    uploadedById: input.actorId,
    uploadedAt: nowIso(),
  };
  writeMockExamsDb((db) => {
    const row = db.sessions.find((s) => s.id === input.sessionId);
    if (!row) return;
    row.documents = [...(row.documents ?? []), doc];
    row.updatedAt = nowIso();
  });
  return withNames(getMockExamSession(input.sessionId)!);
}

export async function completeMockExamSession(input: {
  sessionId: string;
  scorePercent: number;
  passed: boolean;
  notes?: string | null;
  actorId: string;
}): Promise<MockExamSessionWithNames> {
  const existing = readMockExamsDb().sessions.find((s) => s.id === input.sessionId);
  if (!existing) throw new MockExamError("Session not found", 404);
  if (!["confirmed", "in_progress"].includes(existing.status)) {
    throw new MockExamError("Only confirmed or in-progress sessions can be completed");
  }
  if (input.scorePercent < 0 || input.scorePercent > 100) {
    throw new MockExamError("scorePercent must be 0-100");
  }

  const stamp = nowIso();
  writeMockExamsDb((db) => {
    const row = db.sessions.find((s) => s.id === input.sessionId);
    if (!row) return;
    row.status = "completed";
    row.scorePercent = input.scorePercent;
    row.passed = input.passed;
    row.completionNotes = input.notes?.trim() || null;
    row.completedAt = stamp;
    row.updatedAt = stamp;
  });

  let session = readMockExamsDb().sessions.find((s) => s.id === input.sessionId)!;
  const settings = getMockExamSettings();
  if (settings.autoIssueCertificate) {
    const cert = issueMockExamCertificate(session);
    writeMockExamsDb((db) => {
      const row = db.sessions.find((s) => s.id === input.sessionId);
      if (row) {
        row.certificateId = cert.id;
        row.updatedAt = nowIso();
      }
    });
    session = readMockExamsDb().sessions.find((s) => s.id === input.sessionId)!;
    await emailCertificate(session, cert);
  }

  await createNotification({
    userId: session.studentId,
    title: input.passed ? "Mock exam passed" : "Mock exam completed",
    body: `${session.examTypeName}: ${input.scorePercent}%. Aviator Pass certificate issued`,
    type: "mock_exam.completed",
    data: { sessionId: session.id, certificateId: session.certificateId },
  });

  return withNames(session);
}

function issueMockExamCertificate(session: MockExamSession): MockExamCertificate {
  const student = displayName(session.studentId);
  const verificationCode = `ME-${generateToken(8)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10)}`;
  const stamp = nowIso();
  const htmlSnapshot = `<!doctype html><html><body style="font-family:Georgia,serif;text-align:center;padding:48px;color:#143048;">
    <p style="letter-spacing:0.2em;text-transform:uppercase;color:#CCA04C;">Aviator Pass</p>
    <h1>Certificate of Completion</h1>
    <p>This certifies that</p>
    <h2>${student.name ?? "Candidate"}</h2>
    <p>completed the Aviator Pass <strong>${session.examTypeName}</strong></p>
    <p>Score: ${session.scorePercent ?? "-"}% · Result: ${session.passed ? "PASS" : "Completed"}</p>
    <p>Date: ${stamp.slice(0, 10)}</p>
    <p>Verification: ${verificationCode}</p>
  </body></html>`;

  const cert: MockExamCertificate = {
    id: generateId(),
    sessionId: session.id,
    studentId: session.studentId,
    studentName: student.name ?? "Candidate",
    examTypeName: session.examTypeName,
    scorePercent: session.scorePercent,
    passed: Boolean(session.passed),
    verificationCode,
    issuedAt: stamp,
    htmlSnapshot,
  };
  writeMockExamsDb((db) => {
    db.certificates.unshift(cert);
  });
  return cert;
}

async function emailCertificate(session: MockExamSession, cert: MockExamCertificate) {
  const student = displayName(session.studentId);
  if (!student.email) return;
  const template = renderBrandedEmail({
    title: "Aviator Pass certificate available",
    preheader: `${session.examTypeName} certificate is in your account`,
    bodyHtml: `<p>Hello ${student.name ?? "Candidate"},</p>
      <p>Your examiner approved the session. An Aviator Pass certificate for <strong>${session.examTypeName}</strong> is now in your account.</p>
      <p>Score: <strong>${cert.scorePercent ?? "-"}%</strong> · ${cert.passed ? "PASS" : "Completed"}</p>
      <p>Verification code: <strong>${cert.verificationCode}</strong></p>
      <p>Open AviatorPass → Mock Exams to view or download the certificate and any documents your examiner shared.</p>`,
  });
  await sendEmail({
    to: student.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    meta: { kind: "mock_exam_certificate", sessionId: session.id, certificateId: cert.id },
  });
}

export function getMockExamCertificate(id: string): MockExamCertificate | null {
  return readMockExamsDb().certificates.find((c) => c.id === id) ?? null;
}

export function getMockExamCatalog() {
  ensureMockExamsSeeded();
  const settings = getMockExamSettings();
  return {
    settings: {
      enabled: settings.enabled,
      currency: settings.currency,
      timezone: settings.timezone,
      pricingMode: settings.pricingMode,
      workingHours: settings.workingHours,
      maxAdvanceDays: settings.maxAdvanceDays,
      minNoticeMinutes: settings.minNoticeMinutes,
    },
    examTypes: listMockExamTypes(),
    extraFees: listMockExamExtraFees(),
    examiners: listMockExaminers(),
  };
}

/** Public ELP journey catalog — only the official mock exam type. */
export function getPublicElpCatalog() {
  const catalog = getMockExamCatalog();
  return {
    ...catalog,
    examTypes: catalog.examTypes.filter((t) => t.code === "ELP-MOCK"),
    extraFees: catalog.extraFees.filter((f) => f.code === "RUSH_24H" || f.code === "RUSH_12H"),
  };
}

export function getMockExamAdminOverview() {
  const sessions = listMockExamSessions();
  return {
    settings: getMockExamSettings(),
    examTypes: readMockExamsDb().examTypes,
    extraFees: readMockExamsDb().extraFees,
    examiners: listMockExaminers(),
    counts: {
      total: sessions.length,
      pendingPayment: sessions.filter((s) => s.status === "pending_payment").length,
      confirmed: sessions.filter((s) => s.status === "confirmed").length,
      completed: sessions.filter((s) => s.status === "completed").length,
      certificates: readMockExamsDb().certificates.length,
    },
    recent: sessions.slice(0, 30),
  };
}

export type { MockExamWorkingHours };
