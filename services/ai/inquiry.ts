/**
 * Every chat question gets an answer: the stored record, or a plain not-available line.
 * Schedule questions stay with the lecture context already on the student record.
 */

import { ROLES } from "@/constants/roles";
import { canUseAdminInsights } from "@/services/ai/access";
import { lookupAdminQuestion } from "@/services/ai/admin-lookup";
import { lookupCourseQuestion } from "@/services/ai/course-record";
import { platformGuide } from "@/services/ai/platform-guide";
import type { UserProfile } from "@/types";

const SCHEDULE =
  /\b(next lecture|my schedule|first lecture|when is my|timetable|package schedule)\b|محاضر|امتى|إمتى|متى|الجدول/iu;

export function answerInquiry(user: UserProfile, query: string): string | null {
  const guide = platformGuide(user, query);
  if (guide) return guide.answer;
  if (user.role === ROLES.STUDENT && SCHEDULE.test(query)) return null;
  if (user.role !== ROLES.STUDENT && canUseAdminInsights(user)) {
    return lookupAdminQuestion(user, query).answer;
  }
  const course = lookupCourseQuestion(user, query);
  if (course) return course.answer;
  const asked = query.trim().replace(/\s+/g, " ").slice(0, 180);
  return [
    "Not available.",
    `Nothing on record for “${asked}”.`,
    user.role === ROLES.STUDENT
      ? "I can answer from your courses, your schedule, the pages on this account, and a lesson that is stored."
      : "I can answer from the left-menu pages, the steps for this account, and courses, classes, students, instructors, invoices, refunds, and support tickets.",
  ].join("\n");
}
