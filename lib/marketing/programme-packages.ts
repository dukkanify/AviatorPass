/**
 * Basics and PPL stay one marketing page each.
 * Live vs Recorded are checkout packages (existing SKUs), not duplicate courses or menu items.
 * LMS courses and Super Admin live XOR recorded publishing stay unchanged.
 */

import { ACTION_LABELS, PROGRAMME_TERMS } from "@/constants/programme-terms";
import { routes } from "@/constants/routes";
import { getJourneyEnrollMarketing } from "@/lib/marketing/journey-enroll-marketing";
import type { JourneySku } from "@/services/journeys/customer-journey-catalog";

export type ProgrammePackageMode = "recorded" | "live";

export type ProgrammePackageId = "basics" | "ppl";

export type ProgrammePackageDef = {
  mode: ProgrammePackageMode;
  sku: JourneySku;
  courseCode: string;
  title: string;
  included: string;
  blurb: string;
  bullets: readonly string[];
};

export type ProgrammePackagePageDef = {
  id: ProgrammePackageId;
  href: string;
  title: string;
  commonName: string;
  kicker: string;
  intro: string;
  packages: readonly [ProgrammePackageDef, ProgrammePackageDef];
};

export const PROGRAMME_PACKAGE_PRICING = {
  kicker: "Choose your package",
  title: "Recorded or Live",
  blurb: "One course, two packages. Pick how you want to study.",
  cta: ACTION_LABELS.chooseThisPackage,
} as const;

export const PROGRAMME_PACKAGE_PAGES: Record<ProgrammePackageId, ProgrammePackagePageDef> = {
  basics: {
    id: "basics",
    href: routes.onlineCoursesBasics,
    title: PROGRAMME_TERMS.basics.title,
    commonName: PROGRAMME_TERMS.basics.commonName,
    kicker: "Online Courses",
    intro:
      "If you are not sure whether aviation is your career, this is the best chance to learn about aviation and what the aviation world includes. Choose the recorded package or live 1:1 with an EASA Certified Instructor on this page.",
    packages: [
      {
        mode: "recorded",
        sku: "BASICS-RECORDED",
        courseCode: "BASICS-REC-01",
        title: "Recorded",
        included: "Self-paced package",
        blurb: "Study the Basics of Aviation syllabus in your own time.",
        bullets: [
          "10-hour recorded programme",
          "Self-paced lessons and quizzes",
          "Certificate on successful completion",
        ],
      },
      {
        mode: "live",
        sku: "BASICS-LIVE",
        courseCode: "BASICS-LIVE-01",
        title: "Live One-to-One",
        included: "Instructor-led package",
        blurb: "Train live with an EASA Certified Instructor.",
        bullets: [
          "Live Zoom sessions",
          "2-week programme with scheduled lectures",
          "Certificate on successful completion",
        ],
      },
    ],
  },
  ppl: {
    id: "ppl",
    href: routes.onlineCoursesPpl,
    title: PROGRAMME_TERMS.ppl.title,
    commonName: PROGRAMME_TERMS.ppl.commonName,
    kicker: "Online Courses",
    intro:
      "PPL ground school on Aviator Pass. Choose the recorded package or live 1:1 instruction from an EASA Certified Instructor on this page.",
    packages: [
      {
        mode: "recorded",
        sku: "PPL-RECORDED",
        courseCode: "PPL-REC-01",
        title: "Recorded",
        included: "Self-paced package",
        blurb: "Complete PPL ground school with sequenced recorded modules.",
        bullets: [
          "100-hour recorded ground school",
          "Sequential lessons and assessments",
          "Certificate on successful completion",
        ],
      },
      {
        mode: "live",
        sku: "PPL-LIVE",
        courseCode: "PPL-LIVE-01",
        title: "Live One-to-One",
        included: "Instructor-led package",
        blurb: "Train live with an EASA Certified Instructor.",
        bullets: [
          "Live Zoom lectures",
          "8-week programme",
          "Certificate on successful completion",
        ],
      },
    ],
  },
};

export type ProgrammePackageMarketing = ProgrammePackageDef & {
  enrollHref: string;
  priceLabel: string | null;
  productName: string | null;
};

const CODE_TO_PAGE = new Map<string, { id: ProgrammePackageId; mode: ProgrammePackageMode }>();
const SKU_TO_PAGE = new Map<JourneySku, { id: ProgrammePackageId; mode: ProgrammePackageMode }>();

for (const page of Object.values(PROGRAMME_PACKAGE_PAGES)) {
  for (const pkg of page.packages) {
    CODE_TO_PAGE.set(pkg.courseCode.toUpperCase(), { id: page.id, mode: pkg.mode });
    SKU_TO_PAGE.set(pkg.sku, { id: page.id, mode: pkg.mode });
  }
}

export function parseProgrammePackageMode(value?: string | null): ProgrammePackageMode | null {
  const mode = value?.trim().toLowerCase();
  if (mode === "live" || mode === "recorded") return mode;
  return null;
}

export function programmePackageHref(
  id: ProgrammePackageId,
  mode?: ProgrammePackageMode | null,
): string {
  const href = PROGRAMME_PACKAGE_PAGES[id].href;
  return mode ? `${href}#${mode}` : href;
}

/** Server redirects cannot carry a URL hash, so highlight with ?mode=. */
export function programmePackageRedirectHref(
  id: ProgrammePackageId,
  mode?: ProgrammePackageMode | null,
): string {
  const href = PROGRAMME_PACKAGE_PAGES[id].href;
  return mode ? `${href}?mode=${mode}` : href;
}

export function getProgrammePackageMarketing(
  id: ProgrammePackageId,
  country?: string | null,
): ProgrammePackageMarketing[] {
  return PROGRAMME_PACKAGE_PAGES[id].packages.map((pkg) => {
    const offer = getJourneyEnrollMarketing(pkg.sku, country);
    return {
      ...pkg,
      enrollHref: offer.enrollHref,
      priceLabel: offer.priceLabel,
      productName: offer.productName,
    };
  });
}

export function programmePageForCourse(course: {
  id?: string | null;
  code?: string | null;
  title?: string | null;
  deliveryType?: string | null;
  metadata?: Record<string, unknown> | null;
}): { href: string; id: ProgrammePackageId; mode: ProgrammePackageMode } | null {
  const skuRaw = course.metadata?.journeySku;
  const sku = typeof skuRaw === "string" ? (skuRaw as JourneySku) : null;
  const fromSku = sku ? SKU_TO_PAGE.get(sku) : undefined;
  const codeKey = course.code?.trim().toUpperCase() ?? "";
  const fromCode = codeKey ? CODE_TO_PAGE.get(codeKey) : undefined;
  const idKey = course.id?.trim().toLowerCase() ?? "";
  const fromId = idKey
    ? [...CODE_TO_PAGE.entries()].find(([code]) => idKey === `course-${code.toLowerCase()}`)?.[1]
    : undefined;
  const match = fromSku ?? fromCode ?? fromId ?? matchProgrammeFromTitle(course);
  if (!match) return null;
  return {
    id: match.id,
    mode: match.mode,
    href: programmePackageRedirectHref(match.id, match.mode),
  };
}

function matchProgrammeFromTitle(course: {
  title?: string | null;
  deliveryType?: string | null;
}): { id: ProgrammePackageId; mode: ProgrammePackageMode } | null {
  const title = course.title?.toLowerCase() ?? "";
  const live = course.deliveryType === "live" || /\blive\b/.test(title);
  const mode: ProgrammePackageMode = live ? "live" : "recorded";
  if (/basics of aviation/.test(title)) return { id: "basics", mode };
  if (/private pilot license|\bppl\b/.test(title)) return { id: "ppl", mode };
  return null;
}
