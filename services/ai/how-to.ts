/**
 * Step answers for "how do I…" questions. Record lookups stay on lookup questions.
 */

import { ROLES } from "@/constants/roles";
import { getCourseDetail, listCourses } from "@/services/courses/course-service";
import type { AiSearchResult } from "@/types/ai";
import type { CourseListItem } from "@/types/courses";
import type { UserProfile } from "@/types";

export type HowToGuide = {
  answer: string;
  results: AiSearchResult[];
};

const HOW = /\bhow (?:do|can|to|i)\b|كيف|ازاي|إزاي|ازاى|طريقة|خطوات/iu;

const VIDEO = /video|فيديو|upload|رفع|recorded video/iu;
const CLASS = /class|classes|حصة|حصص|محاضرة/iu;
const ACCOUNT =
  /user|users|account|instructor|instrutor|instructer|student|مدرب|مدرس|طالب|حساب|مستخدم/iu;

const NAME_STOP =
  /^(hi|hello|hey|please|the|a|an|my|for|to|of|or|and|how|do|can|i|you|add|create|creat|upload|uploaded|recorded|record|video|course|courses|class|classes|user|users|instructor|instrutor|lesson|lessons|on|in|this|that|with|into|from)$/i;

function root(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) return "super-admin";
  if (user.role === ROLES.ADMIN) return "admin";
  if (user.role === ROLES.INSTRUCTOR) return "instructor";
  return "student";
}

function pack(title: string, href: string, answer: string): HowToGuide {
  return {
    answer,
    results: [{ type: "guide", id: "how-to", title, href, snippet: answer }],
  };
}

function nameTokens(query: string) {
  return query
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}-]+/gu, ""))
    .filter((word) => word.length > 2 && !NAME_STOP.test(word));
}

function namedCourses(query: string) {
  const tokens = nameTokens(query);
  if (!tokens.length) return [];
  return listCourses({ pageSize: 500 }).data.filter((course) => {
    const blob = `${course.code} ${course.title} ${course.shortDescription}`.toLowerCase();
    return tokens.every((token) => blob.includes(token.toLowerCase()));
  });
}

function classSteps(user: UserProfile): HowToGuide {
  const href = `/${root(user) === "student" ? "admin" : root(user)}/classes`;
  if (user.role === ROLES.STUDENT || user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      "Schedule a class",
      user.role === ROLES.STUDENT ? "/student/schedule" : "/cgi/schedule",
      [
        user.role === ROLES.STUDENT
          ? "Students cannot create a class."
          : "A Chief Ground Instructor does not create the Zoom class from this account.",
        "An admin opens Classes, presses Schedule class, enters the title and start time, chooses the instructor, and presses Create session.",
      ].join("\n"),
    );
  }
  return pack(
    "Schedule a class",
    href,
    [
      "Schedule a live class from Classes.",
      "1. Open Classes.",
      "2. Press Schedule class.",
      "3. Enter the title and the start time.",
      "4. Choose the instructor. Zoom is created on that instructor's account.",
      "5. Link a course when the session belongs to one.",
      "6. Press Create session.",
    ].join("\n"),
  );
}

function accountSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.STUDENT || user.role === ROLES.INSTRUCTOR) {
    return pack(
      "Accounts are created by an admin",
      `/${root(user)}/profile`,
      "Students and instructors cannot add accounts. An admin uses Users → Invite user, Instructors → Create instructor, or Students → Add student.",
    );
  }
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      "Accounts are created by an admin",
      "/cgi/instructors",
      "A Chief Ground Instructor does not create accounts. An admin uses Users → Invite user. A Super Admin creates Admin and Chief Ground Instructor accounts from Users.",
    );
  }
  const href = user.role === ROLES.SUPER_ADMIN ? "/super-admin/users" : "/admin/users";
  const scope =
    user.role === ROLES.SUPER_ADMIN
      ? "A Super Admin can create a student, instructor, Chief Ground Instructor, admin, or another Super Admin from Users."
      : "An admin can create a student or an instructor. Admin and Super Admin accounts are created from Super Admin → Users.";
  return pack(
    "Add a user or instructor",
    href,
    [
      "Add the account from Users, Instructors, or Students.",
      "1. Users → Invite user.",
      "2. Instructors → Create instructor.",
      "3. Students → Add student.",
      "4. Enter the first name, last name, and email.",
      "5. Save, then copy the password setup link.",
      scope,
    ].join("\n"),
  );
}

function videoLine(course: CourseListItem) {
  const detail = getCourseDetail(course.id);
  const lessons = detail?.modules.flatMap((mod) => mod.lessons) ?? [];
  const withVideo = lessons.filter((lesson) => lesson.videoUrl);
  if (!lessons.length)
    return `${course.code}: no lessons are stored, so there is nowhere to put a video yet.`;
  if (!withVideo.length)
    return `${course.code}: no player video is stored on the ${lessons.length} lessons.`;
  const sample = withVideo[0]?.videoUrl;
  return `${course.code}: a player video is stored on ${withVideo.length} of ${lessons.length} lessons${sample ? ` (${sample})` : ""}.`;
}

function videoSteps(user: UserProfile, query: string): HowToGuide {
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Video links are set by an admin",
      user.role === ROLES.STUDENT ? "/student/courses" : `/${root(user)}/courses`,
      "The lesson player uses a video URL saved by an admin on the course Structure tab. This screen does not upload an MP4 file.",
    );
  }
  const href = `/${root(user)}/courses`;
  const matches = namedCourses(query);
  const recorded = matches.filter((course) => course.deliveryType === "recorded");
  const target = recorded[0] ?? matches[0] ?? null;
  const lines = [
    "The lesson player uses a video URL. The course screen does not upload an MP4 file.",
  ];
  if (target) {
    lines.push(
      `1. Open Courses and find ${target.code} ${target.title}.`,
      "2. Open the row menu and press Open curriculum.",
      "3. Open the Structure tab.",
      "4. On the lesson, paste the video URL and press Save video.",
      videoLine(target),
    );
    const others = matches.filter((course) => course.id !== target.id);
    if (others.length) {
      lines.push(
        `Also on record: ${others.map((course) => `${course.code} ${course.title}`).join("; ")}.`,
      );
    }
  } else if (nameTokens(query).length) {
    lines.push(
      `No course on record for “${nameTokens(query).join(" ")}”.`,
      "Open Courses, use the row menu → Open curriculum, then Structure → paste the video URL → Save video.",
    );
  } else {
    lines.push(
      "1. Open Courses and find the recorded course.",
      "2. Open the row menu and press Open curriculum.",
      "3. Open the Structure tab.",
      "4. On the lesson, paste the video URL and press Save video.",
    );
  }
  lines.push("Resources → Add link keeps an extra link. It does not replace the player video.");
  return pack("Add a lesson video", target ? `${href}/${target.id}` : href, lines.join("\n"));
}

export function howToGuide(user: UserProfile, query: string): HowToGuide | null {
  if (!HOW.test(query)) return null;
  if (VIDEO.test(query)) return videoSteps(user, query);
  if (CLASS.test(query)) return classSteps(user);
  if (ACCOUNT.test(query)) return accountSteps(user);
  const asked = query.trim().replace(/\s+/g, " ").slice(0, 180);
  return pack(
    "Not available",
    `/${root(user)}/dashboard`,
    [
      "Not available.",
      `There is no step for “${asked}”.`,
      "Steps on record: schedule a class, add a user or instructor, and save a lesson video URL.",
    ].join("\n"),
  );
}
