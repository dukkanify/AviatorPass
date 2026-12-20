import { describe, expect, it } from "vitest";

import { findUserByEmail, toUserProfile } from "@/services/auth/store";
import { lookupAdminQuestion } from "@/services/ai/admin-lookup";
import { platformGuide } from "@/services/ai/platform-guide";
import { aiSearch } from "@/services/ai/search-service";
import { generateAssistantReply } from "@/services/ai/provider";

function admin() {
  const user = findUserByEmail("admin@aviatorpass.com");
  if (!user) throw new Error("admin demo user missing");
  return toUserProfile(user);
}

function student() {
  const user = findUserByEmail("student@aviatorpass.com");
  if (!user) throw new Error("student demo user missing");
  return toUserProfile(user);
}

describe("admin AI records", () => {
  it("says a missing course is not on record", () => {
    const lookup = lookupAdminQuestion(admin(), "Where is the helicopter course?");
    expect(lookup.topic).toBe("courses");
    expect(lookup.answer).toMatch(/No course on record/i);
    expect(lookup.answer).not.toMatch(/live class/i);
    expect(lookup.results[0]?.title).toMatch(/No course on record/i);
  });

  it("answers open support tickets from records", () => {
    const lookup = lookupAdminQuestion(admin(), "How many open support tickets?");
    expect(lookup.topic).toBe("support");
    expect(lookup.answer).toMatch(/support ticket/i);
  });

  it("does not replace an unknown admin search with class stats", () => {
    const search = aiSearch(admin(), "helicopter course");
    expect(search.interpretation).not.toMatch(/live class/i);
    expect(search.results.map((row) => row.title).join(" ")).toMatch(/No course on record/i);
  });

  it("tells an admin who reschedules and who assigns the instructor", () => {
    const guide = platformGuide(admin(), "Who can reschedule a class and assign the instructor?");
    expect(guide?.answer).toMatch(/Reschedule \+1 day/);
    expect(guide?.answer).toMatch(/Chief Ground Instructor/);
    expect(guide?.answer).toMatch(/Assignment Engine/);
    expect(guide?.answer).not.toMatch(/Students cannot/);
  });

  it("tells a student they cannot reschedule or assign", () => {
    const guide = platformGuide(student(), "مين يقدر يعيد جدولة الكورس وتعيين المدرب؟");
    expect(guide?.answer).toMatch(/Students cannot reschedule/);
    expect(guide?.answer).toMatch(/Chief Ground Instructor/);
  });

  it("leaves a course lookup on the record path", () => {
    expect(platformGuide(admin(), "Where is the helicopter course?")).toBeNull();
  });

  it("uses the record answer in admin chat", () => {
    const reply = generateAssistantReply({
      message: "Show unpaid invoices",
      persona: "admin",
      intent: "search",
      context: {
        persona: "admin",
        enrolledCourses: [],
        recentLessons: [],
        quizAvg: 0,
        goals: [],
        liveUpcoming: 3,
        roleLabel: "Admin",
        recordAnswer: "No unpaid invoices on record.",
      },
    });
    expect(reply).toBe("No unpaid invoices on record.");
  });
});
