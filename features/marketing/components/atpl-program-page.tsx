import Link from "@/components/ui/app-link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";

import { HeroLcpImage } from "@/components/media/hero-lcp-image";
import { Button } from "@/components/ui/button";
import {
  ATPL_COMPLETE_PACKAGE_NAME,
  ATPL_PACKAGE_JOINING_TERMS,
} from "@/constants/atpl-complete-package";
import { ACTION_LABELS } from "@/constants/programme-terms";
import { routes } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { AtplCourseFaq } from "@/features/marketing/components/atpl-course-faq";
import {
  AtplSalesClosedBanner,
  AtplSalesClosedNotice,
} from "@/features/marketing/components/atpl-sales-closed-notice";
import {
  ATPL_SALES_CLOSED_SOON,
  ATPL_SALES_CLOSED_TITLE,
} from "@/lib/marketing/atpl-sales-closed-copy";
import { AtplStickyEnrol } from "@/features/marketing/components/atpl-sticky-enrol";
import { AtplSubjectGrid } from "@/features/marketing/components/atpl-subject-grid";
import { CourseDescriptionSection } from "@/features/marketing/components/course-description-section";
import {
  ATPL_DESCRIPTION,
  ATPL_LANDING_HERO,
  atplSubjectsIncludedLabel,
  COURSE_BENEFITS,
  COURSE_OVERVIEW,
  PRICING,
} from "@/features/marketing/content/atpl-course-landing";
import { mergeProgrammeDescription } from "@/features/marketing/content/online-courses";
import { LEARNING_METHOD, PAYMENTS } from "@/features/marketing/content/atpl-pass-home";
import { MarketingSectionKicker } from "@/features/marketing/components/marketing-section-kicker";
import type { AtplPackageTierMarketing } from "@/lib/marketing/atpl-program-marketing";
import { getAtplSiteCopy } from "@/services/marketing/site-copy-service";
import type { AtplLandingSubjectPublic } from "@/types/atpl-subjects";

type AtplProgramPageProps = {
  enrollHref: string;
  priceLabel: string | null;
  packages: AtplPackageTierMarketing[];
  subjects: AtplLandingSubjectPublic[];
  salesOpen?: boolean;
};

function EnrolButton({
  enrollHref,
  className,
  size = "lg",
  label = ACTION_LABELS.chooseThisPackage,
}: {
  enrollHref: string;
  className?: string;
  size?: "lg" | "sm";
  label?: string;
}) {
  return (
    <Button size={size} variant="accent" className={cn("w-full sm:w-auto", className)} asChild>
      <Link href={enrollHref}>
        {label}
        <ArrowUpRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

function AtplProgramPageContent({
  enrollHref,
  priceLabel,
  packages,
  subjects,
  salesOpen = true,
}: AtplProgramPageProps) {
  const copy = getAtplSiteCopy();
  const hero = { ...ATPL_LANDING_HERO, ...copy.hero };
  const overview = { ...COURSE_OVERVIEW, ...copy.overview };
  const description = {
    ...mergeProgrammeDescription(copy.description, ATPL_DESCRIPTION),
    detailsKicker: copy.description.detailsKicker,
    detailsTitle: copy.description.detailsTitle,
  };
  const subjectCount = subjects.length;
  const subjectLabel = subjectCount === 1 ? "ATPL Subject" : "ATPL Subjects";
  const overviewStats = [
    { value: String(subjectCount || "-"), label: subjectLabel },
    ...COURSE_OVERVIEW.stats.slice(1),
  ];

  return (
    <>
      {salesOpen ? null : <AtplSalesClosedBanner />}
      <section className="atpl-program-hero relative isolate overflow-hidden">
        <div className="absolute inset-0 opacity-40" aria-hidden>
          <HeroLcpImage />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-b from-[var(--landing-ink)]/80 via-[var(--landing-ink)]/90 to-[var(--landing-ink)]"
          aria-hidden
        />
        <div className="container-app relative z-10 py-16 sm:py-20 lg:py-24">
          <p className="atpl-kicker atpl-kicker-hero">{hero.kicker}</p>
          <h1 className="mt-6 max-w-[18ch] font-display text-[clamp(2.2rem,5vw,3.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-white">
            {hero.headline}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/68 sm:text-lg">
            {hero.subheadline}
          </p>
          <ul className="mt-8 flex flex-col gap-2 text-sm text-white/75 sm:text-base">
            {ATPL_LANDING_HERO.proof.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
          {salesOpen ? null : <AtplSalesClosedNotice className="mt-10" />}
          <div className="mt-10 flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            {salesOpen ? (
              <Button
                size="lg"
                variant="accent"
                className="hero-cta-primary w-full px-10 sm:w-auto"
                asChild
              >
                <Link href={enrollHref}>
                  {hero.primaryCta}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : null}
            <Button
              size="lg"
              variant="outline"
              className="w-full border-white/20 bg-white/5 px-8 text-white hover:bg-white/10 hover:text-white sm:w-auto"
              asChild
            >
              <Link href="#subjects">{hero.secondaryCta}</Link>
            </Button>
            {priceLabel ? (
              <p className="text-sm font-medium text-white/70">
                From <span className="text-accent">{priceLabel}</span>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="atpl-section atpl-section-light" aria-labelledby="overview-heading">
        <div className="container-app">
          <p className="atpl-kicker">{COURSE_OVERVIEW.kicker}</p>
          <h2 id="overview-heading" className="atpl-heading mt-4 max-w-[20ch]">
            {overview.title}
          </h2>
          <p className="mt-5 max-w-2xl text-muted-foreground">{overview.body}</p>
          <div className="mt-10 grid max-w-xl grid-cols-2 gap-4">
            {overviewStats.map((stat) => (
              <div key={stat.label} className="atpl-stat-card">
                <p className="font-display text-3xl font-semibold text-[var(--landing-ink-soft)]">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CourseDescriptionSection description={description} />

      <section
        id="subjects"
        className="atpl-section atpl-section-light scroll-mt-28"
        aria-labelledby="subjects-heading"
      >
        <div className="container-app">
          <p className="atpl-kicker">Package review</p>
          <h2 id="subjects-heading" className="atpl-heading mt-4 max-w-[22ch]">
            All 13 ATPL subjects in the {ATPL_COMPLETE_PACKAGE_NAME}
          </h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Review every subject and its description before you continue. {subjectCount} theory
            papers are included, no separate purchases.
          </p>
          <AtplSubjectGrid subjects={subjects} />
        </div>
      </section>

      <section
        id="joining-terms"
        className="atpl-section atpl-section-light scroll-mt-28"
        aria-labelledby="joining-terms-heading"
      >
        <div className="container-app max-w-3xl">
          <p className="atpl-kicker">Joining terms</p>
          <h2 id="joining-terms-heading" className="atpl-heading mt-4">
            Terms for joining this package
          </h2>
          <p className="mt-4 text-muted-foreground">
            Read these terms before you choose the package. You will confirm a start date and first
            lecture time on the payment page.
          </p>
          <ol className="atpl-joining-terms mt-8">
            {ATPL_PACKAGE_JOINING_TERMS.map((term, index) => (
              <li key={term}>
                <span className="atpl-joining-term-index">{index + 1}</span>
                <p>{term}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            {salesOpen ? (
              <EnrolButton enrollHref={enrollHref} className="hero-cta-primary px-10" />
            ) : (
              <AtplSalesClosedNotice />
            )}
          </div>
        </div>
      </section>

      <section
        id="features"
        className="atpl-section atpl-section-accent scroll-mt-28"
        aria-labelledby="features-heading"
      >
        <div className="container-app">
          <p className="atpl-kicker">{COURSE_BENEFITS.kicker}</p>
          <h2 id="features-heading" className="atpl-heading mt-4 max-w-[18ch]">
            {COURSE_BENEFITS.title}
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COURSE_BENEFITS.items.map((item) => (
              <article key={item.title} className="atpl-platform-card">
                <CheckCircle2 className="size-5 text-accent" aria-hidden />
                <h3 className="mt-4 font-display text-base font-semibold text-[var(--landing-ink-soft)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="learning-method"
        className="atpl-section atpl-section-accent scroll-mt-28"
        aria-labelledby="learning-method-heading"
      >
        <div className="container-app">
          <div className="mx-auto max-w-3xl text-center">
            <MarketingSectionKicker>{LEARNING_METHOD.kicker}</MarketingSectionKicker>
            <h2 id="learning-method-heading" className="atpl-heading mt-4">
              {LEARNING_METHOD.title}
            </h2>
            <p className="mt-6 text-base leading-relaxed text-muted-foreground">
              {LEARNING_METHOD.body}
            </p>
            <ul className="mt-10 grid gap-4 text-left sm:grid-cols-2">
              {LEARNING_METHOD.points.map((point) => (
                <li key={point} className="atpl-learning-point">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                  <span className="text-sm font-medium leading-relaxed text-foreground">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        id="payments"
        className="atpl-section atpl-section-light scroll-mt-28"
        aria-labelledby="payments-heading"
      >
        <div className="container-app">
          <MarketingSectionKicker>{PAYMENTS.kicker}</MarketingSectionKicker>
          <h2 id="payments-heading" className="atpl-heading mt-4 max-w-[18ch]">
            {PAYMENTS.title}
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {PAYMENTS.intro}
          </p>
          <div className="atpl-payment-highlight mt-8">
            <p className="font-display text-base font-semibold text-[var(--landing-ink-soft)]">
              {PAYMENTS.highlight}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {PAYMENTS.highlightBody}
            </p>
          </div>
          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {PAYMENTS.regions.map((region) => (
              <div key={region.country} className="atpl-payment-region">
                <h3 className="font-display text-xl font-semibold text-[var(--landing-ink-soft)]">
                  {region.country}
                </h3>
                <div className="mt-6 space-y-4">
                  {region.methods.map((method) => (
                    <div key={method.name} className="atpl-payment-method">
                      <span className="atpl-payment-badge">{method.name}</span>
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {method.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-muted-foreground">{PAYMENTS.note}</p>
        </div>
      </section>

      <section
        id="pricing"
        className="atpl-section atpl-section-light scroll-mt-28"
        aria-labelledby="pricing-heading"
      >
        <div className="container-app">
          <p className="atpl-kicker">{PRICING.kicker}</p>
          <h2 id="pricing-heading" className="atpl-heading mt-4 max-w-[18ch]">
            {PRICING.title}
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {PRICING.blurb}
          </p>
          <div className="atpl-package-grid mt-10">
            {packages.map((pkg) => {
              const included = atplSubjectsIncludedLabel(pkg.subjectCount);
              return (
                <article
                  key={pkg.sku}
                  className={cn("atpl-package-card", pkg.featured && "atpl-package-card-featured")}
                >
                  <p className="atpl-package-card-name">{pkg.title}</p>
                  <p className="atpl-package-card-included">{included}</p>
                  <p className="atpl-package-card-blurb">{PRICING.cardBlurb}</p>
                  <ul className="atpl-package-card-bullets">
                    <li>
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                      {pkg.subjectCount === 1
                        ? "1 ATPL subject included"
                        : `${pkg.subjectCount} ATPL subjects included`}
                    </li>
                    {PRICING.bullets.map((bullet) => (
                      <li key={bullet}>
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <div className="atpl-package-card-footer">
                    <p className="atpl-package-card-price">
                      {pkg.priceLabel ?? (salesOpen ? "Stripe Checkout" : ATPL_SALES_CLOSED_TITLE)}
                    </p>
                    {salesOpen ? (
                      <EnrolButton
                        enrollHref={pkg.enrollHref}
                        label={pkg.cta}
                        className="atpl-package-card-cta hero-cta-primary"
                      />
                    ) : (
                      <p className="rounded-xl border-2 border-red-300 bg-[#b91c1c] px-3 py-2 text-center text-sm font-bold text-white">
                        {ATPL_SALES_CLOSED_TITLE}
                        <span className="mt-0.5 block text-xs font-semibold uppercase tracking-[0.12em] text-red-100">
                          {ATPL_SALES_CLOSED_SOON}
                        </span>
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <p
            className={
              salesOpen
                ? "mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground"
                : "mx-auto mt-8 max-w-2xl text-center text-sm font-bold leading-relaxed text-red-700"
            }
          >
            {salesOpen ? PRICING.note : `${ATPL_SALES_CLOSED_TITLE}. ${ATPL_SALES_CLOSED_SOON}.`}
          </p>

          <div className="mx-auto mt-16 max-w-3xl" aria-labelledby="before-enrol-heading">
            <p className="atpl-kicker">Before you enrol</p>
            <h3 id="before-enrol-heading" className="atpl-heading mt-4">
              Payment and enrolment questions
            </h3>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Clear answers about checkout, accounts, and what happens after you pay. Full Q&A also
              lives on the{" "}
              <Link
                href={routes.qa}
                className="font-medium text-accent underline-offset-4 hover:underline"
              >
                Q&A page
              </Link>
              .
            </p>
            <div className="mt-8">
              <AtplCourseFaq />
            </div>
          </div>
        </div>
      </section>

      <section className="atpl-section atpl-section-final" id="enrol">
        <div className="container-app text-center">
          <h2
            className={
              salesOpen
                ? "atpl-heading-light mx-auto max-w-[18ch]"
                : "mx-auto max-w-[18ch] font-display text-3xl font-bold tracking-tight text-red-400 sm:text-4xl"
            }
          >
            {salesOpen ? "Ready to enrol in Aviator Pass?" : ATPL_SALES_CLOSED_TITLE}
          </h2>
          <p
            className={
              salesOpen
                ? "mx-auto mt-5 max-w-md text-white/55"
                : "mx-auto mt-5 max-w-md text-sm font-bold uppercase tracking-[0.16em] text-red-200"
            }
          >
            {salesOpen
              ? "Continue to secure checkout. No registration until payment succeeds."
              : ATPL_SALES_CLOSED_SOON}
          </p>
          <div className="mt-8 flex w-full max-w-sm flex-col justify-center gap-3 sm:mx-auto sm:max-w-none sm:flex-row sm:flex-wrap">
            {salesOpen ? (
              <EnrolButton enrollHref={enrollHref} className="hero-cta-primary px-10" />
            ) : (
              <AtplSalesClosedNotice className="mx-auto text-left" />
            )}
            <Button
              size="lg"
              variant="outline"
              className="w-full border-white/20 bg-white/5 text-white hover:bg-white/10 sm:w-auto"
              asChild
            >
              <Link href={routes.home}>Back to Home</Link>
            </Button>
          </div>
        </div>
      </section>

      {salesOpen ? <AtplStickyEnrol enrollHref={enrollHref} priceLabel={priceLabel} /> : null}
    </>
  );
}

export { AtplProgramPageContent };
