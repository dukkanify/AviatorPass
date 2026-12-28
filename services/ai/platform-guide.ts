/**
 * Short, role-accurate answers for duties, reschedule, and instructor assignment.
 * Returns null when the question is a record lookup instead.
 */

import { howToGuide } from "@/services/ai/how-to";
import { platformGlossary, platformPageAnswer } from "@/services/ai/platform-glossary";
import { describeActiveAtplLecture } from "@/constants/atpl-complete-package";
import { ROLES } from "@/constants/roles";
import { getCalendarEventsForUser } from "@/services/classes/calendar-service";
import {
  getCgiDashboardSnapshot,
  getStudentAtplPackageSchedule,
} from "@/services/cgi/journey-service";
import type { AiSearchResult } from "@/types/ai";
import type { UserProfile } from "@/types";

export type PlatformGuide = {
  answer: string;
  results: AiSearchResult[];
};

const ROLE_DUTIES = [
  "Student: own courses, schedule, mock exams, billing, and support. Cannot reschedule a class or assign an instructor.",
  "Instructor: own classes, attendance, quizzes, certificates, and wallet. Can reschedule only classes they teach or assist.",
  "Chief Ground Instructor: assigns the ATPL instructor, confirms the first lecture, opens the next subject, and can reschedule any class. Page: Assignment Engine.",
  "Admin: runs students, instructors, courses, classes, payments, and support. Opens Assignment Engine to assign the ATPL instructor. Can create a class with a chosen instructor and move an existing class one day forward.",
  "Super Admin: every account from Users, platform settings, Assignment Engine, and the admin tools.",
].join("\n");

function hrefFor(user: UserProfile) {
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "/cgi/assignment";
  if (user.role === ROLES.INSTRUCTOR) return "/instructor/schedule";
  if (user.role === ROLES.STUDENT) return "/student/schedule";
  if (user.role === ROLES.SUPER_ADMIN) return "/super-admin/classes";
  return "/admin/schedule";
}

function assignmentHref(user: UserProfile) {
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "/cgi/assignment";
  if (user.role === ROLES.SUPER_ADMIN) return "/super-admin/assignment";
  if (user.role === ROLES.ADMIN) return "/admin/assignment";
  return hrefFor(user);
}

function pack(
  user: UserProfile,
  title: string,
  answer: string,
  href = hrefFor(user),
): PlatformGuide {
  return {
    answer,
    results: [
      {
        type: "guide",
        id: "platform-guide",
        title,
        href,
        snippet: answer,
      },
    ],
  };
}

function upcomingLine(user: UserProfile) {
  const today = new Date().toISOString().slice(0, 10);
  const count = getCalendarEventsForUser(user).filter((event) => event.date >= today).length;
  return count ? `Upcoming classes on record: ${count}.` : "No upcoming classes on record.";
}

function cgiQueueLine() {
  try {
    const snap = getCgiDashboardSnapshot();
    const waiting = snap.pendingInstructorAssignments.length;
    const first = snap.pendingFirstLectures.length;
    return [
      waiting
        ? `Students waiting for an instructor: ${waiting}.`
        : "No students are waiting for an instructor.",
      first
        ? `First lectures waiting for confirmation: ${first}.`
        : "No first lecture is waiting for confirmation.",
    ].join("\n");
  } catch {
    return "Assignment queue counts are not available right now.";
  }
}

function studentPackageLine(user: UserProfile) {
  try {
    const schedule = getStudentAtplPackageSchedule(user.id, user.email);
    const lecture = describeActiveAtplLecture(schedule);
    const instructor = schedule.assignedInstructorName
      ? `Instructor on your package: ${schedule.assignedInstructorName}.`
      : schedule.packageOwned
        ? "No instructor is assigned to your package yet."
        : "No ATPL package is on your record.";
    return [instructor, lecture ? `Next lecture: ${lecture}.` : null].filter(Boolean).join("\n");
  } catch {
    return "Your package record is not available right now.";
  }
}

function isGuideQuestion(query: string) {
  return /reschedul|اعاد\p{L}*\s*جدول|إعادة\s*جدول|assign\w*\s+instructor|instructor assignment|assignment engine|تعيين\s*المدرب|تعيين\s*مدرب|اختيار\s*المدرب|each role|five roles|what does (each|the) role|اختصاص|الأدوار|الادوار|who (can|controls|reschedules|assigns)|مين\s*(يقدر|يتحكم|بيتحكم)/iu.test(
    query,
  );
}

export function platformGuide(user: UserProfile, query: string): PlatformGuide | null {
  const steps = howToGuide(user, query);
  if (steps) return steps;
  const glossary = platformGlossary(user, query);
  if (glossary) return glossary;
  const page = platformPageAnswer(user, query);
  if (page) return page;
  if (!isGuideQuestion(query)) return null;
  const aboutRoles = /role|اختصاص|الأدوار|الادوار|five roles|each role/i.test(query);
  const aboutReschedule =
    /reschedul|اعاد\p{L}*\s*جدول|إعادة\s*جدول|who (?:can |controls )?reschedul/iu.test(query);
  const aboutAssign =
    /assign\w*(?:\s+\w+){0,3}\s+instructor|instructor assignment|assignment engine|تعيين\s*المدرب|تعيين\s*مدرب|اختيار\s*المدرب|who assigns/i.test(
      query,
    );

  if (aboutRoles && !aboutReschedule && !aboutAssign) {
    return pack(user, "What each role does", ROLE_DUTIES);
  }

  if (user.role === ROLES.STUDENT) {
    return pack(
      user,
      "Students cannot reschedule or assign",
      [
        "Students cannot reschedule a class or choose the instructor.",
        "The Chief Ground Instructor assigns the instructor and confirms the first lecture.",
        studentPackageLine(user),
      ].join("\n"),
    );
  }

  if (user.role === ROLES.INSTRUCTOR) {
    return pack(
      user,
      "Your classes only",
      [
        "You can reschedule only classes where you are the instructor or the assistant, from Schedule.",
        "You do not assign ATPL instructors. An admin or the Chief Ground Instructor does that in Assignment Engine.",
        upcomingLine(user),
      ].join("\n"),
    );
  }

  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      user,
      "Assignment Engine",
      [
        "You assign the ATPL instructor, confirm the first lecture, and reschedule any class.",
        "Open Assignment Engine to choose the instructor. Schedule moves a class one day forward with Reschedule +1d.",
        cgiQueueLine(),
      ].join("\n"),
    );
  }

  return pack(
    user,
    "Admin schedule and instructor choice",
    [
      "You can reschedule any live class from Schedule or Classes. Reschedule +1 day moves it one day forward.",
      "A new class on Classes lets you pick the date and the instructor from the name list.",
      "Open Assignment Engine to assign or reassign the ATPL instructor.",
      "First-lecture confirmation and opening the next subject stay on the Chief Ground Instructor account.",
      upcomingLine(user),
    ].join("\n"),
    aboutAssign ? assignmentHref(user) : hrefFor(user),
  );
}
