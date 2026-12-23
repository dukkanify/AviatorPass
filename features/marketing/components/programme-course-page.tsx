import Link from "@/components/ui/app-link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EasaBadge } from "@/features/marketing/components/easa-badge";
import { cn } from "@/lib/utils";
import {
  CourseDescriptionSection,
  type CourseDescriptionCopy,
} from "@/features/marketing/components/course-description-section";
import {
  PROGRAMME_PACKAGE_PRICING,
  type ProgrammePackageMarketing,
  type ProgrammePackageMode,
  type ProgrammePackagePageDef,
} from "@/lib/marketing/programme-packages";

type ProgrammeCoursePageProps = {
  page: ProgrammePackagePageDef;
  packages: ProgrammePackageMarketing[];
  highlight?: ProgrammePackageMode | null;
  description: CourseDescriptionCopy;
};

function ProgrammeCoursePage({
  page,
  packages,
  highlight,
  description,
}: ProgrammeCoursePageProps) {
  return (
    <div className="landing-root home-premium">
      <section className="atpl-section atpl-section-dark pt-16 sm:pt-20">
        <div className="container-app max-w-3xl">
          <p className="atpl-kicker">{page.kicker}</p>
          <h1 className="atpl-heading-light mt-4">{page.title}</h1>
          <p className="mt-2 text-sm font-medium text-accent">{page.commonName}</p>
          <p className="mt-5 text-base leading-relaxed text-white/70">{page.intro}</p>
          <div className="mt-6">
            <EasaBadge variant="dark" />
          </div>
          <div className="mt-8">
            <Button variant="accent" className="hero-cta-primary w-full sm:w-auto" asChild>
              <a href="#packages">
                {PROGRAMME_PACKAGE_PRICING.kicker}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <CourseDescriptionSection description={description} />

      <section
        id="packages"
        className="atpl-section atpl-section-light scroll-mt-28"
        aria-labelledby="programme-packages-heading"
      >
        <div className="container-app">
          <p className="atpl-kicker">{PROGRAMME_PACKAGE_PRICING.kicker}</p>
          <h2 id="programme-packages-heading" className="atpl-heading mt-4 max-w-[18ch]">
            {PROGRAMME_PACKAGE_PRICING.title}
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {PROGRAMME_PACKAGE_PRICING.blurb}
          </p>
          <div className="atpl-package-grid atpl-package-grid-two mt-10">
            {packages.map((pkg) => {
              const selected = highlight === pkg.mode;
              return (
                <article
                  key={pkg.sku}
                  id={pkg.mode}
                  className={cn("atpl-package-card", selected && "atpl-package-card-featured")}
                >
                  <p className="atpl-package-card-name">{pkg.title}</p>
                  <p className="atpl-package-card-included">{pkg.included}</p>
                  <p className="atpl-package-card-blurb">{pkg.blurb}</p>
                  <ul className="atpl-package-card-bullets">
                    {pkg.bullets.map((bullet) => (
                      <li key={bullet}>
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <div className="atpl-package-card-footer">
                    <p className="atpl-package-card-price">{pkg.priceLabel ?? "Stripe Checkout"}</p>
                    <Button
                      variant="accent"
                      className="atpl-package-card-cta hero-cta-primary"
                      asChild
                    >
                      <Link href={pkg.enrollHref}>
                        {PROGRAMME_PACKAGE_PRICING.cta}
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export { ProgrammeCoursePage };
