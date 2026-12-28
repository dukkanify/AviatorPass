import { describe, expect, it } from "vitest";

import { findUserByEmail, toUserProfile } from "@/services/auth/store";
import { lookupAdminQuestion } from "@/services/ai/admin-lookup";
import { lookupCourseQuestion } from "@/services/ai/course-record";
import { platformGuide } from "@/services/ai/platform-guide";
import { aiSearch } from "@/services/ai/search-service";
import { generateAssistantReply } from "@/services/ai/provider";

function admin() {
  const user = findUserByEmail("admin@aviatorpass.com");
  if (!user) throw new Error("admin demo user missing");
  return toUserProfile(user);
}

function student() {
  return studentAccount();
}

function studentAccount() {
  const user = findUserByEmail("student@aviatorpass.com");
  if (!user) throw new Error("student demo user missing");
  return toUserProfile(user);
}

function superAdmin() {
  const user = findUserByEmail("superadmin@aviatorpass.com");
  if (!user) throw new Error("super admin demo user missing");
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
    expect(guide?.answer).toMatch(/Open Assignment Engine/);
    expect(guide?.answer).not.toMatch(/Students cannot/);
    expect(guide?.results[0]?.href).toBe("/admin/assignment");
  });

  it("tells an admin how to open Assignment Engine", () => {
    const lookup = lookupAdminQuestion(admin(), "how do I use Assignment Engine?");
    expect(lookup.answer).toMatch(/admin menu/);
    expect(lookup.answer).toMatch(/ATPL subject/);
    expect(lookup.results[0]?.href).toBe("/admin/assignment");
  });

  it("tells a student they cannot reschedule or assign", () => {
    const guide = platformGuide(student(), "مين يقدر يعيد جدولة الكورس وتعيين المدرب؟");
    expect(guide?.answer).toMatch(/Students cannot reschedule/);
    expect(guide?.answer).toMatch(/Chief Ground Instructor/);
  });

  it("answers how to schedule a class instead of the class count", () => {
    const lookup = lookupAdminQuestion(admin(), "how to create class");
    expect(lookup.answer).toMatch(/Schedule class/);
    expect(lookup.answer).toMatch(/Create session/);
    expect(lookup.answer).not.toMatch(/Upcoming classes/);
  });

  it("answers how to add a user or instructor", () => {
    const lookup = lookupAdminQuestion(admin(), "how to add user or instrutor");
    expect(lookup.answer).toMatch(/Invite user/);
    expect(lookup.answer).toMatch(/Create instructor/);
    expect(lookup.answer).not.toMatch(/Not on record/);
  });

  it("answers how to add a new course from the admin Courses page", () => {
    const lookup = lookupAdminQuestion(admin(), "how to add new course");
    expect(lookup.answer).toMatch(/Open Courses/);
    expect(lookup.answer).toMatch(/Add course/);
    expect(lookup.answer).toMatch(/saved as a draft/);
    expect(lookup.answer).toMatch(/Primary Instructor/);
    expect(lookup.answer).not.toMatch(/There is no step/);
    expect(lookup.answer).not.toMatch(/Invite user/);
  });

  it("answers how to assign a course to a specific instructor", () => {
    const lookup = lookupAdminQuestion(
      admin(),
      "how to assign a course to specific instructor .. ??",
    );
    expect(lookup.answer).toMatch(/Primary Instructor/);
    expect(lookup.answer).toMatch(/Save Course/);
    expect(lookup.answer).not.toMatch(/Invite user/);
    expect(lookup.answer).not.toMatch(/Create instructor/);
    expect(lookup.answer).not.toMatch(/There is no step/);
  });

  it("answers how to add a recorded video for a named course", () => {
    const lookup = lookupAdminQuestion(
      admin(),
      "hi , how to add the recorded video for my basics of aviation recorded course",
    );
    expect(lookup.answer).toMatch(/BASICS-REC-01/);
    expect(lookup.answer).toMatch(/Open curriculum/);
    expect(lookup.answer).toMatch(/Save video/);
    expect(lookup.answer).not.toMatch(/No course on record for “hi/i);
    const upload = lookupAdminQuestion(admin(), "how can i upload the video");
    expect(upload.answer).toMatch(/Save video/);
    expect(upload.answer).not.toMatch(/Not on record/);
  });

  it("says a question with no record is not available", () => {
    const lookup = lookupAdminQuestion(admin(), "where is the helicopter parking spot?");
    expect(lookup.answer).toMatch(/Not available/);
    expect(lookup.answer).toMatch(/helicopter parking spot/);
    expect(lookup.answer).not.toMatch(/Upcoming classes/);
  });

  it("answers a stored lesson phrase when the course name is not used", () => {
    const lookup = lookupCourseQuestion(student(), "what is an altimeter?");
    expect(lookup?.answer).toMatch(/ATPL-022/);
    expect(lookup?.answer).toMatch(/altimeter/i);
  });

  it("says an unknown how-to step is not available", () => {
    const guide = platformGuide(admin(), "how do I bake a cake?");
    expect(guide?.answer).toMatch(/Not available/);
    expect(guide?.answer).toMatch(/bake a cake/);
    expect(guide?.answer).not.toMatch(/Upcoming classes/);
  });

  it("tells a Super Admin where to change the course prices", () => {
    const lookup = lookupAdminQuestion(superAdmin(), "where can i change the courses prices");
    expect(lookup.answer).toMatch(/Open Courses/);
    expect(lookup.answer).toMatch(/Basics & PPL package prices/);
    expect(lookup.answer).toMatch(/Save package prices/);
    expect(lookup.answer).toMatch(/ATPL package prices/);
    expect(lookup.answer).toMatch(/Save ATPL prices/);
    expect(lookup.answer).toMatch(/AED/);
    expect(lookup.answer).not.toMatch(/No course on record/);
    expect(lookup.answer).not.toMatch(/Not available/);
    expect(lookup.results[0]?.href).toBe("/super-admin/courses");
    const arabic = lookupAdminQuestion(superAdmin(), "فين اغير اسعار الكورسات");
    expect(arabic.answer).toMatch(/Save ATPL prices/);
    expect(arabic.answer).not.toMatch(/No course on record/);
  });

  it("tells an admin and a student that a Super Admin saves package prices", () => {
    const adminAnswer = lookupAdminQuestion(admin(), "how do I change the course prices?");
    expect(adminAnswer.answer).toMatch(/Only a Super Admin/);
    expect(adminAnswer.answer).toMatch(/Save ATPL prices/);
    expect(adminAnswer.answer).not.toMatch(/There is no step/);
    const studentAnswer = lookupAdminQuestion(student(), "where can I change the course prices?");
    expect(studentAnswer.answer).toMatch(/student sees the saved price/);
    expect(studentAnswer.answer).not.toMatch(/No course on record/);
  });

  it("answers the other platform steps a client asks for", () => {
    const mock = lookupAdminQuestion(admin(), "where can I change mock exam prices?");
    expect(mock.answer).toMatch(/Save pricing/);
    expect(mock.results[0]?.href).toBe("/admin/mock-exams");
    const email = lookupAdminQuestion(superAdmin(), "how do I send a manual email?");
    expect(email.answer).toMatch(/Dispatch email/);
    expect(email.results[0]?.href).toBe("/super-admin/email");
    const dispatch = lookupAdminQuestion(superAdmin(), "manual dispatch");
    expect(dispatch.answer).toMatch(/Manual dispatch/);
    expect(dispatch.answer).not.toMatch(/No course on record/);
    const copy = lookupAdminQuestion(superAdmin(), "where can I edit the website text?");
    expect(copy.answer).toMatch(/Site copy/);
    expect(copy.results[0]?.href).toBe("/super-admin/site-copy");
    const publish = lookupAdminQuestion(superAdmin(), "where can I publish a course?");
    expect(publish.answer).toMatch(/Save publishing/);
    const student = lookupAdminQuestion(admin(), "where can I add a student?");
    expect(student.answer).toMatch(/Add student/);
    const join = lookupAdminQuestion(studentAccount(), "how do I join a class?");
    expect(join.answer).toMatch(/Join Zoom/);
    expect(join.answer).not.toMatch(/Schedule class/);
    const move = lookupAdminQuestion(admin(), "how do I reschedule a class?");
    expect(move.answer).toMatch(/Reschedule \+1 day/);
    expect(move.answer).not.toMatch(/Create session/);
    const certs = lookupAdminQuestion(studentAccount(), "where can I see my certificates?");
    expect(certs.answer).toMatch(/Certificates/);
    expect(certs.answer).not.toMatch(/Not available/);
    const studentEmail = lookupAdminQuestion(studentAccount(), "where is manual dispatch?");
    expect(studentEmail.answer).toMatch(/does not open that page|admin and Super Admin/);
    expect(studentEmail.answer).not.toMatch(/Next: open Email automation/);
    const studentInvoice = lookupAdminQuestion(
      studentAccount(),
      "where can I see unpaid invoices?",
    );
    expect(studentInvoice.answer).toMatch(/Billing & invoices/);
    expect(studentInvoice.answer).not.toMatch(/Not available/);
  });

  it("leaves a course lookup on the record path", () => {
    expect(platformGuide(admin(), "Where is the helicopter course?")).toBeNull();
  });

  it("explains Course publishing from the left menu", () => {
    const lookup = lookupAdminQuestion(
      superAdmin(),
      'what is " Course Publishing " ? which is in the left tab ?',
    );
    expect(lookup.answer).toMatch(/Course publishing/);
    expect(lookup.answer).toMatch(/Save publishing/);
    expect(lookup.answer).toMatch(/Published/);
    expect(lookup.answer).not.toMatch(/No course on record/);
    expect(lookup.results[0]?.href).toBe("/super-admin/courses/publishing");
  });

  it("explains the difference between a class and a course", () => {
    const lookup = lookupAdminQuestion(admin(), "what is the different between Class and Course");
    expect(lookup.answer).toMatch(/A course is the programme/);
    expect(lookup.answer).toMatch(/A class is one live session/);
    expect(lookup.answer).not.toMatch(/Upcoming classes/);
  });

  it("explains the Super Admin role", () => {
    const lookup = lookupAdminQuestion(superAdmin(), "what is Super admin role ?");
    expect(lookup.answer).toMatch(/Super Admin role/);
    expect(lookup.answer).toMatch(/Course publishing/);
    expect(lookup.answer).not.toMatch(/Not available/);
    expect(lookup.answer).not.toMatch(/Nothing on record/);
    const arabic = lookupAdminQuestion(superAdmin(), "ما هو دور السوبر ادمن؟");
    expect(arabic.answer).toMatch(/Super Admin role/);
    expect(arabic.answer).not.toMatch(/Not available/);
  });

  it("answers the remaining left-menu pages and where to open publishing", () => {
    const bookings = lookupAdminQuestion(superAdmin(), "what is Bookings?");
    expect(bookings.answer).toMatch(/Bookings/);
    expect(bookings.answer).not.toMatch(/Not available/);
    const wallets = lookupAdminQuestion(superAdmin(), "what is Instructor Wallets?");
    expect(wallets.answer).toMatch(/Instructor Wallets/);
    expect(wallets.answer).not.toMatch(/Instructor role/);
    const where = lookupAdminQuestion(superAdmin(), "where is Course publishing?");
    expect(where.answer).toMatch(/Course publishing/);
    expect(where.answer).not.toMatch(/No course on record/);
    expect(where.results[0]?.href).toBe("/super-admin/courses/publishing");
    const communities = lookupAdminQuestion(superAdmin(), "what is Communities?");
    expect(communities.answer).toMatch(/Communities/);
    expect(communities.answer).not.toMatch(/Not available/);
    const settings = lookupAdminQuestion(superAdmin(), "what is Settings?");
    expect(settings.answer).toMatch(/Settings holds/);
    expect(settings.results[0]?.href).toBe("/super-admin/account");
    const platform = lookupAdminQuestion(superAdmin(), "what is Platform Settings?");
    expect(platform.answer).toMatch(/Platform Settings/);
    expect(platform.results[0]?.href).toBe("/super-admin/settings");
  });

  it("tells a Super Admin how to publish a course and who can publish it", () => {
    const steps = lookupAdminQuestion(superAdmin(), "how do I publish a course?");
    expect(steps.answer).toMatch(/Save publishing/);
    expect(steps.answer).not.toMatch(/There is no step/);
    const who = lookupAdminQuestion(superAdmin(), "who can publish a course?");
    expect(who.answer).toMatch(/Super Admin publishes/);
    expect(who.answer).not.toMatch(/Reschedule/);
  });

  it("tells the signed-in account what to do next", () => {
    const lookup = lookupAdminQuestion(superAdmin(), "what should I do next?");
    expect(lookup.answer).toMatch(/Next:/);
    expect(lookup.answer).not.toMatch(/Not available/);
  });

  it("explains each left-menu tab for the signed-in account", () => {
    const lookup = lookupAdminQuestion(
      superAdmin(),
      "Please explain for me each menu tab and for what to be used ?",
    );
    expect(lookup.answer).toMatch(/left-menu tabs/);
    expect(lookup.answer).toMatch(/Course publishing:/);
    expect(lookup.answer).toMatch(/Bookings:/);
    expect(lookup.answer).toMatch(/Instructor Wallets:/);
    expect(lookup.answer).not.toMatch(/Not available/);
    expect(lookup.answer).not.toMatch(/Nothing on record/);
    const studentMenu = lookupAdminQuestion(student(), "explain each menu tab");
    expect(studentMenu.answer).toMatch(/My Courses:|Courses:/);
    expect(studentMenu.answer).not.toMatch(/Course publishing:/);
    expect(studentMenu.answer).not.toMatch(/Not available/);
  });

  it("answers student menu pages that are not course records", () => {
    const courses = lookupAdminQuestion(student(), "what is My Courses?");
    expect(courses.answer).toMatch(/Courses holds/);
    expect(courses.answer).not.toMatch(/Not available/);
    expect(courses.results[0]?.href).toBe("/student/courses");
    const billing = lookupAdminQuestion(student(), "what is Billing & invoices?");
    expect(billing.answer).toMatch(/Billing/);
    expect(billing.results[0]?.href).toBe("/student/billing");
  });

  it("still answers a stored lesson after the glossary", () => {
    const lookup = lookupCourseQuestion(student(), "what is an altimeter?");
    expect(lookup?.answer).toMatch(/altimeter/i);
    expect(platformGuide(student(), "what is an altimeter?")).toBeNull();
  });

  it("answers a course from the stored outline, not placeholder lesson text", () => {
    const lookup = lookupAdminQuestion(admin(), "Where is the instrumentation course?");
    expect(lookup.topic).toBe("courses");
    expect(lookup.answer).toMatch(/ATPL-022 Instrumentation/);
    expect(lookup.answer).toMatch(
      /Flight instruments, automatic flight, and cockpit warning systems/,
    );
    expect(lookup.answer).toMatch(/Pitot-static systems — Airspeed, altimeter, and vertical speed/);
    expect(lookup.answer).toMatch(/Outline:/);
    expect(lookup.answer).toMatch(/Status: Published/);
    expect(lookup.answer).not.toMatch(/No lesson text is stored/);
    expect(lookup.answer).not.toMatch(/Understand key concepts/);
    expect(lookup.answer).not.toMatch(/example\.com/);
    expect(lookup.results[0]?.href).toBe(`/admin/courses/${lookup.results[0]?.id}`);
  });

  it("lists every stored course when no name is given", () => {
    const lookup = lookupAdminQuestion(admin(), "List courses");
    expect(lookup.answer).toMatch(/Courses on record:/);
    expect(lookup.answer).toMatch(/ATPL-022 Instrumentation/);
    expect(lookup.answer).toMatch(/ATPL-010/);
    expect(lookup.answer.split("\n").length).toBeGreaterThan(8);
  });

  it("gives a student the same stored course text", () => {
    const lookup = lookupCourseQuestion(student(), "What is in the instrumentation course?");
    expect(lookup?.answer).toMatch(/ATPL-022 Instrumentation/);
    expect(lookup?.answer).toMatch(
      /Flight instruments, automatic flight, and cockpit warning systems/,
    );
    expect(lookup?.answer).toMatch(
      /Pitot-static systems — Airspeed, altimeter, and vertical speed/,
    );
    expect(lookup?.answer).toMatch(/No video is stored/);
    expect(lookup?.answer).not.toMatch(/No lesson text is stored/);
    expect(lookup?.answer).not.toMatch(/Understand key concepts/);
    const reply = generateAssistantReply({
      message: "What is in the instrumentation course?",
      persona: "student",
      intent: "explain",
      context: {
        persona: "student",
        enrolledCourses: [],
        recentLessons: [],
        quizAvg: 0,
        goals: [],
        liveUpcoming: 0,
        roleLabel: "Student",
        recordAnswer: lookup?.answer,
      },
    });
    expect(reply).toBe(lookup?.answer);
  });

  it("does not replace a missing student course with class stats", () => {
    const search = aiSearch(student(), "Where is the helicopter course?");
    expect(search.interpretation).toMatch(/No course on record/i);
    expect(search.interpretation).not.toMatch(/live class/i);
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
