import type { Metadata } from "next";

import { routes } from "@/constants/routes";
import { ProgrammeCoursePage } from "@/features/marketing/components/programme-course-page";
import { BASICS_PAGE, mergeProgrammeDescription } from "@/features/marketing/content/online-courses";
import { resolveRequestCheckoutCountry } from "@/lib/marketing/checkout-country";
import {
  getProgrammePackageMarketing,
  parseProgrammePackageMode,
  PROGRAMME_PACKAGE_PAGES,
} from "@/lib/marketing/programme-packages";
import { getProgrammePageSiteCopy } from "@/services/marketing/site-copy-service";

export const dynamic = "force-dynamic";

type PageProps = { searchParams?: Promise<{ mode?: string; country?: string }> };

export const metadata: Metadata = {
  title: "Basics of Aviation",
  description:
    "Basics of Aviation on Aviator Pass. One course page with Recorded and Live 1:1 packages, taught by EASA Certified Instructors.",
  alternates: { canonical: routes.onlineCoursesBasics },
};

export default async function BasicsOfAviationPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const highlight = parseProgrammePackageMode(params.mode);
  const country = await resolveRequestCheckoutCountry(params.country);
  const copy = getProgrammePageSiteCopy("online-courses-basics");
  const defaults = PROGRAMME_PACKAGE_PAGES.basics;
  const page = {
    ...defaults,
    kicker: copy.kicker || BASICS_PAGE.kicker || defaults.kicker,
    title: copy.title || BASICS_PAGE.title || defaults.title,
    intro: copy.intro || BASICS_PAGE.intro || defaults.intro,
  };
  const packages = getProgrammePackageMarketing("basics", country);
  const description = {
    ...mergeProgrammeDescription(copy, BASICS_PAGE),
    detailsKicker: copy.detailsKicker,
    detailsTitle: copy.detailsTitle,
  };

  return (
    <ProgrammeCoursePage
      page={page}
      packages={packages}
      highlight={highlight}
      description={description}
    />
  );
}
