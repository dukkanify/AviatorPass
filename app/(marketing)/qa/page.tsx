import type { Metadata } from "next";

import Link from "@/components/ui/app-link";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { ACTION_LABELS } from "@/constants/programme-terms";
import { routes } from "@/constants/routes";
import { QaCardGrid } from "@/features/marketing/components/qa-card-grid";
import { getQaSiteCopy } from "@/services/marketing/site-copy-service";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Q&A",
  description:
    "Answers about Aviator Pass Foundation, PPL, ATPL, certificates, live training, and enrolment.",
  alternates: { canonical: routes.qa },
  openGraph: {
    title: `Q&A | ${siteConfig.name}`,
    description:
      "Frequently asked questions about Basics of Aviation, PPL, certificates, and the ATPL Complete Package.",
    url: routes.qa,
  },
};

export default function QaPage() {
  const page = getQaSiteCopy();

  return (
    <div className="landing-root home-premium">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: page.items.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }}
      />

      <section className="atpl-section atpl-section-dark pt-16 sm:pt-20">
        <div className="container-app max-w-3xl">
          <p className="atpl-kicker">{page.kicker}</p>
          <h1 className="atpl-heading-light mt-4">{page.title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/70">{page.intro}</p>
        </div>
      </section>

      <section className="atpl-section atpl-section-light" aria-labelledby="qa-heading">
        <div className="container-app">
          <h2 id="qa-heading" className="atpl-heading">
            {page.heading}
          </h2>
          <div className="mt-8">
            <QaCardGrid items={page.items} />
          </div>
          <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild className="hero-cta-primary">
              <Link href={routes.onlineCourses}>{ACTION_LABELS.browseCourses}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={routes.contact}>Contact an advisor</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
