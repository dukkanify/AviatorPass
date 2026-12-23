import { ACTION_LABELS, PROGRAMME_TERMS } from "@/constants/programme-terms";
import { routes } from "@/constants/routes";

export const ONLINE_COURSES_HUB = {
  kicker: "Online Courses",
  title: "Choose the pathway that matches your aviation stage",
  intro:
    "Aviator Pass is a complete aviation education platform. Explore live and recorded programmes taught by EASA Certified Instructors, from first principles through airline theory.",
  locationsLabel: "Dubai, Copenhagen, Kuwait, Qatar",
} as const;

export const ONLINE_COURSE_PROGRAMMES = [
  {
    id: "atpl",
    title: PROGRAMME_TERMS.atpl.title,
    packageName: PROGRAMME_TERMS.atpl.packageName,
    commonName: PROGRAMME_TERMS.atpl.commonName,
    href: routes.atpl,
    enrollLabel: ACTION_LABELS.chooseAtplPackage,
    modes: [{ label: "Live", href: routes.atpl }],
    summary:
      "ATPL Complete Package, 13 theory subjects. Sessions are LIVE. Recordings are not available to students. Review the package, then pay first, your account is created automatically.",
    points: [
      "13 ATPL subjects in one package",
      "EASA Certified Instructors",
      "Live sessions only, no student recordings",
      "Start date and first lecture chosen at checkout",
    ],
  },
  {
    id: "basics",
    title: PROGRAMME_TERMS.basics.title,
    commonName: PROGRAMME_TERMS.basics.commonName,
    href: routes.onlineCoursesBasics,
    enrollLabel: "View Basics of Aviation",
    modes: [
      { label: "Recorded", href: `${routes.onlineCoursesBasics}#recorded` },
      { label: "Live One-to-One", href: `${routes.onlineCoursesBasics}#live` },
    ],
    summary:
      "If you are not sure whether aviation is your career, this is the best chance to learn about aviation and what the aviation world includes.",
    points: [
      "Recorded self-paced lane",
      "Live One-to-One lane",
      "EASA Certified Instructors",
      "Certificate on successful completion",
    ],
  },
  {
    id: "elp",
    title: PROGRAMME_TERMS.elp.titleLive,
    commonName: PROGRAMME_TERMS.elp.commonName,
    href: routes.onlineCoursesElp,
    enrollLabel: "View ELP mock exams",
    modes: [{ label: "Live", href: routes.onlineCoursesElp }],
    summary:
      "English Language Proficiency is a test required of all aviators. Sit a live ELP mock exam to prepare for the official test or to see how aviation English works.",
    points: [
      "Mon-Fri 17:00-20:00, Sat-Sun 09:00-18:00 (Kuwait)",
      "Rush fees under 24h and 6-12h shown before pay",
      "Automatic Zoom room after payment",
      "Certificate after examiner approval",
    ],
  },
  {
    id: "ppl",
    title: PROGRAMME_TERMS.ppl.title,
    commonName: PROGRAMME_TERMS.ppl.commonName,
    href: routes.onlineCoursesPpl,
    enrollLabel: "View Private Pilot License",
    modes: [
      { label: "Recorded", href: `${routes.onlineCoursesPpl}#recorded` },
      { label: "Live One-to-One", href: `${routes.onlineCoursesPpl}#live` },
    ],
    summary:
      "PPL ground school on one course page, with Recorded and Live 1:1 packages.",
    points: [
      "Recorded self-paced lane",
      "Live One-to-One lane",
      "EASA Certified Instructors",
      "Sequential modules and assessments",
    ],
  },
] as const;

export const ONLINE_COURSES_FAQ = [
  {
    q: "Which platform will you teach me from?",
    a: "We proudly use the Pilot100 ATPL Question Bank. Through our collaboration with Pilot100, our students also receive an exclusive discount on their subscription.",
  },
  {
    q: "Are ATPL sessions recorded for students?",
    a: "No. ATPL Course sessions are LIVE. Recordings are not available to students. Sessions may only be recorded internally for quality assurance.",
  },
  {
    q: "Who teaches the courses?",
    a: "All programmes are taught by EASA Certified Instructors, one of Aviator Pass’s strongest academic commitments.",
  },
] as const;

export type ProgrammeDescriptionFields = {
  whatIs: string;
  whoFor: string;
  includes: string;
  benefits: string;
  detailsDownload: string;
};

export function mergeProgrammeDescription(
  copy: Partial<ProgrammeDescriptionFields> | undefined,
  defaults: ProgrammeDescriptionFields,
): ProgrammeDescriptionFields {
  return {
    whatIs: copy?.whatIs?.trim() || defaults.whatIs,
    whoFor: copy?.whoFor?.trim() || defaults.whoFor,
    includes: copy?.includes?.trim() || defaults.includes,
    benefits: copy?.benefits?.trim() || defaults.benefits,
    detailsDownload: copy?.detailsDownload?.trim() || defaults.detailsDownload,
  };
}

export const COURSE_DESCRIPTION_HEADINGS = {
  kicker: "Course details",
  title: "About this course",
  whatIs: "What is the course?",
  whoFor: "Who should take this course?",
  includes: "What does this course include?",
  benefits: "What are the benefits?",
  download: "Download full details",
} as const;

export const BASICS_PAGE = {
  kicker: "Online Courses",
  title: "Basics of Aviation",
  intro:
    "If you are not sure whether aviation is your career, this is the best chance to learn about aviation and what the aviation world includes. Choose the recorded package or live 1:1 with an EASA Certified Instructor on this page.",
  whatIs:
    "Basics of Aviation is an introduction to aviation for people starting their journey. It covers first principles before you move to PPL or further training.",
  whoFor:
    "If you are not sure whether aviation is your career, this is the best chance to learn about aviation and what the aviation world includes.",
  includes:
    "Foundation subjects and materials from the Basics of Aviation syllabus. On this page you choose a Recorded package or Live 1:1 instruction.",
  benefits:
    "Personal use, a foundation to start a career, or a way to discover whether aviation suits you.",
  detailsDownload: "",
} as const;

export const PPL_PAGE = {
  kicker: "Online Courses",
  title: "Private Pilot License",
  intro:
    "PPL ground school on Aviator Pass. Choose the recorded package or live 1:1 instruction from an EASA Certified Instructor on this page.",
  whatIs:
    "Private Pilot License ground school on Aviator Pass. You learn PPL theory with EASA Certified Instructors.",
  whoFor:
    "This course is for students who want a PPL for personal flying, or as a step toward professional aviation training.",
  includes:
    "PPL theory subjects and materials. On this page you choose a Recorded package or Live 1:1 instruction.",
  benefits:
    "Structured ground school, live or recorded, toward the Private Pilot License.",
  detailsDownload: "",
} as const;

export const ELP_PAGE = {
  kicker: "Online Courses",
  title: "ELP Mock Exams Live",
  intro:
    "English Language Proficiency is a test required of all pilots, whether they work in ATC or hold a Private Pilot License or a Commercial Pilot License. All aviators must take it.",
  whatIs:
    "English Language Proficiency is a test required of all pilots, whether they work in ATC or hold a Private Pilot License or a Commercial Pilot License. All aviators must take it. This test measures your level of aviation English, the main language of aviation.",
  whoFor:
    "This ELP mock exam prepares you if you have an upcoming ELP test, if you want to enter the aviation world and see how strong your aviation English is, or if you want to learn how aviation English works.",
  includes:
    "A live English Language Proficiency mock exam with an EASA Certified Instructor. Choose a slot, review the total including any rush fee, pay, then join the Zoom room.",
  benefits:
    "Practise before your official ELP test, check your aviation English, and receive an Aviator Pass certificate after examiner approval.",
  detailsDownload: "",
} as const;
