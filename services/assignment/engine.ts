/**
 * Instructor Assignment Engine — ATPL journey orchestration (CR005).
 *
 * Assign / reassign instructors, check availability + conflicts,
 * auto-create Zoom meetings, enqueue waiting requests, and surface
 * scheduling_required / unable_to_schedule outcomes.
 */

import { generateId } from "@/lib/security/crypto";
import {
  ATPL_PACKAGE_LECTURE_TITLE,
  atplPackageSubjectByEasaCode,
  combineLocalDateAndTime,
  easaCodeFromAtplCourseCode,
  formatAtplPackageScheduleLabel,
} from "@/constants/atpl-complete-package";
import { ROLES } from "@/constants/roles";
import { appJoinUrl } from "@/lib/site-origin";
import { listUsersByRole } from "@/lib/data/auth-identity-store";
import { findUserById } from "@/services/auth/store";
import { assignInstructor, getCourseById } from "@/services/courses/course-service";
import { ensureCoursesSeeded } from "@/services/courses/seed";
import { readCoursesDb } from "@/services/courses/store";
import { createLiveClass, getLiveClass, listLiveClasses } from "@/services/classes/class-service";
import { getZoomMeetingByClassId } from "@/services/classes/zoom-service";
import { ensureClassesSeeded } from "@/services/classes/seed";
import { listParticipantsForClass, readClassesDb, writeClassesDb } from "@/services/classes/store";
import { notifyAtplInstructorAssigned } from "@/services/cgi/assignment-email";
import { dispatchEmailEvent } from "@/services/email/automation-service";
import { emitNotification, notifyUsers } from "@/services/notifications/notification-service";
import {
  AssignmentError,
  ensureDefaultAvailability,
  listAvailabilityBlocks,
  listAvailabilityWindows,
} from "@/services/assignment/availability-service";
import {
  detectInstructorConflicts,
  summarizeConflicts,
} from "@/services/assignment/conflict-service";
import { readAssignmentDb, writeAssignmentDb } from "@/services/assignment/store";
import { readBookingsDb } from "@/services/bookings/store";
import type {
  AssignmentRequest,
  InstructorCalendarEvent,
  ScheduleSessionResult,
  WaitingQueueItem,
} from "@/types/assignment";

export { AssignmentError };

function nowIso() {
  return new Date().toISOString();
}

function assertInstructor(instructorId: string) {
  const user = findUserById(instructorId);
  if (!user || user.role !== ROLES.INSTRUCTOR) {
    throw new AssignmentError("Instructor not found", 404);
  }
  return user;
}

function getRequest(id: string): AssignmentRequest | null {
  return readAssignmentDb().requests.find((r) => r.id === id) ?? null;
}

function isOpenAssignmentStatus(status: AssignmentRequest["status"]): boolean {
  return status === "scheduling_required" || status === "queued" || status === "unable_to_schedule";
}

function cancelQueueItemsForRequest(
  db: ReturnType<typeof readAssignmentDb>,
  requestId: string,
  reason: string,
  stamp: string,
) {
  for (const q of db.queue) {
    if (
      q.assignmentRequestId === requestId &&
      (q.status === "waiting" || q.status === "processing")
    ) {
      q.status = "cancelled";
      q.failureReason = reason;
      q.updatedAt = stamp;
    }
  }
}

/**
 * Journey rule: one open request per student + subject.
 * Cancel older opens so CGI Scheduling Required does not stack reassigns.
 */
export function cancelOpenAssignmentRequests(input: {
  courseId: string;
  studentId?: string | null;
  excludeRequestId?: string | null;
  reason: string;
}): number {
  const stamp = nowIso();
  const studentKey = input.studentId ?? null;
  let cancelled = 0;
  writeAssignmentDb((db) => {
    for (const req of db.requests) {
      if (req.courseId !== input.courseId) continue;
      if ((req.studentId ?? null) !== studentKey) continue;
      if (input.excludeRequestId && req.id === input.excludeRequestId) continue;
      if (!isOpenAssignmentStatus(req.status)) continue;
      req.status = "cancelled";
      req.updatedAt = stamp;
      req.queuePosition = null;
      req.notes = req.notes ? `${req.notes}\n${input.reason}` : input.reason;
      cancelQueueItemsForRequest(db, req.id, input.reason, stamp);
      cancelled += 1;
    }
  });
  return cancelled;
}

/**
 * Heal stacked opens (same student + course): keep newest, prefer Unable-to-Schedule.
 */
export function reconcileDuplicateOpenAssignmentRequests(): number {
  const stamp = nowIso();
  let cancelled = 0;
  writeAssignmentDb((db) => {
    const groups = new Map<string, AssignmentRequest[]>();
    for (const req of db.requests) {
      if (!req.studentId || !isOpenAssignmentStatus(req.status)) continue;
      const key = `${req.studentId}::${req.courseId}`;
      const list = groups.get(key) ?? [];
      list.push(req);
      groups.set(key, list);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      list.sort((a, b) => {
        const unable = Number(Boolean(b.unableReason)) - Number(Boolean(a.unableReason));
        if (unable !== 0) return unable;
        return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
      });
      for (const req of list.slice(1)) {
        const row = db.requests.find((r) => r.id === req.id);
        if (!row || !isOpenAssignmentStatus(row.status)) continue;
        row.status = "cancelled";
        row.updatedAt = stamp;
        row.queuePosition = null;
        row.notes = row.notes
          ? `${row.notes}\nSuperseded by newer open request`
          : "Superseded by newer open request";
        cancelQueueItemsForRequest(db, row.id, "Superseded by newer open request", stamp);
        cancelled += 1;
      }
    }
  });
  return cancelled;
}

function displayName(
  user: { firstName?: string | null; lastName?: string | null; email: string } | null | undefined,
) {
  if (!user) return "Unknown";
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.email;
}

/** Official ATPL journey: email + in-app to TKI 1 (CGI) and Super User. */
async function alertUnableToSchedule(input: {
  request: AssignmentRequest;
  reason: string;
  actorId: string | null;
}): Promise<string[]> {
  const student = input.request.studentId ? findUserById(input.request.studentId) : null;
  const instructor = findUserById(input.request.instructorId);
  const course = input.request.courseId ? getCourseById(input.request.courseId) : null;
  const subjectTitle = course ? `${course.code}, ${course.title}` : input.request.lessonTitle;
  const studentLabel = displayName(student);
  const instructorLabel = displayName(instructor);
  const title = "Unable to Schedule";
  const body = [
    `${instructorLabel} could not book the next lecture for ${studentLabel}.`,
    `Subject: ${subjectTitle}.`,
    `Student status is Scheduling Required.`,
    input.reason ? `Reason: ${input.reason}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const cgiIds = listUsersByRole(ROLES.CHIEF_GROUND_INSTRUCTOR)
    .filter((u) => u.status === "active")
    .map((u) => u.id);
  const adminIds = [...listUsersByRole(ROLES.SUPER_ADMIN), ...listUsersByRole(ROLES.ADMIN)]
    .filter((u) => u.status === "active")
    .map((u) => u.id);
  const instructorIds = instructor?.status === "active" ? [instructor.id] : [];
  const recipients = [...new Set([...cgiIds, ...adminIds, ...instructorIds])];

  if (cgiIds.length) {
    await notifyUsers(cgiIds, {
      title,
      body,
      type: "cgi.unable_to_schedule",
      email: false,
      actionUrl: "/cgi/assignment",
      data: {
        assignmentRequestId: input.request.id,
        studentId: input.request.studentId,
        liveClassId: input.request.liveClassId,
        reason: input.reason,
      },
    });
  }
  if (adminIds.length) {
    await notifyUsers(adminIds, {
      title,
      body,
      type: "admin.unable_to_schedule",
      email: false,
      actionUrl: input.request.liveClassId
        ? `/super-admin/classes/${input.request.liveClassId}`
        : "/super-admin/dashboard",
      data: {
        assignmentRequestId: input.request.id,
        studentId: input.request.studentId,
        liveClassId: input.request.liveClassId,
        reason: input.reason,
      },
    });
  }
  if (instructorIds.length) {
    await notifyUsers(instructorIds, {
      title,
      body,
      type: "instructor.unable_to_schedule",
      email: false,
      actionUrl: "/instructor/schedule",
      data: {
        assignmentRequestId: input.request.id,
        studentId: input.request.studentId,
        liveClassId: input.request.liveClassId,
        reason: input.reason,
      },
    });
  }

  await dispatchEmailEvent({
    event: "admin_alert",
    userIds: recipients,
    subject: "Unable to Schedule, Scheduling Required",
    data: {
      title,
      detail: body,
      reference: input.request.id,
    },
    actorId: input.actorId,
    system: true,
    meta: { assignmentRequestId: input.request.id },
  });

  return recipients;
}

function bumpQueuePositions(instructorId: string) {
  writeAssignmentDb((db) => {
    const waiting = db.queue
      .filter((q) => q.instructorId === instructorId && q.status === "waiting")
      .sort((a, b) => a.priority - b.priority || a.enqueuedAt.localeCompare(b.enqueuedAt));
    waiting.forEach((q, idx) => {
      const req = db.requests.find((r) => r.id === q.assignmentRequestId);
      if (req) req.queuePosition = idx + 1;
    });
  });
}

export function listAssignmentRequests(filters?: {
  instructorId?: string;
  status?: string;
  courseId?: string;
}): AssignmentRequest[] {
  return readAssignmentDb()
    .requests.filter((r) => {
      if (filters?.instructorId && r.instructorId !== filters.instructorId) return false;
      if (filters?.status && r.status !== filters.status) return false;
      if (filters?.courseId && r.courseId !== filters.courseId) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listWaitingQueue(instructorId?: string): WaitingQueueItem[] {
  return readAssignmentDb()
    .queue.filter((q) => {
      if (instructorId && q.instructorId !== instructorId) return false;
      return q.status === "waiting" || q.status === "processing";
    })
    .sort((a, b) => a.priority - b.priority || a.enqueuedAt.localeCompare(b.enqueuedAt));
}

/** Assign (or first-time set) primary instructor on an ATPL subject. */
export async function assignInstructorEngine(input: {
  courseId: string;
  instructorId: string;
  studentId?: string | null;
  lessonId?: string | null;
  lessonTitle?: string;
  preferredStartsAt?: string | null;
  durationMinutes?: number;
  autoZoom?: boolean;
  scheduleNow?: boolean;
  actorId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<ScheduleSessionResult> {
  ensureCoursesSeeded();
  assertInstructor(input.instructorId);
  const course = getCourseById(input.courseId);
  if (!course) throw new AssignmentError("Course not found", 404);

  await assignInstructor({
    courseId: input.courseId,
    userId: input.instructorId,
    role: "primary",
    actorId: input.actorId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  ensureDefaultAvailability(input.instructorId);
  cancelOpenAssignmentRequests({
    courseId: input.courseId,
    studentId: input.studentId ?? null,
    reason: "Superseded by new assign request",
  });
  const settings = readAssignmentDb().settings;
  const stamp = nowIso();
  const request: AssignmentRequest = {
    id: generateId(),
    kind: "assign",
    courseId: input.courseId,
    lessonId: input.lessonId ?? null,
    lessonTitle: input.lessonTitle?.trim() || `${course.code} session`,
    studentId: input.studentId ?? null,
    instructorId: input.instructorId,
    previousInstructorId: null,
    preferredStartsAt: input.preferredStartsAt ?? null,
    durationMinutes: input.durationMinutes ?? settings.defaultDurationMinutes,
    status: "scheduling_required",
    liveClassId: null,
    zoomMeetingId: null,
    conflictSummary: null,
    queuePosition: null,
    attempts: 0,
    maxAttempts: settings.maxQueueAttempts,
    autoZoom: input.autoZoom ?? settings.autoZoom,
    notes: null,
    createdById: input.actorId,
    createdAt: stamp,
    updatedAt: stamp,
    scheduledAt: null,
    unableReason: null,
  };

  writeAssignmentDb((db) => {
    db.requests.unshift(request);
  });

  if (input.scheduleNow || input.preferredStartsAt) {
    return scheduleAssignmentSession({
      requestId: request.id,
      startsAt: input.preferredStartsAt ?? undefined,
      actorId: input.actorId,
    });
  }

  return {
    request: getRequest(request.id)!,
    queueItem: null,
    liveClassId: null,
    zoomMeetingId: null,
    conflicts: [],
    outcome: "scheduling_required",
  };
}

/** Reassign instructor; future open classes move when possible. */
export async function reassignInstructorEngine(input: {
  courseId: string;
  instructorId: string;
  studentId?: string | null;
  moveFutureClasses?: boolean;
  actorId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  courseId: string;
  instructorId: string;
  previousInstructorId: string | null;
  movedClasses: number;
  queuedSessions: number;
  request: AssignmentRequest;
}> {
  ensureCoursesSeeded();
  ensureClassesSeeded();
  assertInstructor(input.instructorId);
  const course = getCourseById(input.courseId);
  if (!course) throw new AssignmentError("Course not found", 404);

  const previousInstructorId = course.primaryInstructorId;
  await assignInstructor({
    courseId: input.courseId,
    userId: input.instructorId,
    role: "primary",
    actorId: input.actorId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
  ensureDefaultAvailability(input.instructorId);

  const settings = readAssignmentDb().settings;
  const stamp = nowIso();
  const studentId = input.studentId ?? null;
  const existingOpen =
    studentId != null
      ? (listAssignmentRequests({ courseId: input.courseId }).find(
          (r) => r.studentId === studentId && isOpenAssignmentStatus(r.status),
        ) ?? null)
      : null;

  let request: AssignmentRequest;
  if (existingOpen) {
    cancelOpenAssignmentRequests({
      courseId: input.courseId,
      studentId,
      excludeRequestId: existingOpen.id,
      reason: "Superseded by instructor reassignment",
    });
    writeAssignmentDb((db) => {
      const req = db.requests.find((r) => r.id === existingOpen.id);
      if (!req) return;
      req.kind = "reassign";
      req.instructorId = input.instructorId;
      req.previousInstructorId = previousInstructorId;
      req.lessonTitle = `Reassign ${course.code}`;
      req.status = "scheduling_required";
      req.queuePosition = null;
      req.conflictSummary = null;
      req.updatedAt = stamp;
      req.notes = previousInstructorId
        ? `Reassigned from ${previousInstructorId}`
        : "Initial assignment via reassign";
    });
    request = getRequest(existingOpen.id)!;
  } else {
    cancelOpenAssignmentRequests({
      courseId: input.courseId,
      studentId,
      reason: "Superseded by instructor reassignment",
    });
    request = {
      id: generateId(),
      kind: "reassign",
      courseId: input.courseId,
      lessonId: null,
      lessonTitle: `Reassign ${course.code}`,
      studentId,
      instructorId: input.instructorId,
      previousInstructorId,
      preferredStartsAt: null,
      durationMinutes: settings.defaultDurationMinutes,
      status: "scheduling_required",
      liveClassId: null,
      zoomMeetingId: null,
      conflictSummary: null,
      queuePosition: null,
      attempts: 0,
      maxAttempts: settings.maxQueueAttempts,
      autoZoom: settings.autoZoom,
      notes: previousInstructorId
        ? `Reassigned from ${previousInstructorId}`
        : "Initial assignment via reassign",
      createdById: input.actorId,
      createdAt: stamp,
      updatedAt: stamp,
      scheduledAt: null,
      unableReason: null,
    };
    writeAssignmentDb((db) => {
      db.requests.unshift(request);
    });
  }

  let movedClasses = 0;
  let queuedSessions = 0;
  if (input.moveFutureClasses !== false && previousInstructorId) {
    const future = readClassesDb().classes.filter(
      (c) =>
        !c.deletedAt &&
        c.courseId === input.courseId &&
        c.instructorId === previousInstructorId &&
        !["cancelled", "completed", "rescheduled"].includes(c.status) &&
        Date.parse(c.startsAt) > Date.now(),
    );
    for (const cls of future) {
      const report = detectInstructorConflicts({
        instructorId: input.instructorId,
        startsAt: cls.startsAt,
        endsAt: cls.endsAt,
        excludeClassId: cls.id,
      });
      if (report.available) {
        writeClassesDb((d) => {
          const idx = d.classes.findIndex((x) => x.id === cls.id);
          if (idx >= 0) {
            d.classes[idx] = {
              ...d.classes[idx]!,
              instructorId: input.instructorId,
              updatedAt: nowIso(),
            };
          }
        });
        movedClasses += 1;
      } else {
        const result = await scheduleAssignmentSession({
          createRequest: {
            courseId: input.courseId,
            instructorId: input.instructorId,
            lessonTitle: cls.title,
            preferredStartsAt: cls.startsAt,
            durationMinutes: cls.durationMinutes,
            studentId: input.studentId,
            actorId: input.actorId,
          },
          startsAt: cls.startsAt,
          actorId: input.actorId,
        });
        if (result.outcome === "queued") queuedSessions += 1;
      }
    }
  }

  return {
    courseId: input.courseId,
    instructorId: input.instructorId,
    previousInstructorId,
    movedClasses,
    queuedSessions,
    request: getRequest(request.id)!,
  };
}

function findNextOpenSlot(input: {
  instructorId: string;
  durationMinutes: number;
  fromIso?: string;
}): string | null {
  const settings = readAssignmentDb().settings;
  const step = settings.slotStepMinutes;
  const lookAhead = settings.lookAheadDays;
  const cursor = new Date(input.fromIso ?? Date.now());
  cursor.setUTCSeconds(0, 0);
  const mins = cursor.getUTCMinutes();
  cursor.setUTCMinutes(mins + ((step - (mins % step)) % step));

  const deadline = Date.now() + lookAhead * 86_400_000;
  while (cursor.getTime() < deadline) {
    const startsAt = cursor.toISOString();
    const endsAt = new Date(cursor.getTime() + input.durationMinutes * 60_000).toISOString();
    const report = detectInstructorConflicts({
      instructorId: input.instructorId,
      startsAt,
      endsAt,
    });
    if (report.available) return startsAt;
    cursor.setTime(cursor.getTime() + step * 60_000);
  }
  return null;
}

function enqueueWaiting(input: {
  request: AssignmentRequest;
  preferredStartsAt: string | null;
}): WaitingQueueItem {
  const stamp = nowIso();
  const item: WaitingQueueItem = {
    id: generateId(),
    assignmentRequestId: input.request.id,
    instructorId: input.request.instructorId,
    courseId: input.request.courseId,
    preferredStartsAt: input.preferredStartsAt,
    durationMinutes: input.request.durationMinutes,
    priority: Date.now(),
    status: "waiting",
    enqueuedAt: stamp,
    updatedAt: stamp,
    lastCheckedAt: null,
    failureReason: null,
  };
  writeAssignmentDb((db) => {
    db.queue.unshift(item);
    const req = db.requests.find((r) => r.id === input.request.id);
    if (req) {
      req.status = "queued";
      req.updatedAt = stamp;
    }
  });
  bumpQueuePositions(input.request.instructorId);
  return readAssignmentDb().queue.find((q) => q.id === item.id)!;
}

export async function scheduleAssignmentSession(input: {
  requestId?: string;
  createRequest?: {
    courseId: string;
    instructorId: string;
    lessonId?: string | null;
    lessonTitle?: string;
    preferredStartsAt?: string | null;
    durationMinutes?: number;
    studentId?: string | null;
    actorId: string;
    autoZoom?: boolean;
  };
  startsAt?: string;
  actorId: string;
}): Promise<ScheduleSessionResult> {
  ensureClassesSeeded();
  ensureCoursesSeeded();
  const settings = readAssignmentDb().settings;
  let request = input.requestId ? getRequest(input.requestId) : null;

  if (!request && input.createRequest) {
    assertInstructor(input.createRequest.instructorId);
    ensureDefaultAvailability(input.createRequest.instructorId);
    const course = getCourseById(input.createRequest.courseId);
    if (!course) throw new AssignmentError("Course not found", 404);
    const stamp = nowIso();
    request = {
      id: generateId(),
      kind: "schedule_session",
      courseId: input.createRequest.courseId,
      lessonId: input.createRequest.lessonId ?? null,
      lessonTitle: input.createRequest.lessonTitle?.trim() || `${course.code} session`,
      studentId: input.createRequest.studentId ?? null,
      instructorId: input.createRequest.instructorId,
      previousInstructorId: null,
      preferredStartsAt: input.createRequest.preferredStartsAt ?? null,
      durationMinutes: input.createRequest.durationMinutes ?? settings.defaultDurationMinutes,
      status: "scheduling_required",
      liveClassId: null,
      zoomMeetingId: null,
      conflictSummary: null,
      queuePosition: null,
      attempts: 0,
      maxAttempts: settings.maxQueueAttempts,
      autoZoom: input.createRequest.autoZoom ?? settings.autoZoom,
      notes: null,
      createdById: input.createRequest.actorId,
      createdAt: stamp,
      updatedAt: stamp,
      scheduledAt: null,
      unableReason: null,
    };
    writeAssignmentDb((db) => {
      db.requests.unshift(request!);
    });
  }

  if (!request) throw new AssignmentError("Assignment request not found", 404);

  const preferred =
    input.startsAt ??
    request.preferredStartsAt ??
    findNextOpenSlot({
      instructorId: request.instructorId,
      durationMinutes: request.durationMinutes,
    });

  if (!preferred) {
    await markUnable(request.id, "No open slot within look-ahead window", input.actorId);
    return {
      request: getRequest(request.id)!,
      queueItem: null,
      liveClassId: null,
      zoomMeetingId: null,
      conflicts: [],
      outcome: "unable_to_schedule",
    };
  }

  const endsAt = new Date(Date.parse(preferred) + request.durationMinutes * 60_000).toISOString();
  const report = detectInstructorConflicts({
    instructorId: request.instructorId,
    startsAt: preferred,
    endsAt,
  });

  writeAssignmentDb((db) => {
    const req = db.requests.find((r) => r.id === request!.id);
    if (!req) return;
    req.attempts += 1;
    req.updatedAt = nowIso();
    req.preferredStartsAt = preferred;
    req.conflictSummary = summarizeConflicts(report.conflicts) || null;
  });
  request = getRequest(request.id)!;

  if (report.hasConflict) {
    if (request.attempts >= request.maxAttempts) {
      await markUnable(
        request.id,
        summarizeConflicts(report.conflicts) || "Conflicts unresolved",
        input.actorId,
      );
      return {
        request: getRequest(request.id)!,
        queueItem: null,
        liveClassId: null,
        zoomMeetingId: null,
        conflicts: report.conflicts,
        outcome: "unable_to_schedule",
      };
    }
    const queueItem = enqueueWaiting({
      request,
      preferredStartsAt: preferred,
    });
    return {
      request: getRequest(request.id)!,
      queueItem,
      liveClassId: null,
      zoomMeetingId: null,
      conflicts: report.conflicts,
      outcome: "queued",
    };
  }

  // createLiveClass provisions Zoom meeting automatically (mock or live).
  const created = await createLiveClass({
    title: request.lessonTitle,
    description: `ATPL assignment engine session (${request.id})`,
    courseId: request.courseId,
    lessonId: request.lessonId,
    instructorId: request.instructorId,
    startsAt: preferred,
    endsAt,
    durationMinutes: request.durationMinutes,
    status: "scheduled",
    enrollStudentIds: request.studentId ? [request.studentId] : undefined,
    omitScheduleEmail: true,
    actorId: input.actorId,
  });

  if (!created) {
    await markUnable(request.id, "Failed to create live class", input.actorId);
    return {
      request: getRequest(request.id)!,
      queueItem: null,
      liveClassId: null,
      zoomMeetingId: null,
      conflicts: [],
      outcome: "unable_to_schedule",
    };
  }

  const stamp = nowIso();
  writeAssignmentDb((db) => {
    const req = db.requests.find((r) => r.id === request!.id);
    if (req) {
      req.status = "scheduled";
      req.liveClassId = created.id;
      req.zoomMeetingId = created.zoomMeetingId;
      req.scheduledAt = preferred;
      req.queuePosition = null;
      req.updatedAt = stamp;
      req.unableReason = null;
      req.conflictSummary = null;
    }
    for (const q of db.queue) {
      if (q.assignmentRequestId === request!.id && q.status === "waiting") {
        q.status = "fulfilled";
        q.updatedAt = stamp;
      }
    }
  });
  cancelOpenAssignmentRequests({
    courseId: request.courseId,
    studentId: request.studentId,
    excludeRequestId: request.id,
    reason: "Superseded after lecture was scheduled",
  });
  bumpQueuePositions(request.instructorId);

  try {
    await notifyAtplInstructorAssigned({
      instructorId: request.instructorId,
      studentId: request.studentId,
      courseId: request.courseId,
      lessonTitle: request.lessonTitle,
      scheduledAt: preferred,
      comments: request.notes,
      liveClassId: created.id,
      actorId: input.actorId,
    });
  } catch {
    // Session is stored; official assignment email is best-effort.
  }

  return {
    request: getRequest(request.id)!,
    queueItem: null,
    liveClassId: created.id,
    zoomMeetingId: created.zoomMeetingId,
    conflicts: [],
    outcome: "scheduled",
  };
}

async function markUnable(requestId: string, reason: string, actorId: string | null) {
  const stamp = nowIso();
  writeAssignmentDb((db) => {
    const req = db.requests.find((r) => r.id === requestId);
    if (req) {
      req.status = "unable_to_schedule";
      req.unableReason = reason;
      req.updatedAt = stamp;
      req.queuePosition = null;
    }
    for (const q of db.queue) {
      if (
        q.assignmentRequestId === requestId &&
        (q.status === "waiting" || q.status === "processing")
      ) {
        q.status = "failed";
        q.failureReason = reason;
        q.updatedAt = stamp;
      }
    }
  });
  const request = getRequest(requestId);
  if (request) {
    await alertUnableToSchedule({ request, reason, actorId });
  }
}

/**
 * Official ATPL journey: instructor presses Unable to Schedule after a lecture.
 * Student status becomes Scheduling Required; TKI 1 and Super Admin are emailed.
 */
export async function reportUnableToScheduleNextLecture(input: {
  liveClassId: string;
  studentId?: string | null;
  reason?: string | null;
  actorId: string;
}): Promise<{
  request: AssignmentRequest;
  studentId: string;
  notifiedUserIds: string[];
}> {
  ensureCoursesSeeded();
  ensureClassesSeeded();
  const liveClass = getLiveClass(input.liveClassId);
  if (!liveClass) throw new AssignmentError("Live class not found", 404);
  if (!liveClass.courseId) {
    throw new AssignmentError("This class is not linked to a subject", 400);
  }

  const participants = listParticipantsForClass(input.liveClassId).filter(
    (p) => p.role === "participant",
  );
  const studentId = input.studentId?.trim() || participants[0]?.userId || null;
  if (!studentId) throw new AssignmentError("Select a student", 400);
  const student = findUserById(studentId);
  if (!student || student.role !== ROLES.STUDENT) {
    throw new AssignmentError("Student not found", 404);
  }

  const reason = input.reason?.trim() || "Instructor could not book the next lecture";
  const existing =
    listAssignmentRequests({ courseId: liveClass.courseId }).find(
      (r) =>
        r.studentId === studentId &&
        (r.liveClassId === liveClass.id ||
          r.status === "scheduled" ||
          r.status === "queued" ||
          r.status === "scheduling_required"),
    ) ?? null;

  const stamp = nowIso();
  let requestId = existing?.id ?? null;
  if (existing) {
    writeAssignmentDb((db) => {
      const req = db.requests.find((r) => r.id === existing.id);
      if (!req) return;
      req.status = "scheduling_required";
      req.unableReason = reason;
      req.updatedAt = stamp;
      req.queuePosition = null;
      req.notes = req.notes
        ? `${req.notes}\nUnable to Schedule after ${liveClass.title}`
        : `Unable to Schedule after ${liveClass.title}`;
    });
    requestId = existing.id;
  } else {
    const settings = readAssignmentDb().settings;
    const request: AssignmentRequest = {
      id: generateId(),
      kind: "schedule_session",
      courseId: liveClass.courseId,
      lessonId: liveClass.lessonId,
      lessonTitle: liveClass.title,
      studentId,
      instructorId: liveClass.instructorId,
      previousInstructorId: null,
      preferredStartsAt: null,
      durationMinutes: liveClass.durationMinutes,
      status: "scheduling_required",
      liveClassId: liveClass.id,
      zoomMeetingId: liveClass.zoomMeetingId,
      conflictSummary: null,
      queuePosition: null,
      attempts: 0,
      maxAttempts: settings.maxQueueAttempts,
      autoZoom: settings.autoZoom,
      notes: `Unable to Schedule after ${liveClass.title}`,
      createdById: input.actorId,
      createdAt: stamp,
      updatedAt: stamp,
      scheduledAt: null,
      unableReason: reason,
    };
    writeAssignmentDb((db) => {
      db.requests.unshift(request);
    });
    requestId = request.id;
  }

  const request = getRequest(requestId)!;
  const notifiedUserIds = await alertUnableToSchedule({
    request,
    reason,
    actorId: input.actorId,
  });
  return { request, studentId, notifiedUserIds };
}

const NEXT_SESSION_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NEXT_SESSION_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function subjectNameFromClass(title: string, courseTitle: string | null): string {
  const prefix = `${ATPL_PACKAGE_LECTURE_TITLE} · `;
  if (title.startsWith(prefix)) return title.slice(prefix.length).trim() || title;
  const lecture = title.trim();
  if (lecture) return lecture;
  return courseTitle?.trim() || "your subject";
}

/**
 * Official ATPL journey: instructor presses Schedule Next Session after a lecture.
 * Emails the student the next date, time, join URL, and subject name.
 */
export async function scheduleNextLectureFromClass(input: {
  liveClassId: string;
  studentId?: string | null;
  studyStartDate: string;
  lectureTime: string;
  homework?: string | null;
  comments?: string | null;
  actorId: string;
}): Promise<{
  request: AssignmentRequest;
  liveClassId: string;
  studentId: string;
  subjectName: string;
  date: string;
  time: string;
  joinUrl: string | null;
}> {
  ensureCoursesSeeded();
  ensureClassesSeeded();
  const liveClass = getLiveClass(input.liveClassId);
  if (!liveClass) throw new AssignmentError("Live class not found", 404);
  if (!liveClass.courseId) {
    throw new AssignmentError("This class is not linked to a subject", 400);
  }

  const date = input.studyStartDate.trim();
  const time = input.lectureTime.trim();
  if (!NEXT_SESSION_DATE_RE.test(date) || !NEXT_SESSION_TIME_RE.test(time)) {
    throw new AssignmentError("Enter a valid date and time for the next lecture", 400);
  }
  const when = combineLocalDateAndTime(date, time);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000) {
    throw new AssignmentError("Next lecture must be in the future", 400);
  }

  const participants = listParticipantsForClass(input.liveClassId).filter(
    (p) => p.role === "participant",
  );
  const studentId = input.studentId?.trim() || participants[0]?.userId || null;
  if (!studentId) throw new AssignmentError("Select a student", 400);
  const student = findUserById(studentId);
  if (!student || student.role !== ROLES.STUDENT) {
    throw new AssignmentError("Student not found", 404);
  }

  const course = getCourseById(liveClass.courseId);
  if (atplPackageSubjectByEasaCode(easaCodeFromAtplCourseCode(course?.code))) {
    throw new AssignmentError(
      "Mark this subject complete. It does not open again. TKI 1 books the next subject.",
      400,
    );
  }
  const subjectName = subjectNameFromClass(liveClass.title, course?.title ?? null);
  const homework = input.homework?.trim() || "";
  const comments = input.comments?.trim() || "";
  const settings = readAssignmentDb().settings;
  const stamp = nowIso();
  const startsAt = when.toISOString();
  const endsAt = new Date(when.getTime() + liveClass.durationMinutes * 60_000).toISOString();

  const existing =
    listAssignmentRequests({ courseId: liveClass.courseId }).find(
      (r) =>
        r.studentId === studentId &&
        (r.status === "scheduling_required" ||
          r.status === "queued" ||
          r.status === "unable_to_schedule"),
    ) ?? null;

  const created = await createLiveClass({
    title: liveClass.title,
    description: comments || `Next session after ${liveClass.title}`,
    courseId: liveClass.courseId,
    lessonId: liveClass.lessonId,
    instructorId: liveClass.instructorId,
    startsAt,
    endsAt,
    durationMinutes: liveClass.durationMinutes,
    timezone: liveClass.timezone,
    status: "scheduled",
    enrollStudentIds: [studentId],
    actorId: input.actorId,
    omitScheduleEmail: true,
  });
  if (!created) throw new AssignmentError("Failed to create the next lecture", 500);

  const meeting = getZoomMeetingByClassId(created.id);
  const joinUrl = meeting ? appJoinUrl(created.id, meeting.zoomMeetingId) : null;
  const label = formatAtplPackageScheduleLabel(date, time);

  let requestId = existing?.id ?? null;
  if (existing) {
    writeAssignmentDb((db) => {
      const req = db.requests.find((r) => r.id === existing.id);
      if (!req) return;
      req.status = "scheduled";
      req.liveClassId = created.id;
      req.zoomMeetingId = created.zoomMeetingId;
      req.preferredStartsAt = startsAt;
      req.scheduledAt = startsAt;
      req.unableReason = null;
      req.conflictSummary = null;
      req.queuePosition = null;
      req.updatedAt = stamp;
      req.notes = [req.notes, comments || `Schedule Next Session after ${liveClass.title}`]
        .filter(Boolean)
        .join("\n");
    });
    requestId = existing.id;
  } else {
    const request: AssignmentRequest = {
      id: generateId(),
      kind: "schedule_session",
      courseId: liveClass.courseId,
      lessonId: liveClass.lessonId,
      lessonTitle: liveClass.title,
      studentId,
      instructorId: liveClass.instructorId,
      previousInstructorId: null,
      preferredStartsAt: startsAt,
      durationMinutes: liveClass.durationMinutes,
      status: "scheduled",
      liveClassId: created.id,
      zoomMeetingId: created.zoomMeetingId,
      conflictSummary: null,
      queuePosition: null,
      attempts: 1,
      maxAttempts: settings.maxQueueAttempts,
      autoZoom: settings.autoZoom,
      notes: comments || `Schedule Next Session after ${liveClass.title}`,
      createdById: input.actorId,
      createdAt: stamp,
      updatedAt: stamp,
      scheduledAt: startsAt,
      unableReason: null,
    };
    writeAssignmentDb((db) => {
      db.requests.unshift(request);
    });
    requestId = request.id;
  }

  cancelOpenAssignmentRequests({
    courseId: liveClass.courseId,
    studentId,
    excludeRequestId: requestId,
    reason: "Superseded after next lecture was scheduled",
  });

  const detailParts = [
    `Subject: ${subjectName}`,
    `Date: ${date}`,
    `Time: ${time}`,
    `When: ${label}`,
  ];
  if (homework) detailParts.push(`Homework: ${homework}`);
  if (comments) detailParts.push(`Comments: ${comments}`);

  await dispatchEmailEvent({
    event: "schedule",
    userIds: [studentId],
    to: student.email,
    subject: "Your next lecture is scheduled",
    data: {
      recipientName:
        [student.firstName, student.lastName].filter(Boolean).join(" ").trim() || student.email,
      title: subjectName,
      when: label,
      joinUrl: joinUrl ?? "",
      detail: detailParts.join(" · "),
    },
    actorId: input.actorId,
    system: true,
    meta: { liveClassId: created.id, previousLiveClassId: liveClass.id, kind: "next_session" },
  });

  if (homework) {
    await dispatchEmailEvent({
      event: "homework",
      userIds: [studentId],
      data: {
        title: subjectName,
        detail: homework,
        when: label,
      },
      actorId: input.actorId,
      meta: { liveClassId: created.id, previousLiveClassId: liveClass.id },
    });
  }

  await emitNotification({
    userId: studentId,
    type: "class.next_session",
    title: "Next lecture scheduled",
    body: `${subjectName} · ${label}`,
    actionUrl: "/student/calendar",
    email: false,
    data: {
      liveClassId: created.id,
      previousLiveClassId: liveClass.id,
      subjectName,
      date,
      time,
      joinUrl,
    },
    dedupeKey: `next-session:${created.id}:${studentId}`,
  });

  return {
    request: getRequest(requestId)!,
    liveClassId: created.id,
    studentId,
    subjectName,
    date,
    time,
    joinUrl,
  };
}

/** Process waiting queue — try to schedule each waiting item. */
export async function processWaitingQueue(actorId: string | null = "system"): Promise<{
  processed: number;
  scheduled: number;
  unable: number;
  stillWaiting: number;
}> {
  const waiting = listWaitingQueue();
  let scheduled = 0;
  let unable = 0;
  let processed = 0;

  for (const item of waiting) {
    processed += 1;
    writeAssignmentDb((db) => {
      const q = db.queue.find((x) => x.id === item.id);
      if (q) {
        q.status = "processing";
        q.lastCheckedAt = nowIso();
        q.updatedAt = nowIso();
      }
    });

    const nextStart =
      item.preferredStartsAt && Date.parse(item.preferredStartsAt) > Date.now()
        ? item.preferredStartsAt
        : findNextOpenSlot({
            instructorId: item.instructorId,
            durationMinutes: item.durationMinutes,
          });

    const result = await scheduleAssignmentSession({
      requestId: item.assignmentRequestId,
      startsAt: nextStart ?? undefined,
      actorId: actorId ?? "system",
    });

    if (result.outcome === "scheduled") scheduled += 1;
    else if (result.outcome === "unable_to_schedule") unable += 1;
    else {
      writeAssignmentDb((db) => {
        const q = db.queue.find((x) => x.id === item.id);
        if (q && q.status === "processing") {
          q.status = "waiting";
          q.updatedAt = nowIso();
        }
      });
    }
  }

  return {
    processed,
    scheduled,
    unable,
    stillWaiting: listWaitingQueue().length,
  };
}

export function getInstructorCalendar(
  instructorId: string,
  range?: { from?: string; to?: string },
): {
  instructorId: string;
  instructorName: string;
  availability: ReturnType<typeof listAvailabilityWindows>;
  blocks: ReturnType<typeof listAvailabilityBlocks>;
  events: InstructorCalendarEvent[];
  queue: WaitingQueueItem[];
} {
  assertInstructor(instructorId);
  ensureClassesSeeded();
  ensureDefaultAvailability(instructorId);
  const user = findUserById(instructorId)!;
  const from = range?.from ? Date.parse(range.from) : Date.now() - 7 * 86_400_000;
  const to = range?.to ? Date.parse(range.to) : Date.now() + 21 * 86_400_000;

  const events: InstructorCalendarEvent[] = [];

  for (const c of listLiveClasses({ instructorId, pageSize: 200 }).data) {
    const start = Date.parse(c.startsAt);
    if (start < from || start > to) continue;
    events.push({
      id: `class-${c.id}`,
      title: c.title,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      type: "live_class",
      status: c.status,
      courseId: c.courseId,
      liveClassId: c.id,
      assignmentRequestId: null,
    });
  }

  for (const b of readBookingsDb().bookings) {
    if (b.instructorId !== instructorId) continue;
    if (b.status === "cancelled") continue;
    const start = Date.parse(b.startsAt);
    if (start < from || start > to) continue;
    events.push({
      id: `booking-${b.id}`,
      title: b.title || b.sessionTypeName,
      startsAt: b.startsAt,
      endsAt: b.endsAt,
      type: "booking",
      status: b.status,
      courseId: null,
      liveClassId: null,
      assignmentRequestId: null,
    });
  }

  for (const block of listAvailabilityBlocks(instructorId)) {
    const start = Date.parse(block.startsAt);
    if (start < from || start > to) continue;
    events.push({
      id: `block-${block.id}`,
      title: block.reason,
      startsAt: block.startsAt,
      endsAt: block.endsAt,
      type: "block",
      status: "blocked",
      courseId: null,
      liveClassId: null,
      assignmentRequestId: null,
    });
  }

  for (const req of listAssignmentRequests({ instructorId })) {
    if (req.status !== "queued" && req.status !== "scheduling_required") continue;
    const start = req.preferredStartsAt ? Date.parse(req.preferredStartsAt) : NaN;
    if (!Number.isNaN(start) && (start < from || start > to)) continue;
    events.push({
      id: `req-${req.id}`,
      title: `${req.lessonTitle} (${req.status})`,
      startsAt: req.preferredStartsAt ?? req.createdAt,
      endsAt: req.preferredStartsAt
        ? new Date(Date.parse(req.preferredStartsAt) + req.durationMinutes * 60_000).toISOString()
        : req.createdAt,
      type: "queue",
      status: req.status,
      courseId: req.courseId,
      liveClassId: req.liveClassId,
      assignmentRequestId: req.id,
    });
  }

  events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return {
    instructorId,
    instructorName: [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.email,
    availability: listAvailabilityWindows(instructorId),
    blocks: listAvailabilityBlocks(instructorId),
    events,
    queue: listWaitingQueue(instructorId),
  };
}

function isFixtureAccount(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase().endsWith(".test");
}

export function getAssignmentEngineSnapshot() {
  ensureCoursesSeeded();
  reconcileDuplicateOpenAssignmentRequests();
  const instructors = listUsersByRole(ROLES.INSTRUCTOR).filter(
    (user) => !isFixtureAccount(user.email),
  );
  const requests = listAssignmentRequests().filter((request) => {
    const student = request.studentId ? findUserById(request.studentId) : null;
    return !isFixtureAccount(student?.email);
  });
  const requestById = new Map(requests.map((request) => [request.id, request]));
  const queue = listWaitingQueue().flatMap((item) => {
    const request = requestById.get(item.assignmentRequestId);
    if (!request || request.status !== "queued") return [];
    const course = getCourseById(request.courseId);
    const instructor = findUserById(request.instructorId);
    const student = request.studentId ? findUserById(request.studentId) : null;
    return [
      {
        ...item,
        lessonTitle: request.lessonTitle,
        courseCode: course?.code ?? null,
        courseTitle: course?.title ?? null,
        instructorName: displayName(instructor),
        studentName: student ? displayName(student) : null,
      },
    ];
  });
  const openRequests = requests.filter((request) => isOpenAssignmentStatus(request.status));
  const recentClosed = requests
    .filter((request) => !isOpenAssignmentStatus(request.status))
    .slice(0, 20);
  return {
    settings: readAssignmentDb().settings,
    counts: {
      instructors: instructors.length,
      requests: requests.length,
      schedulingRequired: requests.filter((r) => r.status === "scheduling_required").length,
      queued: requests.filter((r) => r.status === "queued").length,
      scheduled: requests.filter((r) => r.status === "scheduled").length,
      unable: requests.filter((r) => r.status === "unable_to_schedule").length,
      waitingQueue: queue.length,
    },
    instructors: instructors.map((u) => ({
      id: u.id,
      name: [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.email,
      email: u.email,
      windows: listAvailabilityWindows(u.id).length,
      openRequests: requests.filter(
        (r) =>
          r.instructorId === u.id && (r.status === "scheduling_required" || r.status === "queued"),
      ).length,
    })),
    recentRequests: [...openRequests, ...recentClosed].map((request) => {
      const course = getCourseById(request.courseId);
      const instructor = findUserById(request.instructorId);
      const student = request.studentId ? findUserById(request.studentId) : null;
      return {
        ...request,
        courseCode: course?.code ?? null,
        courseTitle: course?.title ?? null,
        instructorName: instructor ? displayName(instructor) : null,
        studentName: student ? displayName(student) : null,
      };
    }),
    queue,
    atplCourses: readCoursesDb()
      .courses.filter((c) => !c.deletedAt && /^ATPL-/i.test(c.code))
      .map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        primaryInstructorId: c.primaryInstructorId,
      })),
  };
}
