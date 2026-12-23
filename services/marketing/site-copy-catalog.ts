/**
 * Site copy field catalog + defaults sourced from marketing content modules.
 */

import { routes } from "@/constants/routes";
import {
  ABOUT,
  HERO,
  HOW_IT_WORKS,
  WHY_AVIATOR_PASS,
  WHY_CHOOSE,
} from "@/features/marketing/content/atpl-pass-home";
import {
  ATPL_DESCRIPTION,
  ATPL_LANDING_HERO,
  COURSE_OVERVIEW,
} from "@/features/marketing/content/atpl-course-landing";
import {
  BASICS_PAGE,
  COURSE_DESCRIPTION_HEADINGS,
  ELP_PAGE,
  ONLINE_COURSES_HUB,
  PPL_PAGE,
} from "@/features/marketing/content/online-courses";
import { QA_ITEMS, QA_PAGE, type QaTopic } from "@/features/marketing/content/qa";
import type { SiteCopyFieldDef, SiteCopyPageDef, SiteCopyPageId } from "@/types/site-copy";

const EXTRA_QA_SLOTS = 3;

export const QA_CMS_ITEM_COUNT = QA_ITEMS.length + EXTRA_QA_SLOTS;

export function parseQaTopic(value: string | undefined): QaTopic {
  if (value === "certificates" || value === "enrolment" || value === "courses") return value;
  return "courses";
}

function grouped(group: string, fields: Omit<SiteCopyFieldDef, "group">[]): SiteCopyFieldDef[] {
  return fields.map((field) => ({ ...field, group }));
}

function courseDetailFields(group = "About this course"): SiteCopyFieldDef[] {
  return grouped(group, [
    { key: "detailsKicker", label: "Section kicker" },
    { key: "detailsTitle", label: "Section title" },
    { key: "whatIs", label: "What is the course?", multiline: true },
    { key: "whoFor", label: "Who should take this course?", multiline: true },
    { key: "includes", label: "What does this course include?", multiline: true },
    { key: "benefits", label: "What are the benefits?", multiline: true },
    { key: "detailsDownload", label: "Downloadable details URL" },
  ]);
}

function courseDetailDefaults(page: {
  whatIs: string;
  whoFor: string;
  includes: string;
  benefits: string;
  detailsDownload: string;
}) {
  return {
    detailsKicker: COURSE_DESCRIPTION_HEADINGS.kicker,
    detailsTitle: COURSE_DESCRIPTION_HEADINGS.title,
    whatIs: page.whatIs,
    whoFor: page.whoFor,
    includes: page.includes,
    benefits: page.benefits,
    detailsDownload: page.detailsDownload,
  };
}

/** Flightpath / Live / Contact primary strings (were inline in page.tsx). */
export const FLIGHTPATH_PAGE = {
  kicker: "AviatorPass flightpath",
  title: "Three altitudes",
  subtitle: "One training OS from syllabus to license readiness",
  intro:
    "Learn on structured ATPL lanes, book live Zoom when you need altitude, then prove mastery, without brochure noise.",
} as const;

export const LIVE_PAGE = {
  kicker: "Live altitude",
  title: "Live Zoom",
  subtitle: "Clear the turbulence with a live instructor",
  intro:
    "Private coaching windows in Greenwich Mean Time. Reserve first, confirm by email, then join from your AviatorPass lobby.",
} as const;

export const CONTACT_PAGE = {
  kicker: "YOUR AVIATION JOURNEY STARTS HERE",
  title: "Contact an advisor",
  intro:
    "Tell us where you are in your aviation journey. We will help you choose the ATPL Course, Basics of Aviation, Private Pilot License, or ELP mock exams.",
} as const;

export const SITE_COPY_PAGES: SiteCopyPageDef[] = [
  {
    id: "home",
    label: "Home & About",
    path: routes.home,
    fields: [
      ...grouped("Home · Hero", [
        { key: "hero.kicker", label: "Hero kicker" },
        { key: "hero.headline", label: "Hero headline", multiline: true },
        { key: "hero.subheadline", label: "Hero subheadline", multiline: true },
        { key: "hero.audience", label: "Hero audience line", multiline: true },
        { key: "hero.primaryCta", label: "Hero primary CTA" },
        { key: "hero.secondaryCta", label: "Hero secondary CTA" },
      ]),
      ...grouped("About · Profile", [
        { key: "about.kicker", label: "About kicker" },
        { key: "about.title", label: "About title" },
        { key: "about.whoWeAreTitle", label: "Who We Are heading" },
        { key: "about.whoWeAre", label: "Who We Are", multiline: true },
        { key: "about.missionTitle", label: "Our Mission heading" },
        { key: "about.mission", label: "Our Mission", multiline: true },
        { key: "about.visionTitle", label: "Our Vision heading" },
        { key: "about.vision", label: "Our Vision", multiline: true },
        { key: "about.historyTitle", label: "Our History heading" },
        { key: "about.history", label: "Our History", multiline: true },
        { key: "about.valuesHeading", label: "Our Values heading" },
        { key: "about.values.0.title", label: "Value 1 title" },
        { key: "about.values.0.body", label: "Value 1 body", multiline: true },
        { key: "about.values.1.title", label: "Value 2 title" },
        { key: "about.values.1.body", label: "Value 2 body", multiline: true },
        { key: "about.values.2.title", label: "Value 3 title" },
        { key: "about.values.2.body", label: "Value 3 body", multiline: true },
        { key: "about.values.3.title", label: "Value 4 title" },
        { key: "about.values.3.body", label: "Value 4 body", multiline: true },
      ]),
      ...grouped("About · Why Aviator Pass", [
        { key: "whyAviatorPass.title", label: "Section title" },
        ...WHY_AVIATOR_PASS.items.flatMap((_, i) => [
          { key: `whyAviatorPass.items.${i}.title`, label: `Card ${i + 1} title` },
          {
            key: `whyAviatorPass.items.${i}.body`,
            label: `Card ${i + 1} body`,
            multiline: true,
          },
        ]),
      ]),
      ...grouped("Home · Why Choose Aviator Pass", [
        { key: "whyChoose.kicker", label: "Section kicker" },
        { key: "whyChoose.title", label: "Section title", multiline: true },
        ...WHY_CHOOSE.features.flatMap((_, i) => [
          { key: `whyChoose.features.${i}.title`, label: `Card ${i + 1} title` },
          {
            key: `whyChoose.features.${i}.body`,
            label: `Card ${i + 1} body`,
            multiline: true,
          },
        ]),
      ]),
      ...grouped("Home · How It Works", [
        { key: "howItWorks.kicker", label: "How It Works kicker" },
        { key: "howItWorks.title", label: "How It Works title" },
        { key: "howItWorks.subtitle", label: "How It Works subtitle", multiline: true },
        { key: "howItWorks.steps.0.title", label: "How It Works step 1 title" },
        { key: "howItWorks.steps.0.body", label: "How It Works step 1 body", multiline: true },
        { key: "howItWorks.steps.1.title", label: "How It Works step 2 title" },
        { key: "howItWorks.steps.1.body", label: "How It Works step 2 body", multiline: true },
        { key: "howItWorks.steps.2.title", label: "How It Works step 3 title" },
        { key: "howItWorks.steps.2.body", label: "How It Works step 3 body", multiline: true },
        { key: "howItWorks.steps.3.title", label: "How It Works step 4 title" },
        { key: "howItWorks.steps.3.body", label: "How It Works step 4 body", multiline: true },
      ]),
    ],
  },
  {
    id: "atpl",
    label: "ATPL Course",
    path: routes.atpl,
    fields: [
      ...grouped("Hero", [
        { key: "hero.kicker", label: "Hero kicker" },
        { key: "hero.headline", label: "Hero headline", multiline: true },
        { key: "hero.subheadline", label: "Hero subheadline", multiline: true },
        { key: "hero.primaryCta", label: "Hero primary CTA" },
        { key: "hero.secondaryCta", label: "Hero secondary CTA" },
      ]),
      ...grouped("Overview", [
        { key: "overview.title", label: "Overview title", multiline: true },
        { key: "overview.body", label: "Overview body", multiline: true },
      ]),
      ...courseDetailFields(),
    ],
  },
  {
    id: "online-courses",
    label: "Online Courses",
    path: routes.onlineCourses,
    fields: grouped("Page", [
      { key: "hub.kicker", label: "Kicker" },
      { key: "hub.title", label: "Title", multiline: true },
      { key: "hub.intro", label: "Intro", multiline: true },
      { key: "hub.locationsLabel", label: "Locations label" },
    ]),
  },
  {
    id: "online-courses-basics",
    label: "Basics of Aviation",
    path: routes.onlineCoursesBasics,
    fields: [
      ...grouped("Page header", [
        { key: "kicker", label: "Kicker" },
        { key: "title", label: "Title" },
        { key: "intro", label: "Introduction", multiline: true },
      ]),
      ...courseDetailFields(),
    ],
  },
  {
    id: "online-courses-ppl",
    label: "Private Pilot License",
    path: routes.onlineCoursesPpl,
    fields: [
      ...grouped("Page header", [
        { key: "kicker", label: "Kicker" },
        { key: "title", label: "Title" },
        { key: "intro", label: "Introduction", multiline: true },
      ]),
      ...courseDetailFields(),
    ],
  },
  {
    id: "online-courses-elp",
    label: "ELP Mock Exams",
    path: routes.onlineCoursesElp,
    fields: [
      ...grouped("Page header", [
        { key: "kicker", label: "Kicker" },
        { key: "title", label: "Title" },
        { key: "intro", label: "Introduction", multiline: true },
      ]),
      ...courseDetailFields(),
    ],
  },
  {
    id: "qa",
    label: "Q&A",
    path: routes.qa,
    fields: [
      ...grouped("Page header", [
        { key: "kicker", label: "Kicker" },
        { key: "title", label: "Title" },
        { key: "intro", label: "Intro", multiline: true },
        { key: "heading", label: "Section heading" },
      ]),
      ...Array.from({ length: QA_ITEMS.length + EXTRA_QA_SLOTS }, (_, i) => {
        const topic = QA_ITEMS[i]?.topic ?? "courses";
        const group =
          topic === "certificates"
            ? "Certificates"
            : topic === "enrolment"
              ? "Enrolment"
              : i >= QA_ITEMS.length
                ? "Add a question"
                : "Courses";
        return grouped(group, [
          {
            key: `items.${i}.topic`,
            label: `Q${i + 1} topic (courses, certificates, or enrolment)`,
          },
          { key: `items.${i}.q`, label: `Q${i + 1} question`, multiline: true },
          { key: `items.${i}.a`, label: `Q${i + 1} answer`, multiline: true },
        ]);
      }).flat(),
    ],
  },
  {
    id: "flightpath",
    label: "Flightpath",
    path: routes.flightpath,
    fields: [
      { key: "kicker", label: "Kicker" },
      { key: "title", label: "Title" },
      { key: "subtitle", label: "Subtitle", multiline: true },
      { key: "intro", label: "Intro", multiline: true },
    ],
  },
  {
    id: "live",
    label: "Live Zoom",
    path: routes.live,
    fields: [
      { key: "kicker", label: "Kicker" },
      { key: "title", label: "Title" },
      { key: "subtitle", label: "Subtitle", multiline: true },
      { key: "intro", label: "Intro", multiline: true },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    path: routes.contact,
    fields: [
      { key: "kicker", label: "Kicker" },
      { key: "title", label: "Title" },
      { key: "intro", label: "Intro", multiline: true },
    ],
  },
];

const DEFAULTS: Record<SiteCopyPageId, Record<string, string>> = {
  home: {
    "hero.kicker": HERO.kicker,
    "hero.headline": HERO.headline,
    "hero.subheadline": HERO.subheadline,
    "hero.audience": HERO.audience,
    "hero.primaryCta": HERO.primaryCta,
    "hero.secondaryCta": HERO.secondaryCta,
    "about.kicker": ABOUT.kicker,
    "about.title": ABOUT.title,
    "about.whoWeAreTitle": "Who We Are",
    "about.whoWeAre": ABOUT.whoWeAre,
    "about.missionTitle": "Our Mission",
    "about.mission": ABOUT.mission,
    "about.visionTitle": "Our Vision",
    "about.vision": ABOUT.vision,
    "about.historyTitle": "Our History",
    "about.history": ABOUT.history,
    "about.valuesHeading": "Our Values",
    "about.values.0.title": ABOUT.values[0]!.title,
    "about.values.0.body": ABOUT.values[0]!.body,
    "about.values.1.title": ABOUT.values[1]!.title,
    "about.values.1.body": ABOUT.values[1]!.body,
    "about.values.2.title": ABOUT.values[2]!.title,
    "about.values.2.body": ABOUT.values[2]!.body,
    "about.values.3.title": ABOUT.values[3]!.title,
    "about.values.3.body": ABOUT.values[3]!.body,
    "whyAviatorPass.title": WHY_AVIATOR_PASS.title,
    ...Object.fromEntries(
      WHY_AVIATOR_PASS.items.flatMap((item, i) => [
        [`whyAviatorPass.items.${i}.title`, item.title],
        [`whyAviatorPass.items.${i}.body`, item.body],
      ]),
    ),
    "whyChoose.kicker": WHY_CHOOSE.kicker,
    "whyChoose.title": WHY_CHOOSE.title,
    ...Object.fromEntries(
      WHY_CHOOSE.features.flatMap((item, i) => [
        [`whyChoose.features.${i}.title`, item.title],
        [`whyChoose.features.${i}.body`, item.body],
      ]),
    ),
    "howItWorks.kicker": HOW_IT_WORKS.kicker,
    "howItWorks.title": HOW_IT_WORKS.title,
    "howItWorks.subtitle": HOW_IT_WORKS.subtitle,
    "howItWorks.steps.0.title": HOW_IT_WORKS.steps[0]!.title,
    "howItWorks.steps.0.body": HOW_IT_WORKS.steps[0]!.body,
    "howItWorks.steps.1.title": HOW_IT_WORKS.steps[1]!.title,
    "howItWorks.steps.1.body": HOW_IT_WORKS.steps[1]!.body,
    "howItWorks.steps.2.title": HOW_IT_WORKS.steps[2]!.title,
    "howItWorks.steps.2.body": HOW_IT_WORKS.steps[2]!.body,
    "howItWorks.steps.3.title": HOW_IT_WORKS.steps[3]!.title,
    "howItWorks.steps.3.body": HOW_IT_WORKS.steps[3]!.body,
  },
  atpl: {
    "hero.kicker": ATPL_LANDING_HERO.kicker,
    "hero.headline": ATPL_LANDING_HERO.headline,
    "hero.subheadline": ATPL_LANDING_HERO.subheadline,
    "hero.primaryCta": ATPL_LANDING_HERO.primaryCta,
    "hero.secondaryCta": ATPL_LANDING_HERO.secondaryCta,
    "overview.title": COURSE_OVERVIEW.title,
    "overview.body": COURSE_OVERVIEW.body,
    ...courseDetailDefaults(ATPL_DESCRIPTION),
  },
  "online-courses": {
    "hub.kicker": ONLINE_COURSES_HUB.kicker,
    "hub.title": ONLINE_COURSES_HUB.title,
    "hub.intro": ONLINE_COURSES_HUB.intro,
    "hub.locationsLabel": ONLINE_COURSES_HUB.locationsLabel,
  },
  "online-courses-basics": {
    kicker: BASICS_PAGE.kicker,
    title: BASICS_PAGE.title,
    intro: BASICS_PAGE.intro,
    ...courseDetailDefaults(BASICS_PAGE),
  },
  "online-courses-ppl": {
    kicker: PPL_PAGE.kicker,
    title: PPL_PAGE.title,
    intro: PPL_PAGE.intro,
    ...courseDetailDefaults(PPL_PAGE),
  },
  "online-courses-elp": {
    kicker: ELP_PAGE.kicker,
    title: ELP_PAGE.title,
    intro: ELP_PAGE.intro,
    ...courseDetailDefaults(ELP_PAGE),
  },
  qa: {
    kicker: QA_PAGE.kicker,
    title: QA_PAGE.title,
    intro: QA_PAGE.intro,
    heading: QA_PAGE.heading,
    ...Object.fromEntries(
      Array.from({ length: QA_ITEMS.length + EXTRA_QA_SLOTS }, (_, i) => {
        const item = QA_ITEMS[i];
        return [
          [`items.${i}.topic`, item?.topic ?? "courses"],
          [`items.${i}.q`, item?.q ?? ""],
          [`items.${i}.a`, item?.a ?? ""],
        ];
      }).flat(),
    ),
  },
  flightpath: {
    kicker: FLIGHTPATH_PAGE.kicker,
    title: FLIGHTPATH_PAGE.title,
    subtitle: FLIGHTPATH_PAGE.subtitle,
    intro: FLIGHTPATH_PAGE.intro,
  },
  live: {
    kicker: LIVE_PAGE.kicker,
    title: LIVE_PAGE.title,
    subtitle: LIVE_PAGE.subtitle,
    intro: LIVE_PAGE.intro,
  },
  contact: {
    kicker: CONTACT_PAGE.kicker,
    title: CONTACT_PAGE.title,
    intro: CONTACT_PAGE.intro,
  },
};

export function getSiteCopyPageDef(pageId: SiteCopyPageId): SiteCopyPageDef {
  const page = SITE_COPY_PAGES.find((p) => p.id === pageId);
  if (!page) throw new Error(`Unknown site copy page: ${pageId}`);
  return page;
}

export function getSiteCopyDefaults(pageId: SiteCopyPageId): Record<string, string> {
  return { ...DEFAULTS[pageId] };
}

export function isSiteCopyPageId(value: string): value is SiteCopyPageId {
  return SITE_COPY_PAGES.some((p) => p.id === value);
}
