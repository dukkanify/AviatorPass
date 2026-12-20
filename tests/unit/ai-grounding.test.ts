import { describe, expect, it } from "vitest";

import {
  describeActiveAtplLecture,
  EMPTY_ATPL_PACKAGE_SCHEDULE,
} from "@/constants/atpl-complete-package";
import { detectIntent, generateAssistantReply } from "@/services/ai/provider";
import type { AiUserContext } from "@/types/ai";

const studentCtx: AiUserContext = {
  persona: "student",
  enrolledCourses: [{ id: "c1", title: "Air Law", code: "010", progress: 42 }],
  recentLessons: [],
  quizAvg: 68,
  goals: [],
  liveUpcoming: 1,
  roleLabel: "Student",
  packageOwned: true,
  nextSubjectTitle: "Aircraft General Knowledge",
  nextLectureLabel: "22 Dec 2026, 18:00",
  firstLectureLabel: "01 Dec 2026, 17:00",
  scheduleNotice: "Schedule confirmed with your instructor.",
  countryCode: "EG",
  timeZone: "Africa/Cairo",
};

describe("AI grounding replies", () => {
  it("routes next-lecture questions to search intent", () => {
    expect(detectIntent("When is my next lecture?", "student")).toBe("search");
    expect(detectIntent("امتى المحاضرة الجاية؟", "student")).toBe("search");
  });

  it("answers schedule questions from package context", () => {
    const reply = generateAssistantReply({
      message: "When is my next lecture?",
      persona: "student",
      intent: "search",
      context: studentCtx,
    });
    expect(reply).toMatch(/Aircraft General Knowledge/);
    expect(reply).toMatch(/22 Dec 2026/);
    expect(reply).toMatch(/Africa\/Cairo/);
    expect(reply).toMatch(/Schedule answer/);
  });

  it("names the opening lecture, not the locked following subject", () => {
    const opening = {
      ...EMPTY_ATPL_PACKAGE_SCHEDULE,
      packageOwned: true,
      scheduleProvisional: false,
      firstLectureSubjectCode: "022",
      firstLectureSubjectTitle: "Instrumentation",
      firstLectureLiveClassId: "class-022",
      confirmedFirstLectureLabel: "21/12/2026, 16:11",
      nextSubjectCode: "061",
      nextSubjectTitle: "General Navigation",
      nextSubjectStatus: "locked" as const,
      nextLectureLabel: null,
      subjects: [
        {
          code: "022",
          title: "Instrumentation",
          shortDescription: "",
          status: "in_progress" as const,
          opening: true,
        },
      ],
    };
    expect(describeActiveAtplLecture(opening)).toBe("022 Instrumentation · 21/12/2026, 16:11");

    const reply = generateAssistantReply({
      message: "When is my next lecture?",
      persona: "student",
      intent: "search",
      context: {
        ...studentCtx,
        nextSubjectTitle: "General Navigation",
        nextLectureLabel: null,
        firstLectureLabel: "21/12/2026, 16:11",
        activeLectureLabel: describeActiveAtplLecture(opening),
      },
    });
    expect(reply).toMatch(
      /Schedule answer:\*\* Next lecture: 022 Instrumentation · 21\/12\/2026, 16:11/,
    );
    expect(reply).not.toMatch(/Next lecture: General Navigation/);
  });

  it("does not invent enrollments when none exist", () => {
    const reply = generateAssistantReply({
      message: "What should I study?",
      persona: "student",
      intent: "recommend",
      context: { ...studentCtx, enrolledCourses: [], packageOwned: false, nextLectureLabel: null },
    });
    expect(reply).toMatch(/No enrolled courses/);
  });
});
