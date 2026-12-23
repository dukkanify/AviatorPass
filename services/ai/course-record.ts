/**
 * Course answers from the stored catalog. Placeholder lesson text is not quoted.
 */

import { ROLES } from "@/constants/roles";
import { COURSE_DELIVERY_LABELS, COURSE_STATUS_LABELS } from "@/constants/courses";
import { getCourseDetail, listCourses } from "@/services/courses/course-service";
import { listEnrollmentsForStudent } from "@/services/courses/store";
import { getStudentProgressSnapshot } from "@/services/certificates/progress-service";
import type { AiSearchResult } from "@/types/ai";
import type { CourseDetail, CourseListItem, Lesson, LessonResource } from "@/types/courses";
import type { UserProfile } from "@/types";

export type CourseLookup = {
  answer: string;
  results: AiSearchResult[];
};

const COURSE_WORD =
  /course|courses|lesson|lessons|module|modules|syllabus|outline|كورس|دورة|دورات|مادة|درس|دروس|محتوى/i;

const STOP =
  /^(show|find|list|where|is|the|a|an|my|all|any|for|me|what|whats|what's|about|in|of|on|how|does|do|tell|explain|summarize|summary|course|courses|lesson|lessons|module|modules|syllabus|outline|subject|subjects|atpl|كورس|دورة|دورات|فين|اين|أين|هل|موجود|في|ايه|إيه|اشرح|شرح|محتوى|عن|الدرس|الدروس|مادة|مواد)$/i;

function tokens(query: string) {
  return query
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}-]+/gu, ""))
    .filter((word) => word.length > 1 && !STOP.test(word));
}

function plain(value: string | null | undefined) {
  return (value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isPlaceholder(value: string) {
  const text = plain(value);
  if (!text) return true;
  return (
    /understand key concepts/i.test(text) ||
    /apply regulatory references/i.test(text) ||
    /learning objectives for/i.test(text) ||
    /^lesson \d+ in module \d+$/i.test(text) ||
    /^core content block \d+/i.test(text)
  );
}

function storedText(lesson: Pick<Lesson, "description" | "contentHtml">) {
  const description = plain(lesson.description);
  const body = plain(lesson.contentHtml);
  if (!isPlaceholder(description)) return description;
  if (!isPlaceholder(body) && body.toLowerCase() !== description.toLowerCase()) return body;
  return null;
}

function realResource(resource: LessonResource) {
  if (!resource.url || /example\.com/i.test(resource.url)) return null;
  return `${resource.title} (${resource.type})`;
}

function codeHit(course: CourseListItem, token: string) {
  const code = course.code.toLowerCase();
  const wanted = token.toLowerCase();
  if (code === wanted) return true;
  const suffix = wanted.replace(/^atpl-/, "");
  if (!/^\d{3}$/.test(suffix)) return false;
  return code === `atpl-${suffix}` || code === suffix;
}

function blobOf(course: CourseListItem, detail: CourseDetail | null) {
  const parts = [
    course.code,
    course.title,
    course.shortDescription,
    course.fullDescription,
    course.primaryInstructorName,
  ];
  for (const mod of detail?.modules ?? []) {
    parts.push(mod.title, mod.description);
    for (const lesson of mod.lessons) {
      parts.push(lesson.title, lesson.description, plain(lesson.contentHtml));
    }
  }
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function courseHref(user: UserProfile, courseId: string) {
  if (user.role === ROLES.STUDENT) {
    return courseId ? `/student/courses/${courseId}` : "/student/courses";
  }
  if (user.role === ROLES.SUPER_ADMIN) {
    return courseId ? `/super-admin/courses/${courseId}` : "/super-admin/courses";
  }
  if (user.role === ROLES.ADMIN) return courseId ? `/admin/courses/${courseId}` : "/admin/courses";
  if (user.role === ROLES.CHIEF_GROUND_INSTRUCTOR) return "/cgi/subjects";
  if (user.role === ROLES.INSTRUCTOR) return "/instructor/courses";
  return "/admin/courses";
}

function durationLabel(minutes: number) {
  if (!minutes) return "No duration is stored.";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return `Duration on record: ${hours}h ${rest}m.`;
  if (hours) return `Duration on record: ${hours}h.`;
  return `Duration on record: ${rest}m.`;
}

function visibleCourses(user: UserProfile) {
  const rows = listCourses({ pageSize: 500 }).data;
  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ADMIN) return rows;
  const enrolled = new Set(
    user.role === ROLES.STUDENT
      ? listEnrollmentsForStudent(user.id).map((row) => row.courseId)
      : [],
  );
  return rows.filter((course) => {
    if (course.primaryInstructorId === user.id) return true;
    if (enrolled.has(course.id)) return true;
    return course.status === "published" && !course.hidden;
  });
}

function matches(course: CourseListItem, queryTokens: string[], detail: CourseDetail | null) {
  if (!queryTokens.length) return true;
  const codeTokens = queryTokens.filter((token) => codeHit(course, token));
  const rest = queryTokens.filter((token) => !codeTokens.includes(token));
  if (codeTokens.length) {
    if (!rest.length) return true;
    const blob = blobOf(course, detail);
    return rest.every((token) => blob.includes(token.toLowerCase()));
  }
  const blob = blobOf(course, detail);
  return queryTokens.every((token) => blob.includes(token.toLowerCase()));
}

function outline(detail: CourseDetail) {
  if (!detail.modules.length) return ["No modules are stored."];
  const lines: string[] = ["Outline:"];
  let video = false;
  for (const mod of detail.modules) {
    const modText = plain(mod.description);
    lines.push(
      `${mod.order}. ${mod.title}${modText && !isPlaceholder(modText) ? ` — ${modText}` : ""}`,
    );
    if (!mod.lessons.length) {
      lines.push("   No lessons are stored.");
      continue;
    }
    for (const lesson of mod.lessons) {
      const text = storedText(lesson);
      lines.push(`   - ${lesson.title}${text ? ` — ${text}` : " — No lesson text is stored."}`);
      if (lesson.videoUrl) video = true;
      const files = lesson.resources.map(realResource).filter(Boolean);
      if (files.length) lines.push(`     Files: ${files.join(", ")}`);
    }
  }
  lines.push(video ? "A video URL is stored on at least one lesson." : "No video is stored.");
  return lines;
}

function describeCourse(user: UserProfile, course: CourseListItem, detail: CourseDetail) {
  const full = plain(course.fullDescription);
  const short = plain(course.shortDescription);
  const lines = [
    `${course.code} ${course.title}`,
    `Status: ${COURSE_STATUS_LABELS[course.status]}. Delivery: ${COURSE_DELIVERY_LABELS[course.deliveryType]}. Catalogue: ${course.hidden ? "Hidden" : "Listed"}.`,
    course.primaryInstructorName
      ? `Instructor: ${course.primaryInstructorName}.`
      : "No instructor is stored.",
    durationLabel(course.estimatedDurationMinutes),
    `Modules: ${course.counts.modules}. Lessons: ${course.counts.lessons}. Active enrollments: ${course.counts.activeEnrollments}.`,
  ];
  if (user.role === ROLES.STUDENT) {
    const enrolled = listEnrollmentsForStudent(user.id).some(
      (row) => row.courseId === course.id && !["rejected", "dropped"].includes(row.status),
    );
    const progress = getStudentProgressSnapshot(user.id).courseProgress.find(
      (row) => row.courseId === course.id,
    );
    lines.push(
      enrolled
        ? `Your enrollment: on record. Progress: ${Math.round(progress?.percent ?? 0)}%.`
        : "Your enrollment: not on record.",
    );
  }
  if (short) lines.push(`Short description: ${short}`);
  if (full && full.toLowerCase() !== short.toLowerCase()) lines.push(`Full description: ${full}`);
  lines.push(...outline(detail));
  return lines.join("\n");
}

function summarize(course: CourseListItem) {
  return `${course.code} ${course.title}. ${COURSE_STATUS_LABELS[course.status]}. ${COURSE_DELIVERY_LABELS[course.deliveryType]}. ${course.counts.modules} modules, ${course.counts.lessons} lessons. ${plain(course.shortDescription)}`;
}

export function lookupCourseQuestion(user: UserProfile, query: string): CourseLookup | null {
  const courses = visibleCourses(user);
  const queryTokens = tokens(query);
  const atplOnly = /\batpl\b|atpl-/i.test(query) && !queryTokens.length;
  const asked =
    COURSE_WORD.test(query) ||
    atplOnly ||
    queryTokens.some((token) =>
      courses.some((course) => {
        if (codeHit(course, token)) return true;
        if (token.length < 4) return false;
        if (`${course.code} ${course.title}`.toLowerCase().includes(token.toLowerCase())) {
          return true;
        }
        if (token.length < 5) return false;
        return blobOf(course, getCourseDetail(course.id)).includes(token.toLowerCase());
      }),
    );
  if (!asked) return null;

  const pool = atplOnly
    ? courses.filter((course) => course.code.toUpperCase().startsWith("ATPL"))
    : courses;
  const needsDetail = queryTokens.length > 0;
  const matched = pool.filter((course) =>
    matches(course, queryTokens, needsDetail ? getCourseDetail(course.id) : null),
  );

  if (!matched.length) {
    const label = queryTokens.join(" ") || query.trim();
    const answer = `No course on record for “${label}”.`;
    return {
      answer,
      results: [
        {
          type: "record",
          id: "courses-empty",
          title: answer,
          href: courseHref(user, ""),
          snippet: answer,
        },
      ],
    };
  }

  if (matched.length === 1) {
    const course = matched[0]!;
    const detail = getCourseDetail(course.id);
    const answer = detail ? describeCourse(user, course, detail) : summarize(course);
    return {
      answer,
      results: [
        {
          type: "course",
          id: course.id,
          title: `${course.code} ${course.title}`,
          href: courseHref(user, course.id),
          snippet: plain(course.shortDescription).slice(0, 180) || answer,
        },
      ],
    };
  }

  const answer = [`Courses on record: ${matched.length}.`, ...matched.map(summarize)].join("\n");
  return {
    answer,
    results: matched.map((course) => ({
      type: "course" as const,
      id: course.id,
      title: `${course.code} ${course.title}`,
      href: courseHref(user, course.id),
      snippet: plain(course.shortDescription).slice(0, 180),
    })),
  };
}
