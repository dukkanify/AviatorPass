import { describe, expect, it } from "vitest";

import {
  assignmentNextStep,
  assignmentStatusLabel,
  assignmentWorkloadLabel,
  cleanEventTitle,
  eventTypeLabel,
  formatEventWhen,
  humanConflictLines,
  kindLabel,
  requestPriority,
} from "@/features/assignment/lib/request-display";

describe("assignment request display", () => {
  it("humanizes technical conflict summaries for management", () => {
    expect(
      humanConflictLines(
        "outside_availability: Outside instructor availability window; live_class: ATPL lecture · Instrumentation",
      ),
    ).toEqual([
      "Preferred time is outside this instructor's available hours, pick another time or instructor.",
      'Overlaps live class "ATPL lecture · Instrumentation", choose a free slot on the calendar.',
    ]);
  });

  it("hides raw blocking-class ids in conflict labels", () => {
    expect(humanConflictLines("live_class: Blocking class 1793637043043")).toEqual([
      'Overlaps live class "another live class", choose a free slot on the calendar.',
    ]);
  });

  it("labels kinds and prioritizes blocked requests first", () => {
    expect(kindLabel("reassign")).toBe("Reassign");
    expect(requestPriority("queued", false)).toBeGreaterThan(
      requestPriority("scheduling_required", true),
    );
  });

  it("formats calendar events for management scanning", () => {
    expect(eventTypeLabel("live_class")).toBe("Live class");
    expect(cleanEventTitle("Zoom Classroom UAT · 12:43 GST")).toBe("Zoom Classroom UAT");
    expect(formatEventWhen("2026-10-30T16:41:48.000Z")).toMatch(/\d{2}\/\d{2}\/2026/);
  });

  it("names the real lecture status and the next action", () => {
    expect(assignmentStatusLabel("scheduling_required")).toBe("Needs a time");
    expect(assignmentStatusLabel("queued")).toBe("Waiting for a slot");
    expect(assignmentStatusLabel("unable_to_schedule")).toBe("Could not schedule");
    expect(assignmentWorkloadLabel({ schedulingRequired: 16, waitingQueue: 20, unable: 0 })).toBe(
      "16 need a time · 20 waiting for a slot",
    );
    const next = assignmentNextStep({ schedulingRequired: 16, waitingQueue: 20, unable: 0 });
    expect(next.label).toBe("Set lecture times");
    expect(next.detail).toMatch(/16 lectures already have an instructor/);
    expect(next.detail).not.toMatch(/blocked|conflict/i);
    expect(next.href).toBe("#recent-requests");
  });
});
