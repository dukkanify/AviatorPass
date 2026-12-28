/**
 * Plain answers for "what is this page / role" questions.
 * Course and lesson lookups stay on the record path.
 */

import { DASHBOARD_NAV } from "@/constants/dashboard-nav";
import { ROLES } from "@/constants/roles";
import { STUDENT_LEARNING_NAV_ITEMS } from "@/constants/student-learning-nav";
import { getCalendarEventsForUser } from "@/services/classes/calendar-service";
import { getCourseStats } from "@/services/courses/course-service";
import {
  getCgiDashboardSnapshot,
  getStudentAtplPackageSchedule,
} from "@/services/cgi/journey-service";
import { describeActiveAtplLecture } from "@/constants/atpl-complete-package";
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

const WHERE = /\bwhere(?:'s| is| are)\b|أين|اين|فين/iu;

const NEXT =
  /what should i do next|what do i do next|next step|الخطوة التالية|اعمل ايه|ماذا أفعل|ماذا افعل/iu;

const WHO = /\bwho (?:can|publishes|publish)\b|من ينشر|مين ينشر/iu;

const DIFF = /differen|فرق|الفرق بين/iu;

const MENU =
  /\b(?:each|every|all)\b[\s\S]{0,48}\b(?:menu|tabs?)\b|\bmenu tabs?\b|كل\s*(?:تبويب|عناصر القائمة)|اشرح[\s\S]{0,40}(?:كل\s*)?(?:القائمة|التبويبات)/iu;

function liveEmail(email: string | null | undefined) {
  return Boolean(email) && !email!.trim().toLowerCase().endsWith(".test");
}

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
        : user.role === ROLES.SUPER_ADMIN
          ? [
              "Courses is the catalogue of programmes. A course holds the modules, lessons, and primary instructor.",
              "Package prices are on the cards on this page: Basics & PPL package prices, and ATPL package prices.",
              "A published course is the one students can see.",
              "Next: open Courses. To change a checkout price, edit the package card and save.",
            ].join("\n")
          : [
              "Courses is the catalogue of programmes. A course holds the modules, lessons, and primary instructor.",
              "A published course is the one students can see.",
              "Package prices are saved by a Super Admin on Courses.",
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
    labels: ["site copy", "website text"],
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
  {
    id: "bookings",
    labels: ["bookings", "booking", "book a session"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/bookings" : `/${roleRoot(user)}/bookings`,
    answer: () =>
      "Bookings holds private session requests and their status. Next: open Bookings from the left menu.",
  },
  {
    id: "certificates",
    labels: ["certificates", "certificate"],
    href: (user) =>
      user.role === ROLES.STUDENT
        ? "/student/certificates"
        : user.role === ROLES.INSTRUCTOR
          ? "/instructor/certificates"
          : `/${roleRoot(user)}/certificates`,
    answer: () =>
      "Certificates lists issued course certificates. Next: open Certificates from the left menu.",
  },
  {
    id: "email",
    labels: ["email automation", "manual dispatch"],
    href: (user) => `/${roleRoot(user)}/email`,
    answer: (user) =>
      user.role === ROLES.ADMIN || user.role === ROLES.SUPER_ADMIN
        ? "Email automation sends the platform emails for enrollment, lectures, and payments. Manual dispatch on the same page sends a branded test email. Next: open Email automation."
        : "Email automation and Manual dispatch are on the admin and Super Admin accounts. This account does not open that page.",
  },
  {
    id: "wallets",
    labels: ["instructor wallets", "wallets", "wallet"],
    href: (user) => `/${roleRoot(user)}/wallets`,
    answer: () =>
      "Instructor Wallets shows instructor balances and payouts. Next: open Instructor Wallets or Wallets.",
  },
  {
    id: "ops",
    labels: ["ops center"],
    href: () => "/super-admin/ops-center",
    answer: () =>
      "Ops Center is the Super Admin page for platform health, logs, and support operations. Next: open Ops Center.",
  },
  {
    id: "assets",
    labels: ["asset manager"],
    href: () => "/super-admin/assets",
    answer: () => "Asset Manager stores the site images and brand files. Next: open Asset Manager.",
  },
  {
    id: "api",
    labels: ["api platform"],
    href: () => "/super-admin/api-platform",
    answer: () =>
      "API Platform is where a Super Admin manages API keys and webhooks. Next: open API Platform.",
  },
  {
    id: "activity",
    labels: ["activity logs", "activity log"],
    href: () => "/super-admin/activity-logs",
    answer: () => "Activity Logs records account and platform actions. Next: open Activity Logs.",
  },
  {
    id: "admins",
    labels: ["admins"],
    href: () => "/super-admin/admins",
    answer: () =>
      "Admins lists the administrator accounts. Only a Super Admin manages this page. Next: open Admins.",
  },
  {
    id: "messages",
    labels: ["messages"],
    href: (user) => `/${roleRoot(user)}/messages`,
    answer: () => "Messages is the inbox for platform conversations. Next: open Messages.",
  },
  {
    id: "support",
    labels: ["support"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/support" : `/${roleRoot(user)}/support`,
    answer: () => "Support holds the help tickets. Next: open Support from the left menu.",
  },
  {
    id: "dashboard",
    labels: ["dashboard"],
    href: (user) => `/${roleRoot(user)}/dashboard`,
    answer: () =>
      "Dashboard is the home page for this account. It shows the queue and the next action. Next: open Dashboard.",
  },
  {
    id: "communities",
    labels: ["communities", "community"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/community" : `/${roleRoot(user)}/communities`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Community is the student discussion space. Next: open Community."
        : "Communities lists the discussion groups. Next: open Communities from the left menu.",
  },
  {
    id: "announcements",
    labels: ["announcements", "announcement"],
    href: (user) => `/${roleRoot(user)}/announcements`,
    answer: () =>
      "Announcements is where staff publish notices for students and instructors. Next: open Announcements.",
  },
  {
    id: "blog",
    labels: ["blog"],
    href: (user) => `/${roleRoot(user)}/blog`,
    answer: () => "Blog is where staff write and publish public articles. Next: open Blog.",
  },
  {
    id: "moderation",
    labels: ["moderation"],
    href: (user) => `/${roleRoot(user)}/moderation`,
    answer: () =>
      "Moderation is where staff review reported posts and comments. Next: open Moderation.",
  },
  {
    id: "analytics",
    labels: ["analytics"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/dashboard" : `/${roleRoot(user)}/analytics`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "This student account does not have an Analytics page. Next: open Dashboard for progress."
        : "Analytics shows enrolment, attendance, and activity figures. Next: open Analytics.",
  },
  {
    id: "notifications",
    labels: ["notifications", "notification"],
    href: (user) => `/${roleRoot(user)}/notifications`,
    answer: () => "Notifications lists the alerts for this account. Next: open Notifications.",
  },
  {
    id: "profile",
    labels: ["profile"],
    href: (user) => `/${roleRoot(user)}/profile`,
    answer: () =>
      "Profile holds the name, photo, and contact details for this account. Next: open Profile.",
  },
  {
    id: "account-settings",
    labels: ["settings"],
    href: (user) =>
      user.role === ROLES.SUPER_ADMIN ? "/super-admin/account" : `/${roleRoot(user)}/settings`,
    answer: () =>
      "Settings holds the sign-in and account options for this user. Next: open Settings.",
  },
  {
    id: "billing",
    labels: ["billing & invoices", "billing", "invoices", "invoice"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/billing" : `/${roleRoot(user)}/payments`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Billing & invoices lists your payments and invoices. Next: open Billing & invoices."
        : "Invoices are on Payments. Next: open Payments from the left menu.",
  },
  {
    id: "resources",
    labels: ["resources"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/resources" : `/${roleRoot(user)}/courses`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Resources holds the files and links for your courses. Next: open Resources."
        : "Course files and links are stored on each course. Next: open Courses, then the course title.",
  },
  {
    id: "planner",
    labels: ["planner"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/planner" : `/${roleRoot(user)}/dashboard`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Planner is the student study plan. Next: open Planner."
        : "Planner is a student page. Next: open Dashboard.",
  },
  {
    id: "calendar",
    labels: ["calendar"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/calendar" : `/${roleRoot(user)}/schedule`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Calendar shows the student lecture dates. Next: open Calendar."
        : "Live lecture dates are on Schedule. Next: open Schedule.",
  },
  {
    id: "performance-reports",
    labels: ["performance reports", "performance report"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/performance-reports" : `/${roleRoot(user)}/dashboard`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Performance reports show the instructor notes after a lecture. Next: open Performance reports."
        : "An instructor writes the performance report after the lecture. Next: open Dashboard.",
  },
  {
    id: "ai-assistant",
    labels: ["ai assistant", "ai learning assistant"],
    href: (user) => {
      if (user.role === ROLES.STUDENT) return "/student/ai";
      if (user.role === ROLES.INSTRUCTOR) return "/instructor/ai";
      if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "/cgi/ai";
      if (user.role === ROLES.ADMIN) return "/admin/ai";
      return "/super-admin/ai";
    },
    answer: () =>
      "The AI Learning Assistant answers questions from this account and the platform records. Next: ask the question in the chat.",
  },
  {
    id: "checkout",
    labels: ["course checkout", "checkout"],
    href: (user) =>
      user.role === ROLES.STUDENT ? "/student/checkout" : `/${roleRoot(user)}/payments`,
    answer: (user) =>
      user.role === ROLES.STUDENT
        ? "Course checkout is where a student pays for a course. Next: open Course checkout."
        : "Student payments appear on Payments. Next: open Payments.",
  },
];

function nextStepAnswer(user: UserProfile) {
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    const snap = getCgiDashboardSnapshot();
    const pending = snap.pendingInstructorAssignments.filter((row) => liveEmail(row.email));
    const first = snap.pendingFirstLectures.filter((row) => liveEmail(row.email));
    const next = snap.readyForNextSubject.filter((row) => liveEmail(row.email));
    if (pending.length) {
      return [
        `Next: assign an instructor for ${pending[0]!.name}.`,
        "Open Assignment Engine, choose the ATPL subject and instructor, then press Assign.",
      ].join("\n");
    }
    if (first.length) {
      return [
        `Next: confirm the first lecture for ${first[0]!.name}.`,
        "Open the CGI Dashboard, then press Confirm requested time or Confirm a different time.",
      ].join("\n");
    }
    if (next.length) {
      return [
        `Next: open the next subject for ${next[0]!.name}.`,
        `The next subject is ${next[0]!.nextSubjectTitle ?? "the next official subject"}.`,
        "Open the CGI Dashboard, choose the lecture date and time, then press Open next subject.",
      ].join("\n");
    }
    return "No live ATPL queue is waiting. Next: open the CGI Dashboard to review the confirmed lectures.";
  }

  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ADMIN) {
    const drafts = getCourseStats().draftCourses;
    const snap = getCgiDashboardSnapshot();
    const pending = snap.pendingInstructorAssignments.filter((row) => liveEmail(row.email)).length;
    const lines = [];
    if (user.role === ROLES.SUPER_ADMIN && drafts) {
      lines.push(
        `Draft courses on record: ${drafts}.`,
        "Next: open Course publishing, set Status to Published, then press Save publishing.",
      );
    } else if (drafts) {
      lines.push(
        `Draft courses on record: ${drafts}.`,
        "Next: open Courses and finish the draft. A Super Admin publishes it from Course publishing.",
      );
    }
    if (pending) {
      lines.push(
        `Students waiting for an instructor: ${pending}.`,
        "Next: open Assignment Engine and assign the ATPL instructor.",
      );
    }
    if (!lines.length) {
      lines.push(
        "No draft course or instructor assignment is waiting.",
        user.role === ROLES.SUPER_ADMIN
          ? "Next: open Users to manage an account, or Dashboard to review the lecture queue."
          : "Next: open Dashboard to review the lecture queue.",
      );
    }
    return lines.join("\n");
  }

  if (user.role === ROLES.INSTRUCTOR) {
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = getCalendarEventsForUser(user).filter((event) => event.date >= today);
    if (!upcoming.length) {
      return "No upcoming class is on your timetable. Next: open Schedule to review later sessions.";
    }
    const first = upcoming[0]!;
    return [
      `Next class: ${first.title} · ${first.date}${first.time ? ` ${first.time}` : ""}.`,
      "Next: open Live Classes and press Join Zoom when the lecture starts.",
    ].join("\n");
  }

  try {
    const schedule = getStudentAtplPackageSchedule(user.id, user.email);
    const lecture = describeActiveAtplLecture(schedule);
    if (lecture) {
      return [
        `Next lecture: ${lecture}.`,
        "Next: open Schedule and press Join Zoom when it starts.",
      ].join("\n");
    }
    if (schedule.packageOwned) {
      return "Your ATPL package is on record. Next: open Schedule for the current lecture.";
    }
  } catch {
    /* fall through */
  }
  return "No ATPL package is on your record. Next: open the ATPL Course page and choose the package.";
}

function publishWho(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) {
    return [
      "A Super Admin publishes a course.",
      "Next: open Course publishing, set Status to Published, then press Save publishing.",
    ].join("\n");
  }
  return [
    "A Super Admin publishes a course. This account cannot publish it.",
    user.role === ROLES.ADMIN
      ? "Next: open Courses, finish the draft, then ask a Super Admin to publish it."
      : "Next: open Courses to see the courses already published.",
  ].join("\n");
}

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
  const nav = menuItems(user);
  const hit = nav.find((item) => topic.labels.some((label) => item.label.toLowerCase() === label));
  return hit?.href ?? topic.href(user);
}

function menuItems(user: UserProfile) {
  if (user.role === ROLES.STUDENT) return STUDENT_LEARNING_NAV_ITEMS;
  return DASHBOARD_NAV[user.role] ?? [];
}

function purposeForMenuItem(user: UserProfile, label: string) {
  if (/browse/i.test(label)) {
    return "Browse all courses opens the public catalogue so a student can buy another programme.";
  }
  const q = label.toLowerCase();
  const ranked = [...TOPICS].sort(
    (a, b) =>
      Math.max(...b.labels.map((item) => item.length)) -
      Math.max(...a.labels.map((item) => item.length)),
  );
  for (const topic of ranked) {
    if (topic.labels.some((item) => q === item || q.includes(item))) {
      return topic.answer(user).split("\n")[0] ?? `${label} is on the left menu.`;
    }
  }
  return `${label} is a left-menu page on this account.`;
}

function menuOverview(user: UserProfile) {
  const items = menuItems(user);
  const role =
    user.role === ROLES.SUPER_ADMIN
      ? "Super Admin"
      : user.role === ROLES.ADMIN
        ? "Admin"
        : user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
          ? "Chief Ground Instructor"
          : user.role === ROLES.INSTRUCTOR
            ? "Instructor"
            : "Student";
  return [
    `These are the left-menu tabs on this ${role} account.`,
    ...items.map((item) => `${item.label}: ${purposeForMenuItem(user, item.label)}`),
    "Next: ask about one tab by name, such as Course publishing.",
  ].join("\n");
}

export function platformGlossary(user: UserProfile, query: string): GlossaryAnswer | null {
  const asked = query.trim();
  if (!asked) return null;

  if (DIFF.test(asked) && /\bclass/i.test(asked) && /\bcourse/i.test(asked)) {
    return pack("Class and course", `/${roleRoot(user)}/dashboard`, classVsCourse(user));
  }

  if (DIFF.test(asked) && /admin/i.test(asked) && /super\s*admin/i.test(asked)) {
    return pack(
      "Admin and Super Admin",
      user.role === ROLES.SUPER_ADMIN ? "/super-admin/users" : "/admin/dashboard",
      [roleAnswer(user, "admin"), "", roleAnswer(user, "super_admin")].join("\n"),
    );
  }

  if (NEXT.test(asked)) {
    return pack("Next step", `/${roleRoot(user)}/dashboard`, nextStepAnswer(user));
  }

  if (WHO.test(asked) && /publish|نشر/i.test(asked)) {
    return pack(
      "Who publishes a course",
      user.role === ROLES.SUPER_ADMIN
        ? "/super-admin/courses/publishing"
        : `/${roleRoot(user)}/courses`,
      publishWho(user),
    );
  }

  if (MENU.test(asked) && !topicFromQuery(asked)) {
    return pack("Left menu", `/${roleRoot(user)}/dashboard`, menuOverview(user));
  }

  if (!ASK.test(asked) && !WHERE.test(asked) && !/\brole\b|دور/i.test(asked)) return null;
  if (namedCourseQuestion(asked) && !/publishing|assignment engine|left tab/i.test(asked)) {
    return null;
  }

  const topic = topicFromQuery(asked);
  const role = roleFromQuery(asked);
  if (
    !topic &&
    role &&
    (/\brole\b|دور|what is|what's|ما هو|ما هي/i.test(asked) || ASK.test(asked))
  ) {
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
      !/\bwhat(?:'s| is| are) (?:a |the |my )?courses?\??$/i.test(asked.trim()) &&
      !/\b(tab|menu|page|left)\b/i.test(asked)
    ) {
      return null;
    }
  }

  return pack(topic.labels[0] ?? topic.id, menuHref(user, topic), topic.answer(user));
}

const PAGE_ASK =
  /\bwhere (?:can|do|should) i\b|\bwhere do i\b|فين|اين اقدر|أين أقدر|اين اجد|أين أجد/iu;

const RECORD_ASK =
  /how many|unpaid|open support|pending|list |show me|instrumentation|altimeter|navigation|meteorology|helicopter|atpl-\d{3}/i;

/** Bare page names and "where can I open …" questions. Record lookups stay on the record path. */
export function platformPageAnswer(user: UserProfile, query: string): GlossaryAnswer | null {
  const asked = query.trim();
  if (!asked || RECORD_ASK.test(asked) || namedCourseQuestion(asked)) return null;
  const topic = topicFromQuery(asked);
  if (!topic) return null;
  const bare = asked
    .replace(/[?!.]+$/g, "")
    .trim()
    .toLowerCase();
  const exact = topic.labels.some((label) => bare === label || bare === `the ${label}`);
  if (!exact && !PAGE_ASK.test(asked)) return null;
  if ((topic.id === "courses" || topic.id === "classes") && !exact) return null;
  if (
    (topic.id === "email" || topic.id === "site-copy" || topic.id === "settings") &&
    user.role !== ROLES.ADMIN &&
    user.role !== ROLES.SUPER_ADMIN &&
    topic.id !== "settings"
  ) {
    return pack(
      topic.labels[0] ?? topic.id,
      `/${roleRoot(user)}/dashboard`,
      `${topic.labels[0]} is on the admin and Super Admin accounts. This account does not open that page.`,
    );
  }
  if (topic.id === "site-copy" && user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Site copy",
      `/${roleRoot(user)}/dashboard`,
      "Site copy is a Super Admin page for the public website text. This account cannot edit it.",
    );
  }
  return pack(topic.labels[0] ?? topic.id, menuHref(user, topic), topic.answer(user));
}
