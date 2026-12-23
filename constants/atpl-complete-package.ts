/**
 * ATPL Complete Package — client purchase journey (13 subjects + joining terms).
 * CMS may keep extra syllabus rows; this list is what the student reviews before checkout.
 */

export const ATPL_COMPLETE_PACKAGE_NAME = "ATPL Complete Package";

/** Purchase SKUs for ATPL package tiers shown on the ATPL pricing section. */
export const ATPL_PACKAGE_SKU_FULL = "ATPL-PACKAGE";
export const ATPL_PACKAGE_SKU_FIVE = "ATPL-5";
export const ATPL_PACKAGE_SKU_SINGLE = "ATPL-SINGLE";

export const ATPL_PACKAGE_SKUS = [
  ATPL_PACKAGE_SKU_SINGLE,
  ATPL_PACKAGE_SKU_FIVE,
  ATPL_PACKAGE_SKU_FULL,
] as const;

export type AtplPackageSku = (typeof ATPL_PACKAGE_SKUS)[number];

export const ATPL_PACKAGE_TIERS = [
  {
    sku: ATPL_PACKAGE_SKU_SINGLE,
    title: "Single Subject",
    subjectCount: 1,
    subjectLabel: "Subject",
    cta: "Choose this package",
    featured: false,
  },
  {
    sku: ATPL_PACKAGE_SKU_FIVE,
    title: "ATPL Package",
    subjectCount: 5,
    subjectLabel: "Subjects",
    cta: "Choose this package",
    featured: false,
  },
  {
    sku: ATPL_PACKAGE_SKU_FULL,
    title: "ATPL Complete Package",
    subjectCount: 13,
    subjectLabel: "Subjects",
    cta: "Choose this package",
    featured: true,
  },
] as const;

export function isAtplPackageSku(sku: unknown): sku is AtplPackageSku {
  return typeof sku === "string" && (ATPL_PACKAGE_SKUS as readonly string[]).includes(sku);
}

export function atplPackageSubjectCountForSku(sku: unknown): number {
  const tier = ATPL_PACKAGE_TIERS.find((row) => row.sku === sku);
  return tier?.subjectCount ?? 13;
}

export const ATPL_PACKAGE_MIN_NOTICE_HOURS = 72;
export const ATPL_PACKAGE_MIN_NOTICE_MS = ATPL_PACKAGE_MIN_NOTICE_HOURS * 60 * 60 * 1000;

export const ATPL_PENDING_INSTRUCTOR_ASSIGNMENT = "Pending Instructor Assignment";

export const ATPL_INSTRUCTOR_CONFIRM_NOTICE =
  "We will confirm your instructor as soon as possible.";

export const ATPL_PACKAGE_CONFIRMED_HEADING = "Package confirmed";

export const ATPL_PACKAGE_TKI_NOTICE =
  "The requested date and time are provisional and subject to final coordination with the Chief Theoretical Knowledge Instructor (TKI 1).";

export const ATPL_PACKAGE_CONFIRMED_NOTICE =
  "The first lecture time has been confirmed by the Chief Theoretical Knowledge Instructor (TKI 1).";

export const ATPL_PACKAGE_NEXT_SUBJECT_NOTICE =
  "TKI 1 has opened the next subject and booked the next lecture on your timetable.";

export const ATPL_PACKAGE_SUBJECT_COMPLETED_NOTICE =
  "TKI 1 has marked this subject complete. The next official subject stays locked until TKI 1 opens it.";

export const ATPL_PACKAGE_INSTRUCTOR_COMPLETED_NOTICE =
  "Your instructor marked this subject complete. It will not open again. The next official subject stays locked until TKI 1 books it.";

export const ATPL_PACKAGE_FIRST_LECTURE_TITLE = "ATPL first lecture";
export const ATPL_PACKAGE_FIRST_LECTURE_LESSON_ID = "atpl-first-lecture";
export const ATPL_PACKAGE_LECTURE_TITLE = "ATPL lecture";
/** Official opening subject on the ATPL Complete Package review list. */
export const ATPL_PACKAGE_OPENING_SUBJECT_CODE = "022";
export const ATPL_PACKAGE_OPENING_SUBJECT_TITLE = "Instrumentation";

export type AtplPackageSubjectProgress = {
  code: string;
  title: string;
  shortDescription: string;
  status: "locked" | "available" | "in_progress" | "completed";
  opening: boolean;
};

export type AtplPackageScheduleSnapshot = {
  orderId: string | null;
  requestedStudyStartDate: string | null;
  requestedFirstLectureTime: string | null;
  requestedFirstLectureLabel: string | null;
  requestedFirstLectureAt: string | null;
  confirmedStudyStartDate: string | null;
  confirmedFirstLectureTime: string | null;
  confirmedFirstLectureLabel: string | null;
  confirmedFirstLectureAt: string | null;
  scheduleProvisional: boolean;
  scheduleNotice: string;
  scheduleConfirmedAt: string | null;
  firstLectureLiveClassId: string | null;
  firstLectureOnTimetable: boolean;
  firstLectureSubjectCode: string | null;
  firstLectureSubjectTitle: string | null;
  packageOwned: boolean;
  subjects: AtplPackageSubjectProgress[];
  nextSubjectCode: string | null;
  nextSubjectTitle: string | null;
  nextSubjectStatus: "locked" | "available" | "in_progress" | "completed" | null;
  nextLectureLabel: string | null;
  nextLectureLiveClassId: string | null;
  instructorAssignmentStatus: "pending" | "assigned";
  instructorAssignmentLabel: string;
  assignedTkLabel: string | null;
  assignedInstructorName: string | null;
  instructorAssignedAt: string | null;
};

export const EMPTY_ATPL_PACKAGE_SCHEDULE: AtplPackageScheduleSnapshot = {
  orderId: null,
  requestedStudyStartDate: null,
  requestedFirstLectureTime: null,
  requestedFirstLectureLabel: null,
  requestedFirstLectureAt: null,
  confirmedStudyStartDate: null,
  confirmedFirstLectureTime: null,
  confirmedFirstLectureLabel: null,
  confirmedFirstLectureAt: null,
  scheduleProvisional: false,
  scheduleNotice: ATPL_PACKAGE_TKI_NOTICE,
  scheduleConfirmedAt: null,
  firstLectureLiveClassId: null,
  firstLectureOnTimetable: false,
  firstLectureSubjectCode: null,
  firstLectureSubjectTitle: null,
  packageOwned: false,
  subjects: [],
  nextSubjectCode: null,
  nextSubjectTitle: null,
  nextSubjectStatus: null,
  nextLectureLabel: null,
  nextLectureLiveClassId: null,
  instructorAssignmentStatus: "pending",
  instructorAssignmentLabel: ATPL_PENDING_INSTRUCTOR_ASSIGNMENT,
  assignedTkLabel: null,
  assignedInstructorName: null,
  instructorAssignedAt: null,
};

export const ATPL_COMPLETE_PACKAGE_SUBJECTS = [
  {
    code: "022",
    title: "Instrumentation",
    shortDescription: "Flight instruments, automatic flight, and cockpit warning systems.",
  },
  {
    code: "061",
    title: "General Navigation",
    shortDescription: "Charts, dead reckoning, and navigation fundamentals.",
  },
  {
    code: "062",
    title: "Radio Navigation",
    shortDescription: "NDB, VOR, ILS, GNSS, and radio-aid procedures.",
  },
  {
    code: "050",
    title: "Meteorology",
    shortDescription: "Atmosphere, weather hazards, charts, and operational forecasting.",
  },
  {
    code: "040",
    title: "Human Performance and Limitations",
    shortDescription: "Physiology, psychology, CRM, and threat-and-error management.",
  },
  {
    code: "021",
    title: "Aircraft General Knowledge",
    shortDescription: "Airframe, electrics, hydraulics, powerplant, and aircraft systems.",
  },
  {
    code: "010",
    title: "Air Law",
    shortDescription: "ICAO framework, licensing, rules of the air, and regulatory operations.",
  },
  {
    code: "033",
    title: "Flight Planning and Monitoring",
    shortDescription: "Fuel, routes, ATC flight plans, and in-flight monitoring.",
  },
  {
    code: "032",
    title: "Performance",
    shortDescription: "Take-off, climb, cruise, landing performance, and limitations.",
  },
  {
    code: "070",
    title: "Operational Procedures",
    shortDescription: "Airline operations, emergencies, and all-weather procedures.",
  },
  {
    code: "081",
    title: "Principles of Flight",
    shortDescription: "Aerodynamics, stability, and high-performance aeroplane theory.",
  },
  {
    code: "031",
    title: "Mass and Balance",
    shortDescription: "Mass definitions, limits, loading, and documentation.",
  },
  {
    code: "090",
    title: "Communications",
    shortDescription: "VFR and IFR phraseology, clearances, procedures, and professional R/T.",
  },
] as const;

export function atplPackageLmsCourseCode(easaCode: string): string {
  return `ATPL-${easaCode}`;
}

export const ATPL_PACKAGE_LMS_COURSE_CODES = ATPL_COMPLETE_PACKAGE_SUBJECTS.map((subject) =>
  atplPackageLmsCourseCode(subject.code),
);

export function easaCodeFromAtplCourseCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const match = String(code)
    .trim()
    .match(/^(?:ATPL[-_])?(\d{3})$/i);
  return match?.[1] ?? null;
}

export function atplPackageSubjectByEasaCode(easaCode: string | null | undefined) {
  if (!easaCode) return null;
  return ATPL_COMPLETE_PACKAGE_SUBJECTS.find((subject) => subject.code === easaCode) ?? null;
}

export function atplPackageSubjectTitle(
  easaOrCourseCode: string | null | undefined,
): string | null {
  const easa = easaCodeFromAtplCourseCode(easaOrCourseCode);
  return atplPackageSubjectByEasaCode(easa)?.title ?? null;
}

export function atplPackageSubjectOrderIndex(easaOrCourseCode: string | null | undefined): number {
  const easa = easaCodeFromAtplCourseCode(easaOrCourseCode);
  if (!easa) return ATPL_COMPLETE_PACKAGE_SUBJECTS.length + 1;
  const index = ATPL_COMPLETE_PACKAGE_SUBJECTS.findIndex((subject) => subject.code === easa);
  return index === -1 ? ATPL_COMPLETE_PACKAGE_SUBJECTS.length + 1 : index;
}

export function formatAtplFirstLectureTitle(subjectTitle: string): string {
  const name = subjectTitle.trim();
  return name ? `${ATPL_PACKAGE_FIRST_LECTURE_TITLE} · ${name}` : ATPL_PACKAGE_FIRST_LECTURE_TITLE;
}

export function formatAtplLectureTitle(subjectTitle: string): string {
  const name = subjectTitle.trim();
  return name ? `${ATPL_PACKAGE_LECTURE_TITLE} · ${name}` : ATPL_PACKAGE_LECTURE_TITLE;
}

export function atplPackageLectureLessonId(easaCode: string): string {
  return `atpl-lecture-${easaCode}`;
}

export const ATPL_PACKAGE_JOINING_TERMS = [
  "The ATPL Complete Package includes all 13 Airline Transport Pilot License theory subjects listed on this page.",
  "Training is live with an instructor. Recordings are not available to students.",
  `After you choose this package you select a study start date and a preferred time for the first lecture. That choice must be at least ${ATPL_PACKAGE_MIN_NOTICE_HOURS} hours from the moment you pay.`,
  ATPL_PACKAGE_TKI_NOTICE,
  "You pay first. Aviator Pass creates your student account after payment succeeds.",
  "Seat confirmation and instructor assignment follow successful payment and coordination with TKI 1.",
] as const;

/** Shared joining terms with the package-inclusion line matched to the selected SKU. */
export function atplPackageJoiningTermsForSku(sku?: string | null): string[] {
  const tier = ATPL_PACKAGE_TIERS.find((row) => row.sku === sku);
  const [, ...sharedTerms] = ATPL_PACKAGE_JOINING_TERMS;
  if (!tier || tier.sku === ATPL_PACKAGE_SKU_FULL) {
    return [...ATPL_PACKAGE_JOINING_TERMS];
  }
  if (tier.subjectCount === 1) {
    return [
      `The ${tier.title} package includes 1 Airline Transport Pilot License theory subject.`,
      ...sharedTerms,
    ];
  }
  return [
    `The ${tier.title} includes ${tier.subjectCount} Airline Transport Pilot License theory subjects.`,
    ...sharedTerms,
  ];
}

export const ATPL_PACKAGE_LECTURE_TIME_OPTIONS = [
  "08:00",
  "10:00",
  "12:00",
  "14:00",
  "16:00",
  "18:00",
  "20:00",
  "21:00",
] as const;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function formatLocalDateInput(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatLocalTimeInput(value: Date): string {
  return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}

export function combineLocalDateAndTime(date: string, time: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, 0, 0);
}

export function earliestAtplPackageDateTime(now = new Date()): Date {
  return new Date(now.getTime() + ATPL_PACKAGE_MIN_NOTICE_MS);
}

export function validAtplPackageSchedule(now = new Date()): {
  studyStartDate: string;
  firstLectureTime: string;
} {
  const when = new Date(now);
  when.setDate(when.getDate() + 5);
  when.setHours(18, 0, 0, 0);
  return {
    studyStartDate: formatLocalDateInput(when),
    firstLectureTime: "18:00",
  };
}

export function atplPackageScheduleIssue(
  studyStartDate: string,
  firstLectureTime: string,
  now = new Date(),
): string | null {
  if (!DATE_RE.test(studyStartDate)) return "Choose a study start date.";
  if (!TIME_RE.test(firstLectureTime)) return "Choose a suitable time for the first lecture.";
  const when = combineLocalDateAndTime(studyStartDate, firstLectureTime);
  if (Number.isNaN(when.getTime())) return "Enter a valid date and time.";
  if (when.getTime() < now.getTime() + ATPL_PACKAGE_MIN_NOTICE_MS) {
    return `Choose a start date and first-lecture time at least ${ATPL_PACKAGE_MIN_NOTICE_HOURS} hours from now.`;
  }
  return null;
}

export function formatAtplPackageInstant(value: string | Date): string {
  const when = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(when.getTime())) return String(value);
  // Numeric day/month/year (e.g. 03/11/2026) — unambiguous for MENA operators.
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(when);
}

export function formatAtplPackageScheduleLabel(
  studyStartDate: string,
  firstLectureTime: string,
): string {
  const when = combineLocalDateAndTime(studyStartDate, firstLectureTime);
  if (Number.isNaN(when.getTime())) return `${studyStartDate} · ${firstLectureTime}`;
  return formatAtplPackageInstant(when);
}

/** The lecture the student can join now. A booked next subject replaces the opening classroom. */
export function activeAtplLecture(schedule: AtplPackageScheduleSnapshot): {
  code: string | null;
  title: string | null;
  when: string | null;
  liveClassId: string | null;
} {
  const openingDone = schedule.subjects.some(
    (row) =>
      (row.opening || row.code === schedule.firstLectureSubjectCode) && row.status === "completed",
  );
  if (schedule.nextLectureLiveClassId) {
    return {
      code: schedule.nextSubjectCode,
      title: schedule.nextSubjectTitle,
      when: schedule.nextLectureLabel,
      liveClassId: schedule.nextLectureLiveClassId,
    };
  }
  if (!openingDone && schedule.firstLectureLiveClassId) {
    return {
      code: schedule.firstLectureSubjectCode,
      title: schedule.firstLectureSubjectTitle,
      when: schedule.scheduleProvisional
        ? schedule.requestedFirstLectureLabel
        : schedule.confirmedFirstLectureLabel,
      liveClassId: schedule.firstLectureLiveClassId,
    };
  }
  const active = schedule.subjects.find(
    (row) => row.status === "available" || row.status === "in_progress",
  );
  return {
    code: active?.code ?? schedule.nextSubjectCode,
    title: active?.title ?? schedule.nextSubjectTitle ?? schedule.firstLectureSubjectTitle,
    when: null,
    liveClassId: null,
  };
}

/** The same lecture the student dashboard names, as one line. */
export function describeActiveAtplLecture(schedule: AtplPackageScheduleSnapshot): string | null {
  const lecture = activeAtplLecture(schedule);
  const name = [lecture.code, lecture.title].filter(Boolean).join(" ");
  if (lecture.when) return name ? `${name} · ${lecture.when}` : lecture.when;
  // A later subject can have a time without a classroom id. Leave that to the caller
  // so the opening lecture time is not attached to the wrong subject.
  if (schedule.nextLectureLabel) return null;
  const openingDone = schedule.subjects.some(
    (row) =>
      (row.opening || row.code === schedule.firstLectureSubjectCode) && row.status === "completed",
  );
  if (openingDone) return null;
  const openingWhen = schedule.scheduleProvisional
    ? schedule.requestedFirstLectureLabel
    : schedule.confirmedFirstLectureLabel;
  if (!openingWhen) return null;
  return name ? `${name} · ${openingWhen}` : openingWhen;
}
