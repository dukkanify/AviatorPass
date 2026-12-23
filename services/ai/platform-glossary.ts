/**
 * Plain answers for "what is this page / role" questions.
 * Course and lesson lookups stay on the record path.
 */

import { DASHBOARD_NAV } from "@/constants/dashboard-nav";
import { ROLES } from "@/constants/roles";
import type { AiSearchResult } from "@/types/ai";
import type { UserProfile } from "@/types";

export type GlossaryAnswer = {
  answer: string;
  results: AiSearchResult[];
};

type Topic = {
  id: string;
  labels: string[];
  href: (user: UserProfile) => string;
  answer: (user: UserProfile) => string;
};

const ASK =
  /\bwhat(?:'s| is| are)\b|\bexplain\b|\bmeaning of\b|\bleft (?:tab|menu|side)\b|ما هو|ما هي|ايه|إيه|اشرح|معنى/iu;

const DIFF = /differen|فرق|الفرق بين/iu;

function pack(title: string, href: string, answer: string): GlossaryAnswer {
  return {
    answer,
    results: [{ type: "guide", id: "platform-glossary", title, href, snippet: answer }],
  };
}

function roleRoot(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) return "super-admin";
  if (user.role === ROLES.ADMIN) return "admin";
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "cgi";
  if (user.role === ROLES.INSTRUCTOR) return "instructor";
  return "student";
}

function publishingAnswer(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) {
    return [
      "Course publishing is the left-menu page that decides whether students can see a course.",
      "It sets draft or published status, recorded or live delivery, enrollment open or closed, hide, and a scheduled publish time.",
      "Only a Super Admin can change these.",
      "Next: open Course publishing, find the course, set Status to Published, then press Save publishing.",
    ].join("\n");
  }
  if (user.role === ROLES.ADMIN) {
    return [
      "Course publishing is the Super Admin page that decides whether students can see a course.",
      "An admin can add a course and save it as a draft. A Super Admin publishes it from Course publishing.",
      "Next: open Courses, finish the draft, then ask a Super Admin to publish it.",
    ].join("\n");
  }
  return [
    "Course publishing is how a Super Admin makes a course visible to students.",
    "Students see a course only after it is published and not hidden.",
    "Next: open Courses to see the published courses on this account.",
  ].join("\n");
}

function classVsCourse(user: UserProfile) {
  const courses =
    user.role === ROLES.STUDENT
      ? "/student/courses"
      : user.role === ROLES.INSTRUCTOR
        ? "/instructor/courses"
        : `/${roleRoot(user)}/courses`;
  const classes =
    user.role === ROLES.STUDENT
      ? "/student/schedule"
      : user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
        ? "/cgi/schedule"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/classes"
          : `/${roleRoot(user)}/classes`;
  return [
    "A course is the programme a student enrolls in, such as an ATPL subject or a recorded course. It holds the modules, lessons, and instructor.",
    "A class is one live session on the timetable, with a date, time, instructor, and Zoom link.",
    "Next: open Courses for the programme content, and Classes or Schedule for the live session.",
    `Courses: ${courses}. Classes: ${classes}.`,
  ].join("\n");
}

function roleAnswer(user: UserProfile, role: string) {
  const lines: Record<string, string[]> = {
    student: [
      "A student studies enrolled courses, joins live classes, sits mock exams, and uses billing and support.",
      "A student cannot reschedule a class or assign an instructor.",
      "Next: open Dashboard to see the current lecture and the next step.",
    ],
    instructor: [
      "An instructor teaches assigned classes, takes attendance, writes the performance report, and marks the subject complete.",
      "An instructor can reschedule only classes they teach or assist.",
      "Next: open Live Classes or Schedule for the lecture on the timetable.",
    ],
    cgi: [
      "The Chief Ground Instructor runs the ATPL journey.",
      "This role assigns the ATPL instructor, confirms the first lecture, opens the next subject, and can reschedule any class.",
      "Next: open the CGI Dashboard for the queue that needs action.",
    ],
    admin: [
      "An admin runs students, instructors, courses, classes, payments, and support.",
      "An admin assigns the ATPL instructor from Assignment Engine, creates a class, and can move a class one day forward.",
      "Confirming the first lecture and opening the next subject stay on the Chief Ground Instructor account.",
      "Next: open Assignment Engine to assign the instructor, or Courses to add a draft course.",
    ],
    super_admin: [
      "A Super Admin controls every account and the platform settings.",
      "This role manages users and admins, publishes courses, sets site copy and assets, and uses the same admin tools, including Assignment Engine.",
      "Next: open Users to manage an account, or Course publishing to make a course visible to students.",
    ],
  };
  const key = role;
  const body = lines[key] ?? lines.admin!;
  const asked =
    key === "super_admin"
      ? "Super Admin"
      : key === "cgi"
        ? "Chief Ground Instructor"
        : key[0]!.toUpperCase() + key.slice(1);
  return [`${asked} role`, ...body].join("\n");
}

const TOPICS: Topic[] = [
  {
    id: "publishing",
    labels: ["course publishing", "publishing"],
    href: (user) =>
      user.role === ROLES.SUPER_ADMIN
        ? "/super-admin/courses/publishing"
        : `/${roleRoot(user)}/courses`,
    answer: publishingAnswer,
  },
  {
    id: "assignment",
    labels: ["assignment engine"],
    href: (user) =>
      user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
        ? "/cgi/assignment"
        : user.role === ROLES.SUPER_ADMIN
          ? "/super-admin/assignment"
          : "/admin/assignment",
    answer: () =>
      [
        "Assignment Engine assigns or reassigns the ATPL instructor for a subject.",
        "Choose the ATPL subject and the instructor, then press Assign or Reassign.",
        "Next: open Assignment Engine from the left menu.",
      ].join("\n"),
  },
  {
    id: "atpl-subjects",
    labels: ["atpl subjects"],
    href: () => "/super-admin/courses/atpl-subjects",
    answer: () =>
      [
        "ATPL subjects is the Super Admin list of the official ATPL theory subjects.",
        "Each subject can be shown or edited from that page.",
        "Next: open ATPL subjects from the left menu.",
      ].join("\n"),
  },
  {
    id: "courses",
    labels: ["courses", "course"],
    href: (user) =>
      user.role === ROLES.STUDENT
        ? "/student/courses"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/courses"
          : `/${roleRoot(user)}/courses`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Courses holds the programmes on this account. Next: open My Courses to continue a lesson."
        : [
            "Courses is the catalogue of programmes. A course holds the modules, lessons, price, and primary instructor.",
            "A published course is the one students can see.",
            "Next: open Courses, then open the course title.",
          ].join("\n"),
  },
  {
    id: "classes",
    labels: ["classes", "class", "live classes"],
    href: (user) =>
      user.role === ROLES.STUDENT
        ? "/student/schedule"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/classes"
          : user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
            ? "/cgi/schedule"
            : `/${roleRoot(user)}/classes`,
    answer: () =>
      [
        "A class is one live session on the timetable.",
        "It has a date, time, instructor, and Zoom link. It is not the course itself.",
        "Next: open Classes or Schedule to see the session.",
      ].join("\n"),
  },
  {
    id: "schedule",
    labels: ["schedule"],
    href: (user) =>
      user.role === ROLES.STUDENT
        ? "/student/schedule"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/schedule"
          : user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
            ? "/cgi/schedule"
            : "/admin/schedule",
    answer: () =>
      [
        "Schedule shows the live sessions on the timetable.",
        "Staff can move a session one day forward with Reschedule +1d.",
        "Next: open Schedule from the left menu.",
      ].join("\n"),
  },
  {
    id: "users",
    labels: ["users", "all users"],
    href: (user) => (user.role === ROLES.SUPER_ADMIN ? "/super-admin/users" : "/admin/users"),
    answer: (user) =>
      user.role === ROLES.SUPER_ADMIN
        ? "Users is where a Super Admin searches and manages every account. Next: open Users, then Invite user to add an account."
        : "An admin manages students and instructors. Full user control, including admins, is on the Super Admin Users page.",
  },
  {
    id: "students",
    labels: ["students"],
    href: (user) =>
      user.role === ROLES.INSTRUCTOR ? "/instructor/students" : `/${roleRoot(user)}/students`,
    answer: () => "Students lists the student accounts. Next: open Students from the left menu.",
  },
  {
    id: "instructors",
    labels: ["instructors"],
    href: (user) => `/${roleRoot(user)}/instructors`,
    answer: () =>
      "Instructors lists the teaching accounts. Next: open Instructors from the left menu.",
  },
  {
    id: "payments",
    labels: ["payments"],
    href: (user) => `/${roleRoot(user)}/payments`,
    answer: () =>
      "Payments shows orders, invoices, and settlement. Next: open Payments from the left menu.",
  },
  {
    id: "settings",
    labels: ["platform settings"],
    href: () => "/super-admin/settings",
    answer: () =>
      "Platform Settings holds the Super Admin controls for the site, branding, and platform options. Next: open Platform Settings.",
  },
  {
    id: "site-copy",
    labels: ["site copy"],
    href: () => "/super-admin/site-copy",
    answer: () =>
      "Site copy is where a Super Admin edits the public website text. Next: open Site copy.",
  },
  {
    id: "mock-exams",
    labels: ["mock exams", "mock exam"],
    href: (user) =>
      user.role === ROLES.STUDENT
        ? "/student/mock-exams"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/mock-exams"
          : `/${roleRoot(user)}/mock-exams`,
    answer: () =>
      "Mock exams is where exam sessions are booked and managed. Next: open Mock exams from the left menu.",
  },
];

function namedCourseQuestion(query: string) {
  return /\b(instrumentation|altimeter|navigation|meteorology|helicopter|atpl-\d{3}|basics of aviation|air law)\b/i.test(
    query,
  );
}

function roleFromQuery(query: string) {
  if (/super\s*admin|سوبر\s*ا?دمن|سوبر\s*أدمن/i.test(query)) return "super_admin";
  if (/chief ground|cgi|tki\s*1|كبير\s*المدربين/i.test(query)) return "cgi";
  if (/\binstructor\b|مدرب|مدرس/i.test(query)) return "instructor";
  if (/\bstudent\b|طالب/i.test(query)) return "student";
  if (/\badmin(?:istrator)?\b|أدمن|ادمن/i.test(query) && !/super|سوبر/i.test(query)) return "admin";
  return null;
}

function topicFromQuery(query: string) {
  const q = query.toLowerCase();
  const ranked = [...TOPICS].sort(
    (a, b) =>
      Math.max(...b.labels.map((label) => label.length)) -
      Math.max(...a.labels.map((label) => label.length)),
  );
  for (const topic of ranked) {
    if (topic.labels.some((label) => q.includes(label))) return topic;
  }
  return null;
}

function menuHref(user: UserProfile, topic: Topic) {
  const nav = DASHBOARD_NAV[user.role] ?? [];
  const hit = nav.find((item) => topic.labels.some((label) => item.label.toLowerCase() === label));
  return hit?.href ?? topic.href(user);
}

export function platformGlossary(user: UserProfile, query: string): GlossaryAnswer | null {
  const asked = query.trim();
  if (!asked) return null;

  if (DIFF.test(asked) && /\bclass/i.test(asked) && /\bcourse/i.test(asked)) {
    return pack("Class and course", `/${roleRoot(user)}/dashboard`, classVsCourse(user));
  }

  if (!ASK.test(asked) && !/\brole\b|دور/i.test(asked)) return null;
  if (namedCourseQuestion(asked) && !/publishing|assignment engine|left tab/i.test(asked)) {
    return null;
  }

  const role = roleFromQuery(asked);
  if (role && (/\brole\b|دور|what is|what's|ما هو|ما هي/i.test(asked) || ASK.test(asked))) {
    const href =
      role === "super_admin"
        ? "/super-admin/users"
        : role === "cgi"
          ? "/cgi/dashboard"
          : role === "admin"
            ? "/admin/dashboard"
            : role === "instructor"
              ? "/instructor/dashboard"
              : "/student/dashboard";
    return pack("Role", href, roleAnswer(user, role));
  }

  const topic = topicFromQuery(asked);
  if (!topic) return null;

  // "What is in the instrumentation course?" is a course record, not the Courses menu.
  if ((topic.id === "courses" || topic.id === "classes") && namedCourseQuestion(asked)) {
    return null;
  }
  if (
    topic.id === "courses" &&
    !/\b(a |the )?(courses?|course)\b.*\b(tab|menu|page|left)\b|\bwhat(?:'s| is| are) (?:a |the )?courses?\b/i.test(
      asked,
    )
  ) {
    if (!/\bcourses\b/i.test(asked) || namedCourseQuestion(asked)) return null;
    if (!ASK.test(asked)) return null;
    // "what is the instrumentation course" already returned via namedCourseQuestion.
    // "what is courses" or "what is the courses tab" continues.
    if (
      !/\bwhat(?:'s| is| are) (?:a |the )?courses?\??$/i.test(asked.trim()) &&
      !/\b(tab|menu|page|left)\b/i.test(asked)
    ) {
      return null;
    }
  }

  return pack(topic.labels[0] ?? topic.id, menuHref(user, topic), topic.answer(user));
}
