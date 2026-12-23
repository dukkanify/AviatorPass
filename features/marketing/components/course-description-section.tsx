import { ArrowUpRight } from "lucide-react";

import { CopyBlocks } from "@/features/marketing/components/copy-blocks";
import { COURSE_DESCRIPTION_HEADINGS } from "@/features/marketing/content/online-courses";

export type CourseDescriptionCopy = {
  whatIs: string;
  whoFor: string;
  includes: string;
  benefits: string;
  detailsDownload?: string;
  detailsKicker?: string;
  detailsTitle?: string;
};

const ITEMS = [
  { key: "whatIs", heading: COURSE_DESCRIPTION_HEADINGS.whatIs },
  { key: "whoFor", heading: COURSE_DESCRIPTION_HEADINGS.whoFor },
  { key: "includes", heading: COURSE_DESCRIPTION_HEADINGS.includes },
  { key: "benefits", heading: COURSE_DESCRIPTION_HEADINGS.benefits },
] as const;

function CourseDescriptionSection({ description }: { description: CourseDescriptionCopy }) {
  const download = description.detailsDownload?.trim() ?? "";
  const kicker = description.detailsKicker?.trim() || COURSE_DESCRIPTION_HEADINGS.kicker;
  const title = description.detailsTitle?.trim() || COURSE_DESCRIPTION_HEADINGS.title;

  return (
    <section className="atpl-section atpl-section-light" aria-labelledby="course-details-heading">
      <div className="container-app">
        <p className="atpl-kicker">{kicker}</p>
        <h2 id="course-details-heading" className="atpl-heading mt-4 max-w-[16ch]">
          {title}
        </h2>
        <div className="atpl-course-detail-grid">
          {ITEMS.map((item) => (
            <article key={item.key} className="atpl-course-detail-card">
              <h3 className="atpl-course-detail-title">{item.heading}</h3>
              <CopyBlocks className="atpl-course-detail-body" text={description[item.key]} />
            </article>
          ))}
        </div>
        {download ? (
          <p className="atpl-course-detail-download">
            <a href={download} target="_blank" rel="noreferrer">
              {COURSE_DESCRIPTION_HEADINGS.download}
              <ArrowUpRight aria-hidden />
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}

export { CourseDescriptionSection };
