/**
 * Convert academy (Kuwait) mock-exam wall-clock hours into the viewer's local zone.
 */

import {
  formatZonedDateTime,
  partsInZone,
  todayInZone,
  weekdayInZone,
  zonedWallTimeToUtc,
} from "@/lib/datetime/zoned";
import { timeZoneForCountry } from "@/features/learning/components/student-dashboard/student-dashboard-utils";
import type { MockExamWorkingHours } from "@/types/mock-exams";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** HH:mm in the given IANA zone. */
export function formatZonedClock(date: Date, timeZone: string): string {
  const p = partsInZone(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Short city-style label from an IANA zone (`Africa/Cairo` → `Cairo`). */
export function zoneCityLabel(timeZone: string): string {
  const leaf = timeZone.split("/").pop() ?? timeZone;
  return leaf.replace(/_/g, " ");
}

/**
 * Resolve the viewer's display timezone.
 * Country (product rule) wins; otherwise browser zone; academy as last resort.
 */
export function resolveViewerTimeZone(input?: {
  countryCode?: string | null;
  profileTimeZone?: string | null;
  browserTimeZone?: string | null;
  academyTimeZone?: string | null;
}): string {
  const country = (input?.countryCode ?? "").trim();
  if (country) return timeZoneForCountry(country);

  const browser = (input?.browserTimeZone ?? "").trim();
  if (browser.includes("/")) {
    try {
      Intl.DateTimeFormat("en-GB", { timeZone: browser }).format(new Date());
      return browser;
    } catch {
      /* fall through */
    }
  }

  const profile = (input?.profileTimeZone ?? "").trim();
  if (profile.includes("/")) {
    try {
      Intl.DateTimeFormat("en-GB", { timeZone: profile }).format(new Date());
      return profile;
    } catch {
      /* fall through */
    }
  }

  return input?.academyTimeZone?.trim() || "Asia/Kuwait";
}

export function browserTimeZone(): string | null {
  if (typeof Intl === "undefined") return null;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** Find a calendar date in `timeZone` that falls on `weekday` (0=Sun … 6=Sat). */
export function ymdForWeekdayInZone(weekday: number, timeZone: string, from = new Date()): string {
  for (let i = 0; i < 14; i += 1) {
    const probe = new Date(from.getTime() + i * 86_400_000);
    if (weekdayInZone(probe, timeZone) === weekday) {
      return todayInZone(timeZone, probe);
    }
  }
  return todayInZone(timeZone, from);
}

export function convertAcademyHoursToViewer(input: {
  weekday: number;
  startHour: number;
  endHour: number;
  academyTimeZone: string;
  viewerTimeZone: string;
}): {
  startLabel: string;
  endLabel: string;
  startUtc: Date;
  endUtc: Date;
} {
  const ymd = ymdForWeekdayInZone(input.weekday, input.academyTimeZone);
  const startUtc = zonedWallTimeToUtc(ymd, input.startHour, 0, input.academyTimeZone);
  const endUtc = zonedWallTimeToUtc(ymd, input.endHour, 0, input.academyTimeZone);
  return {
    startLabel: formatZonedClock(startUtc, input.viewerTimeZone),
    endLabel: formatZonedClock(endUtc, input.viewerTimeZone),
    startUtc,
    endUtc,
  };
}

function academyHourRange(row?: MockExamWorkingHours) {
  if (!row) return "-";
  return `${pad(row.startHour)}:00–${pad(row.endHour)}:00`;
}

export function workingHoursLocalSummary(
  hours: MockExamWorkingHours[],
  academyTimeZone: string,
  viewerTimeZone: string,
): {
  weekday: string;
  weekend: string;
  academyWeekday: string;
  academyWeekend: string;
  viewerLabel: string;
  academyLabel: string;
  sameZone: boolean;
} {
  const weekdayRow = hours.find((h) => h.weekday === 1 && h.active);
  const weekendRow =
    hours.find((h) => h.weekday === 6 && h.active) ??
    hours.find((h) => h.weekday === 0 && h.active);

  const fmtLocal = (row?: MockExamWorkingHours) => {
    if (!row) return "-";
    const local = convertAcademyHoursToViewer({
      weekday: row.weekday,
      startHour: row.startHour,
      endHour: row.endHour,
      academyTimeZone,
      viewerTimeZone,
    });
    return `${local.startLabel}–${local.endLabel}`;
  };

  return {
    weekday: fmtLocal(weekdayRow),
    weekend: fmtLocal(weekendRow),
    academyWeekday: academyHourRange(weekdayRow),
    academyWeekend: academyHourRange(weekendRow),
    viewerLabel: zoneCityLabel(viewerTimeZone),
    academyLabel: zoneCityLabel(academyTimeZone),
    sameZone: viewerTimeZone === academyTimeZone,
  };
}

export function formatSlotInViewer(startsAt: string, viewerTimeZone: string): string {
  return new Date(startsAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: viewerTimeZone,
  });
}

export function formatDateTimeInViewer(startsAt: string, viewerTimeZone: string): string {
  return formatZonedDateTime(new Date(startsAt), viewerTimeZone);
}
