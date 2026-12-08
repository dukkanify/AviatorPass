import type { Metadata } from "next";

import { routes } from "@/constants/routes";
import { ProgrammeCoursePage } from "@/features/marketing/components/programme-course-page";
import { mergeProgrammeDescription, PPL_PAGE } from "@/features/marketing/content/online-courses";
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
  title: "Private Pilot License",
  description:
    "Private Pilot License on Aviator Pass. One course page with Recorded and Live 1:1 packages, taught by EASA Certified Instructors.",
  alternates: { canonical: routes.onlineCoursesPpl },
};

export default async function PrivatePilotLicensePage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const highlight = parseProgrammePackageMode(params.mode);
  const country = await resolveRequestCheckoutCountry(params.country);
  const copy = getProgrammePageSiteCopy("online-courses-ppl");
  const defaults = PROGRAMME_PACKAGE_PAGES.ppl;
  const page = {
    ...defaults,
    kicker: copy.kicker || PPL_PAGE.kicker || defaults.kicker,
    title: copy.title || PPL_PAGE.title || defaults.title,
    intro: copy.intro || PPL_PAGE.intro || defaults.intro,
  };
  const packages = getProgrammePackageMarketing("ppl", country);
  const description = {
    ...mergeProgrammeDescription(copy, PPL_PAGE),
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
