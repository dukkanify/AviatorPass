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

/** Where/how tasks. "Where is the instrumentation course?" stays a record lookup. */
const TASK =
  /\bhow (?:do|can|to|i)\b|\bwhere (?:can|do|should|to)\b|كيف|ازاي|إزاي|ازاى|طريقة|خطوات|فين|أين أ|اين ا|أغير|اغير|أعدّل|اعدل|أعدل/iu;

const CHANGE = /\b(change|edit|update|set|adjust|save)\b|غير|أغير|اغير|عدّل|اعدل|أعدل|تعديل/iu;

const PRICE = /prices?|pricing|سعر|أسعار|اسعار|\b(?:kwd|aed|sar|usd|eur)\b/iu;

const MOCK = /mock exams?|امتحان/iu;
const EMAIL = /email automation|manual dispatch|manual email|dispatch email|بريد/iu;
const SITE_COPY = /site copy|website text|public (?:page )?text|homepage text|نص الموقع/iu;
const LOGO = /\blogo\b|branding|شعار/iu;
const HIDE = /\bhide\b|اخفاء|إخفاء/iu;
const STOP_SALES = /\b(stop|close|pause|reopen|open)\b|اوقف|أوقف|إيقاف|ايقاف|وقف|أغلق|اغلق|افتح/iu;
const ATPL_PROGRAM = /\batpl\b|برنامج\s*atpl/iu;
const REFUND = /refund|استرداد|استرجاع/iu;
const JOIN = /\bjoin\b|انضم|ادخل المحاضرة|أدخل/iu;
const RESCHEDULE = /reschedul|إعادة\s*جدول|اعادة\s*جدول|اعاد\p{L}*\s*جدول/iu;
const CERTIFICATE = /certificates?|شهادة|شهادات/iu;
const SUPPORT_ASK = /support|ticket|دعم|تذكرة/iu;
const BOOK = /\bbook\b|احجز|حجز/iu;

const VIDEO = /video|فيديو|upload|رفع|recorded video/iu;
const CLASS = /class|classes|حصة|حصص|محاضرة/iu;
const ASSIGN_COURSE = /assign|asign|تعيين|خصص/iu;
const ASSIGNMENT_ENGINE = /assignment engine|محرك التعيين/iu;
const COURSE = /course|courses|كورس|دورة/iu;
const ADD_COURSE =
  /\b(add|create|new)\b[\s\S]{0,40}\bcourses?\b|\bcourses?\b[\s\S]{0,20}\b(add|create)\b|كورس جديد|اضافة كورس|إضافة كورس/iu;
const PUBLISH = /publish|نشر/iu;
const ACCOUNT =
  /\b(add|create|invite|register)\b[\s\S]{0,40}\b(users?|accounts?|instructors?|instrutors?|instructers?|students?|admins?)\b|\b(users?|accounts?|instructors?|students?)\b[\s\S]{0,20}\b(add|create|invite)\b|اضافة مستخدم|إضافة مدرب|حساب جديد/iu;

const NAME_STOP =
  /^(hi|hello|hey|please|the|a|an|my|for|to|of|or|and|how|do|can|i|you|add|create|creat|upload|uploaded|recorded|record|video|course|courses|class|classes|user|users|instructor|instrutor|lesson|lessons|on|in|this|that|with|into|from)$/i;

function root(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) return "super-admin";
  if (user.role === ROLES.ADMIN) return "admin";
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "cgi";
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
      ? "A Super Admin manages every account from Users, including instructors, and can create a student, instructor, Chief Ground Instructor, admin, or another Super Admin. Open an account to change its status."
      : "An admin can create and manage students and instructors. Admin and Super Admin accounts are managed by a Super Admin from Users.";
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

function courseHref(user: UserProfile) {
  if (user.role === ROLES.SUPER_ADMIN) return "/super-admin/courses";
  if (user.role === ROLES.ADMIN) return "/admin/courses";
  if (user.role === ROLES.INSTRUCTOR) return "/instructor/courses";
  return `/${root(user)}/dashboard`;
}

function publishCourseSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.SUPER_ADMIN) {
    return pack(
      "Publish a course",
      "/super-admin/courses/publishing",
      [
        "Publish a course from Course publishing.",
        "1. Open Course publishing.",
        "2. Find the course.",
        "3. Set Status to Published.",
        "4. Press Save publishing.",
        "Students see the course after it is published and not hidden.",
      ].join("\n"),
    );
  }
  if (user.role === ROLES.ADMIN) {
    return pack(
      "A Super Admin publishes the course",
      "/admin/courses",
      [
        "An admin cannot publish a course.",
        "1. Open Courses and finish the draft.",
        "2. Ask a Super Admin to open Course publishing.",
        "3. The Super Admin sets Status to Published and presses Save publishing.",
      ].join("\n"),
    );
  }
  return pack(
    "A Super Admin publishes the course",
    `/${root(user)}/dashboard`,
    "This account cannot publish a course. A Super Admin publishes it from Course publishing.",
  );
}

function addCourseSteps(user: UserProfile): HowToGuide {
  const href = courseHref(user);
  if (user.role === ROLES.STUDENT || user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      "Courses are added by an admin",
      href,
      "Students and Chief Ground Instructors cannot add a course. An admin opens Courses, presses Add course, and saves the draft. A Super Admin publishes it.",
    );
  }
  if (user.role === ROLES.INSTRUCTOR) {
    return pack(
      "Add a course",
      href,
      [
        "Add your own course from Courses.",
        "1. Open Courses.",
        "2. Press Add course.",
        "3. Enter the course name, code, short description, price, and photo.",
        "4. Press Add course. The course is saved as a draft on your instructor account.",
        "A Super Admin publishes the course so students can see it.",
      ].join("\n"),
    );
  }
  const publish =
    user.role === ROLES.SUPER_ADMIN
      ? "Open the course menu and press Publish when students should see it."
      : "A Super Admin publishes the course from the course menu.";
  return pack(
    "Add a course",
    href,
    [
      "Add a course from Courses.",
      "1. Open Courses.",
      "2. Press Add course.",
      "3. Enter the course name, code, short description, price, and photo.",
      "4. Press Add course. The course is saved as a draft.",
      "5. Open the course title, choose the Primary Instructor, and press Save Course.",
      publish,
    ].join("\n"),
  );
}

function assignmentEngineSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.ADMIN) {
    return pack(
      "Assignment Engine",
      "/admin/assignment",
      [
        "Open Assignment Engine from the admin menu.",
        "1. Choose the ATPL subject.",
        "2. Choose the instructor.",
        "3. Press Assign, or Reassign to move future classes.",
      ].join("\n"),
    );
  }
  if (user.role === ROLES.SUPER_ADMIN) {
    return pack(
      "Assignment Engine",
      "/super-admin/assignment",
      [
        "Open Assignment Engine from the Super Admin menu.",
        "1. Choose the ATPL subject.",
        "2. Choose the instructor.",
        "3. Press Assign, or Reassign to move future classes.",
      ].join("\n"),
    );
  }
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      "Assignment Engine",
      "/cgi/assignment",
      [
        "Open Assignment Engine.",
        "1. Choose the ATPL subject.",
        "2. Choose the instructor.",
        "3. Press Assign, or Reassign to move future classes.",
      ].join("\n"),
    );
  }
  return pack(
    "Assignment Engine",
    `/${root(user)}/dashboard`,
    "Assignment Engine is on the admin, Super Admin, and Chief Ground Instructor accounts.",
  );
}

function assignCourseSteps(user: UserProfile, query: string): HowToGuide {
  const href = courseHref(user);
  if (user.role === ROLES.STUDENT || user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) {
    return pack(
      "Course instructor is set by an admin",
      user.role === ROLES.CHIEF_GROUND_INSTRUCTOR ? "/cgi/assignment" : "/student/courses",
      user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
        ? "A Chief Ground Instructor assigns the ATPL instructor for a student in Assignment Engine. The course Primary Instructor is set by an admin on the course."
        : "Students cannot assign a course to an instructor. An admin opens the course, chooses Primary Instructor, and presses Save Course.",
    );
  }
  if (user.role === ROLES.INSTRUCTOR) {
    return pack(
      "Course instructor is set by an admin",
      href,
      "An instructor cannot assign a course to another instructor. An admin opens the course title, chooses Primary Instructor, and presses Save Course.",
    );
  }
  const matches = namedCourses(query);
  const target = matches[0] ?? null;
  const lines = [
    "Assign the course to an instructor from the course editor.",
    "1. Open Courses.",
    target ? `2. Open ${target.code} ${target.title}.` : "2. Open the course title.",
    "3. Under Primary Instructor, search and choose the instructor.",
    "4. Press Save Course.",
    "A published course needs a primary instructor.",
  ];
  return pack(
    "Assign a course instructor",
    target ? `${href}/${target.id}/edit` : href,
    lines.join("\n"),
  );
}

function priceQuestion(query: string) {
  if (!PRICE.test(query) || MOCK.test(query)) return false;
  if (TASK.test(query) || CHANGE.test(query)) return true;
  return /^\s*(?:the\s+)?(?:course|courses|atpl|package|checkout)?\s*prices?\s*\??\s*$/i.test(
    query.trim(),
  );
}

function priceSteps(user: UserProfile): HowToGuide {
  const href = user.role === ROLES.SUPER_ADMIN ? "/super-admin/courses" : courseHref(user);
  if (user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Package prices are saved by a Super Admin",
      href,
      [
        "Checkout prices are package prices. Only a Super Admin can save them.",
        "A Super Admin opens Courses, edits Basics & PPL package prices and ATPL package prices, then presses Save package prices and Save ATPL prices.",
        "Each currency is its own field: KWD, AED, SAR, USD, and EUR.",
        user.role === ROLES.STUDENT
          ? "A student sees the saved price at checkout and cannot change it."
          : "This account cannot save those prices.",
      ].join("\n"),
    );
  }
  return pack(
    "Change package prices",
    "/super-admin/courses",
    [
      "Change course prices on Courses. The catalogue list does not edit the checkout prices.",
      "1. Open Courses.",
      "2. In Basics & PPL package prices, enter KWD, AED, SAR, USD, and EUR for each Recorded and Live package.",
      "3. Press Save package prices.",
      "4. In ATPL package prices, enter each currency for the 1-subject, 5-subject, and 13-subject packages.",
      "5. Press Save ATPL prices.",
      "Each currency field is saved on its own. AED is the United Arab Emirates amount.",
    ].join("\n"),
  );
}

function mockPriceSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Mock exam prices",
      user.role === ROLES.STUDENT ? "/student/mock-exams" : `/${root(user)}/dashboard`,
      "Mock exam prices are set by an admin on Mock exams. This account cannot change them. A student opens Mock exams to see the amount before payment.",
    );
  }
  return pack(
    "Change mock exam prices",
    `/${root(user)}/mock-exams`,
    [
      "Change mock exam prices on Mock exams.",
      "1. Open Mock exams.",
      "2. Under Exam prices, set the Base price for each exam.",
      "3. Press Save pricing.",
      "Students see that amount before any rush fee.",
    ].join("\n"),
  );
}

function emailSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Email automation",
      `/${root(user)}/dashboard`,
      "Email automation and Manual dispatch are on the admin and Super Admin accounts.",
    );
  }
  return pack(
    "Email automation",
    `/${root(user)}/email`,
    [
      "Email automation sends the platform emails. Manual dispatch is on the same page.",
      "1. Open Email automation.",
      "2. Under Manual dispatch, choose the event.",
      "3. Enter the recipient email, the title, and the detail.",
      "4. Press Dispatch email.",
    ].join("\n"),
  );
}

function siteCopySteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Site copy",
      `/${root(user)}/dashboard`,
      "Only a Super Admin edits the public website text, from Site copy.",
    );
  }
  return pack(
    "Edit site copy",
    "/super-admin/site-copy",
    [
      "Edit the public website text from Site copy.",
      "1. Open Site copy.",
      "2. Choose the page.",
      "3. Edit the headline or the body.",
      "4. Press Save.",
    ].join("\n"),
  );
}

function logoSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Logo",
      `/${root(user)}/dashboard`,
      "Only a Super Admin changes the logo, from Platform Settings.",
    );
  }
  return pack(
    "Change the logo",
    "/super-admin/settings",
    [
      "Change the logo from Platform Settings.",
      "1. Open Platform Settings.",
      "2. Open Branding.",
      "3. Set Platform logo.",
      "4. Press Save changes.",
    ].join("\n"),
  );
}

function stopAtplSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Stop ATPL sales",
      "/super-admin/courses",
      "Only a Super Admin can stop new ATPL sales. Open Courses, turn off ATPL sales open, and press Save ATPL sales. Students already enrolled keep their access.",
    );
  }
  return pack(
    "Stop ATPL sales",
    "/super-admin/courses",
    [
      "Stop new ATPL purchases from Courses.",
      "1. Open Courses.",
      "2. In ATPL sales, turn off ATPL sales open.",
      "3. Press Save ATPL sales.",
      "The public ATPL page then shows that the ATPL Course is closed and coming soon, and checkout refuses new ATPL purchases.",
      "Students already enrolled keep their access.",
      "To sell ATPL again, turn ATPL sales open back on and press Save ATPL sales.",
    ].join("\n"),
  );
}

function hideCourseSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Hide a course",
      courseHref(user),
      "Only a Super Admin hides a course. Open Course publishing, turn on Hide course, and press Save publishing.",
    );
  }
  return pack(
    "Hide a course",
    "/super-admin/courses/publishing",
    [
      "Hide a course from Course publishing.",
      "1. Open Course publishing.",
      "2. Find the course.",
      "3. Turn on Hide course.",
      "4. Press Save publishing.",
      "A hidden course is removed from the public pages.",
    ].join("\n"),
  );
}

function refundSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.STUDENT) {
    return pack(
      "Request a refund",
      "/student/billing",
      [
        "Request a refund from Billing & invoices.",
        "1. Open Billing & invoices.",
        "2. Find the order.",
        "3. Press Request refund.",
        "An admin reviews the request on Payments.",
      ].join("\n"),
    );
  }
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.SUPER_ADMIN) {
    return pack(
      "Refunds",
      `/${root(user)}/dashboard`,
      "A student requests a refund from Billing & invoices. An admin approves or rejects it on Payments.",
    );
  }
  return pack(
    "Review a refund",
    `/${root(user)}/payments`,
    [
      "Review a refund on Payments.",
      "1. Open Payments.",
      "2. Open Refund center.",
      "3. Press Approve or Reject on a requested refund.",
    ].join("\n"),
  );
}

function joinSteps(user: UserProfile): HowToGuide {
  const href =
    user.role === ROLES.STUDENT
      ? "/student/schedule"
      : user.role === ROLES.INSTRUCTOR
        ? "/instructor/schedule"
        : user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
          ? "/cgi/schedule"
          : `/${root(user)}/classes`;
  return pack(
    "Join a class",
    href,
    [
      "Join the live class from Schedule when it starts.",
      "1. Open Schedule.",
      "2. Find the class.",
      "3. Press Join Zoom.",
    ].join("\n"),
  );
}

function rescheduleSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.STUDENT) {
    return pack(
      "Reschedule a class",
      "/student/schedule",
      "Students cannot reschedule a class. The Chief Ground Instructor or an admin moves it. Next: open Schedule to see the current time.",
    );
  }
  if (user.role === ROLES.INSTRUCTOR) {
    return pack(
      "Reschedule a class",
      "/instructor/schedule",
      [
        "Reschedule only a class you teach or assist.",
        "1. Open Schedule.",
        "2. Find the class.",
        "3. Press Reschedule +1 day.",
      ].join("\n"),
    );
  }
  const href =
    user.role === ROLES.CHIEF_GROUND_INSTRUCTOR
      ? "/cgi/schedule"
      : user.role === ROLES.SUPER_ADMIN
        ? "/admin/schedule"
        : `/${root(user)}/schedule`;
  return pack(
    "Reschedule a class",
    href,
    [
      "Reschedule a live class from Schedule.",
      "1. Open Schedule.",
      "2. Find the class.",
      "3. Press Reschedule +1 day.",
      "The class moves one day forward.",
    ].join("\n"),
  );
}

function certificateSteps(user: UserProfile): HowToGuide {
  const href =
    user.role === ROLES.STUDENT
      ? "/student/certificates"
      : user.role === ROLES.INSTRUCTOR
        ? "/instructor/certificates"
        : `/${root(user)}/certificates`;
  return pack(
    "Certificates",
    href,
    "Certificates lists the issued course certificates. Next: open Certificates.",
  );
}

function supportSteps(user: UserProfile): HowToGuide {
  if (user.role === ROLES.STUDENT) {
    return pack(
      "Contact support",
      "/student/support",
      [
        "Contact support from Support.",
        "1. Open Support.",
        "2. Enter the subject and describe the issue.",
        "3. Press Submit ticket.",
      ].join("\n"),
    );
  }
  return pack(
    "Support tickets",
    `/${root(user)}/support`,
    "Support holds the help tickets. Next: open Support and open the ticket.",
  );
}

function bookMockSteps(user: UserProfile): HowToGuide {
  if (user.role !== ROLES.STUDENT) {
    return pack(
      "Mock exams",
      user.role === ROLES.INSTRUCTOR ? "/instructor/mock-exams" : `/${root(user)}/mock-exams`,
      "A student books a mock exam from Mock exams. Staff manage the sessions and the prices on Mock exams.",
    );
  }
  return pack(
    "Book a mock exam",
    "/student/mock-exams",
    [
      "Book a mock exam from Mock exams.",
      "1. Open Mock exams.",
      "2. Choose the exam and a time.",
      "3. Press Confirm and pay.",
    ].join("\n"),
  );
}

export function howToGuide(user: UserProfile, query: string): HowToGuide | null {
  if (MOCK.test(query) && PRICE.test(query)) return mockPriceSteps(user);
  if (priceQuestion(query)) return priceSteps(user);
  if (user.role === ROLES.STUDENT && /invoice|billing|فاتورة|فواتير/i.test(query)) {
    return pack(
      "Billing & invoices",
      "/student/billing",
      "Billing & invoices lists your payments and invoices. Next: open Billing & invoices.",
    );
  }
  if (user.role === ROLES.STUDENT && SUPPORT_ASK.test(query)) return supportSteps(user);
  if (!TASK.test(query) && !CHANGE.test(query)) return null;
  if (VIDEO.test(query)) return videoSteps(user, query);
  if (ASSIGNMENT_ENGINE.test(query)) return assignmentEngineSteps(user);
  if (EMAIL.test(query)) return emailSteps(user);
  if (SITE_COPY.test(query)) return siteCopySteps(user);
  if (LOGO.test(query)) return logoSteps(user);
  if (REFUND.test(query)) return refundSteps(user);
  if (STOP_SALES.test(query) && ATPL_PROGRAM.test(query)) return stopAtplSteps(user);
  if (HIDE.test(query) && COURSE.test(query)) return hideCourseSteps(user);
  if (ASSIGN_COURSE.test(query) && (COURSE.test(query) || /instructor|مدرب/iu.test(query))) {
    return assignCourseSteps(user, query);
  }
  if (PUBLISH.test(query) && COURSE.test(query)) return publishCourseSteps(user);
  if (ADD_COURSE.test(query)) return addCourseSteps(user);
  if (RESCHEDULE.test(query)) return rescheduleSteps(user);
  if (JOIN.test(query) && CLASS.test(query)) return joinSteps(user);
  if (MOCK.test(query) && (BOOK.test(query) || TASK.test(query))) return bookMockSteps(user);
  if (CERTIFICATE.test(query)) return certificateSteps(user);
  if (SUPPORT_ASK.test(query) && !/how many|open support/i.test(query)) return supportSteps(user);
  if (CLASS.test(query)) return classSteps(user);
  if (ACCOUNT.test(query)) return accountSteps(user);
  if (!HOW.test(query)) return null;
  const asked = query.trim().replace(/\s+/g, " ").slice(0, 180);
  return pack(
    "Not available",
    `/${root(user)}/dashboard`,
    [
      "Not available.",
      `There is no step for “${asked}”.`,
      "Steps on record: change package prices, stop ATPL sales, add a course, publish or hide a course, assign a course instructor, use Assignment Engine, schedule or join a class, add a user or instructor, save a lesson video URL, send a manual email, edit site copy, change the logo, review a refund, and book a mock exam.",
    ].join("\n"),
  );
}
