export function kindLabel(kind: string): string {
  if (kind === "reassign") return "Reassign";
  if (kind === "schedule_session") return "Schedule session";
  return "Assign";
}

export function assignmentStatusLabel(status: string): string {
  const value = status.toLowerCase();
  if (value === "scheduling_required") return "Needs a time";
  if (value === "queued" || value === "waiting" || value === "processing")
    return "Waiting for a slot";
  if (value === "scheduled" || value === "fulfilled") return "Scheduled";
  if (value === "unable_to_schedule" || value === "failed") return "Could not schedule";
  if (value === "cancelled") return "Cancelled";
  return status.replaceAll("_", " ");
}

export function assignmentNextStep(counts: {
  schedulingRequired: number;
  waitingQueue: number;
  unable: number;
}): { href: string; label: string; detail: string } {
  if (counts.unable > 0) {
    const n = counts.unable;
    return {
      href: "#recent-requests",
      label: "Review lectures that could not be scheduled",
      detail: `${n} ${n === 1 ? "lecture" : "lectures"} could not be scheduled. Open the list, read the reason, then Retry schedule or choose another instructor.`,
    };
  }
  if (counts.schedulingRequired > 0) {
    const n = counts.schedulingRequired;
    return {
      href: "#recent-requests",
      label: "Set lecture times",
      detail: `${n} ${n === 1 ? "lecture already has" : "lectures already have"} an instructor and still ${n === 1 ? "needs" : "need"} a time. Open the list and Retry schedule, or set a preferred time in Assign.`,
    };
  }
  if (counts.waitingQueue > 0) {
    const n = counts.waitingQueue;
    return {
      href: "#waiting-queue",
      label: "Process the waiting queue",
      detail: `${n} ${n === 1 ? "lecture is" : "lectures are"} waiting for a free instructor slot. Open Waiting queue and press Process queue.`,
    };
  }
  return {
    href: "#assign-action",
    label: "Assign an instructor",
    detail: "Choose the subject and instructor, then Assign, Reassign, or Schedule + Zoom.",
  };
}

export function assignmentWorkloadLabel(counts: {
  schedulingRequired: number;
  waitingQueue: number;
  unable: number;
}): string {
  const parts: string[] = [];
  if (counts.unable > 0) {
    parts.push(
      counts.unable === 1 ? "1 could not be scheduled" : `${counts.unable} could not be scheduled`,
    );
  }
  if (counts.schedulingRequired > 0) {
    parts.push(
      counts.schedulingRequired === 1
        ? "1 needs a time"
        : `${counts.schedulingRequired} need a time`,
    );
  }
  if (counts.waitingQueue > 0) {
    parts.push(
      counts.waitingQueue === 1
        ? "1 waiting for a slot"
        : `${counts.waitingQueue} waiting for a slot`,
    );
  }
  return parts.length ? parts.join(" · ") : "Nothing waiting";
}

/** Drop raw ids / placeholder titles so operators see a readable name. */
export function cleanConflictLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return "another session";
  if (/^blocking class\b/i.test(trimmed) || /^class[_\s-]?\d+$/i.test(trimmed)) {
    return "another live class";
  }
  if (/^\d{10,}$/.test(trimmed)) return "another session";
  return cleanEventTitle(trimmed);
}

export function humanConflictLines(summary: string | null | undefined): string[] {
  if (!summary?.trim()) return [];
  return summary
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [source, ...rest] = part.split(":");
      const sourceText = (source ?? "").trim();
      const label = cleanConflictLabel(rest.join(":").trim() || sourceText);
      const key = sourceText.toLowerCase();
      if (key === "outside_availability") {
        return "Preferred time is outside this instructor's available hours, pick another time or instructor.";
      }
      if (key === "live_class") {
        return `Overlaps live class "${label}", choose a free slot on the calendar.`;
      }
      if (key === "booking") {
        return `Overlaps booking "${label}", choose a free slot on the calendar.`;
      }
      if (key === "availability_block") {
        return `Instructor is blocked ("${label}"), pick another time.`;
      }
      return label;
    });
}

export function requestPriority(status: string, hasConflict: boolean): number {
  const value = status.toLowerCase();
  if (value.includes("unable") || hasConflict) return 0;
  if (value.includes("scheduling_required")) return 1;
  if (value.includes("queued")) return 2;
  if (value.includes("scheduled")) return 3;
  return 4;
}

export function eventTypeLabel(type: string): string {
  const value = type.toLowerCase();
  if (value === "live_class") return "Live class";
  if (value === "booking") return "Booking";
  if (value === "availability") return "Availability";
  if (value === "block") return "Blocked";
  if (value === "queue") return "Queue hold";
  return type.replaceAll("_", " ");
}

export function cleanEventTitle(title: string): string {
  // Drop trailing clock stamps like "· 12:43 GST", keep subject suffixes.
  return title.replace(/\s*·\s*\d{1,2}:\d{2}(?:\s*[A-Z]{2,5})?\s*$/u, "").trim() || title.trim();
}

export function formatEventWhen(startsAt: string, endsAt?: string | null): string {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return startsAt;
  const date = start.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const time = start.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  if (!endsAt) return `${date} · ${time}`;
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return `${date} · ${time}`;
  const endTime = end.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${date} · ${time}-${endTime}`;
}

export function eventDayKey(startsAt: string): string {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return startsAt;
  return start.toISOString().slice(0, 10);
}
