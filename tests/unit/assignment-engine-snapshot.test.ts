import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ROLES } from "@/constants/roles";
import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { findUserByEmail, readAuthDb, writeAuthDb } from "@/services/auth/store";
import { ensureCoursesSeeded } from "@/services/courses/seed";
import { readCoursesDb } from "@/services/courses/store";
import { getAssignmentEngineSnapshot } from "@/services/assignment/engine";
import { resetAssignmentDbCache, writeAssignmentDb } from "@/services/assignment/store";
import type { AssignmentRequest, WaitingQueueItem } from "@/types/assignment";

function request(
  partial: Partial<AssignmentRequest> & Pick<AssignmentRequest, "id" | "status">,
): AssignmentRequest {
  const now = "2026-12-20T10:00:00.000Z";
  return {
    kind: "assign",
    courseId: partial.courseId ?? "course",
    lessonId: null,
    lessonTitle: "ATPL coaching session",
    studentId: partial.studentId ?? null,
    instructorId: partial.instructorId ?? "instructor",
    previousInstructorId: null,
    preferredStartsAt: null,
    durationMinutes: 60,
    liveClassId: null,
    zoomMeetingId: null,
    conflictSummary: null,
    queuePosition: null,
    attempts: 0,
    maxAttempts: 5,
    autoZoom: true,
    notes: null,
    createdById: null,
    createdAt: partial.createdAt ?? now,
    updatedAt: now,
    scheduledAt: null,
    unableReason: null,
    ...partial,
  };
}

describe("assignment engine snapshot", () => {
  beforeEach(() => {
    ensureDemoUsersSeeded();
    ensureCoursesSeeded();
    resetAssignmentDbCache();
    writeAssignmentDb((db) => {
      db.requests = [];
      db.queue = [];
    });
  });

  afterEach(() => {
    writeAuthDb((db) => {
      db.users = db.users.filter((user) => user.id !== "fixture-student-assignment");
    });
    writeAssignmentDb((db) => {
      db.requests = [];
      db.queue = [];
    });
  });

  it("shows live lecture names and hides fixture or stale queue rows", () => {
    const course = readCoursesDb().courses.find(
      (row) => row.code === "ATPL-010" && !row.deletedAt,
    )!;
    const instructor = readAuthDb().users.find((user) => user.role === ROLES.INSTRUCTOR)!;
    const student = findUserByEmail("student@aviatorpass.com")!;
    const otherStudent = findUserByEmail("student.two@aviatorpass.com")!;
    const fixtureId = "fixture-student-assignment";
    writeAuthDb((db) => {
      if (db.users.some((user) => user.id === fixtureId)) return;
      db.users.push({
        ...student,
        id: fixtureId,
        email: "fixture.student@example.test",
      });
    });

    const liveQueued = request({
      id: "req-live-queued",
      status: "queued",
      courseId: course.id,
      instructorId: instructor.id,
      studentId: student.id,
      lessonTitle: "Air Law lecture",
    });
    const needsTime = request({
      id: "req-needs-time",
      status: "scheduling_required",
      courseId: course.id,
      instructorId: instructor.id,
      studentId: otherStudent.id,
      createdAt: "2026-12-01T10:00:00.000Z",
    });
    const fixtureQueued = request({
      id: "req-fixture-queued",
      status: "queued",
      courseId: course.id,
      instructorId: instructor.id,
      studentId: fixtureId,
    });
    const staleQueue: WaitingQueueItem = {
      id: "queue-stale",
      assignmentRequestId: "missing-request",
      instructorId: instructor.id,
      courseId: course.id,
      preferredStartsAt: null,
      durationMinutes: 60,
      priority: 1,
      status: "waiting",
      enqueuedAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
      lastCheckedAt: null,
      failureReason: null,
    };

    writeAssignmentDb((db) => {
      db.requests = [
        needsTime,
        liveQueued,
        fixtureQueued,
        ...Array.from({ length: 25 }, (_, index) =>
          request({
            id: `req-scheduled-${index}`,
            status: "scheduled",
            courseId: course.id,
            instructorId: instructor.id,
            studentId: student.id,
            createdAt: `2026-12-21T10:${String(index).padStart(2, "0")}:00.000Z`,
          }),
        ),
      ];
      db.queue = [
        {
          ...staleQueue,
          id: "queue-live",
          assignmentRequestId: liveQueued.id,
        },
        {
          ...staleQueue,
          id: "queue-fixture",
          assignmentRequestId: fixtureQueued.id,
        },
        staleQueue,
      ];
    });

    const snapshot = getAssignmentEngineSnapshot();
    expect(snapshot.counts.schedulingRequired).toBe(1);
    expect(snapshot.counts.waitingQueue).toBe(1);
    expect(snapshot.queue).toHaveLength(1);
    expect(snapshot.queue[0]?.courseCode).toBe("ATPL-010");
    expect(snapshot.queue[0]?.studentName).toBeTruthy();
    expect(snapshot.queue[0]?.instructorName).toBeTruthy();
    expect(snapshot.recentRequests.some((row) => row.id === "req-needs-time")).toBe(true);
    expect(snapshot.recentRequests.some((row) => row.id === "req-fixture-queued")).toBe(false);
    expect(snapshot.queue.some((row) => row.assignmentRequestId === "missing-request")).toBe(false);
  });
});
