import { describe, expect, it } from "vitest";

import {
  convertAcademyHoursToViewer,
  resolveViewerTimeZone,
  workingHoursLocalSummary,
} from "@/features/mock-exams/lib/local-hours";
import type { MockExamWorkingHours } from "@/types/mock-exams";

const HOURS: MockExamWorkingHours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
  const isWeekend = weekday === 0 || weekday === 6;
  return {
    weekday,
    startHour: isWeekend ? 9 : 17,
    endHour: isWeekend ? 18 : 20,
    active: true,
  };
});

describe("mock exam local hours", () => {
  it("maps student country to IANA timezone", () => {
    expect(resolveViewerTimeZone({ countryCode: "EG" })).toBe("Africa/Cairo");
    expect(resolveViewerTimeZone({ countryCode: "AE" })).toBe("Asia/Dubai");
    expect(resolveViewerTimeZone({ countryCode: "KW" })).toBe("Asia/Kuwait");
  });

  it("converts Kuwait weekday hours to Cairo (UTC+2 vs UTC+3)", () => {
    const local = convertAcademyHoursToViewer({
      weekday: 1,
      startHour: 17,
      endHour: 20,
      academyTimeZone: "Asia/Kuwait",
      viewerTimeZone: "Africa/Cairo",
    });
    expect(local.startLabel).toBe("16:00");
    expect(local.endLabel).toBe("19:00");
  });

  it("converts Kuwait weekday hours to Dubai (UTC+4)", () => {
    const local = convertAcademyHoursToViewer({
      weekday: 1,
      startHour: 17,
      endHour: 20,
      academyTimeZone: "Asia/Kuwait",
      viewerTimeZone: "Asia/Dubai",
    });
    expect(local.startLabel).toBe("18:00");
    expect(local.endLabel).toBe("21:00");
  });

  it("summarizes weekday and weekend ranges in viewer time", () => {
    const summary = workingHoursLocalSummary(HOURS, "Asia/Kuwait", "Africa/Cairo");
    expect(summary.weekday).toBe("16:00–19:00");
    expect(summary.weekend).toBe("08:00–17:00");
    expect(summary.academyWeekday).toBe("17:00–20:00");
    expect(summary.academyWeekend).toBe("09:00–18:00");
    expect(summary.viewerLabel).toBe("Cairo");
    expect(summary.sameZone).toBe(false);
  });
});
