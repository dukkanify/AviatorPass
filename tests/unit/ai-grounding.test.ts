import { describe, expect, it } from "vitest";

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
