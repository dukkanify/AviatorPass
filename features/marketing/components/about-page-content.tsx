import {
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  Eye,
  Globe,
  Goal,
  GraduationCap,
  History,
  Lightbulb,
  MonitorPlay,
  Route,
  Scale,
  Shield,
  Users,
  Video,
} from "lucide-react";

import { PartnerStrip } from "@/features/marketing/components/partner-strip";
import { MarketingSectionKicker } from "@/features/marketing/components/marketing-section-kicker";
import { ABOUT, PLATFORM_FEATURES } from "@/features/marketing/content/atpl-pass-home";
import { getHomeSiteCopy } from "@/services/marketing/site-copy-service";

const VALUE_ICONS = [Shield, GraduationCap, Route, Scale] as const;


const WHY_AVIATOR_PASS_ICONS = [
  Lightbulb,
  Users,
  CalendarCheck,
  Globe,
  ClipboardCheck,
  Route,
] as const;

const PLATFORM_ICONS = [
  Video,
  MonitorPlay,
  BarChart3,
  Award,
  GraduationCap,
  BookOpen,
  BookOpen,
  Shield,
  MonitorPlay,
] as const;

function AboutPageContent() {
  const copy = getHomeSiteCopy();
  const about = {
    title: copy.about.title || ABOUT.title,
    whoWeAreTitle: copy.about.whoWeAreTitle || "Who We Are",
    whoWeAre: copy.about.whoWeAre || ABOUT.whoWeAre,
    missionTitle: copy.about.missionTitle || "Our Mission",
    mission: copy.about.mission || ABOUT.mission,
    visionTitle: copy.about.visionTitle || "Our Vision",
    vision: copy.about.vision || ABOUT.vision,
    historyTitle: copy.about.historyTitle || "Our History",
    history: copy.about.history || ABOUT.history,
    valuesHeading: copy.about.valuesHeading || "Our Values",
    values: copy.about.values.map((v, i) => ({
      title: v.title || ABOUT.values[i]?.title || "",
      body: v.body || ABOUT.values[i]?.body || "",
    })),
  };
  const whyAviatorPass = copy.whyAviatorPass;

  const profileSegments = [
    { key: "whoWeAre" as const, title: about.whoWeAreTitle, Icon: BookOpen },
    { key: "mission" as const, title: about.missionTitle, Icon: Goal },
    { key: "vision" as const, title: about.visionTitle, Icon: Eye },
  ];

  const segmentBodies = {
    whoWeAre: about.whoWeAre,
    mission: about.mission,
    vision: about.vision,
  } as const;

  return (
    <>
      <section className="atpl-about-hero">
        <div className="container-app">
          <MarketingSectionKicker>About</MarketingSectionKicker>
          <h1 className="atpl-heading-light mt-5 max-w-[16ch]">{about.title}</h1>
          <div className="atpl-about-hero-rule" aria-hidden />
        </div>
      </section>

      <section
        id="about"
        className="atpl-section atpl-section-light atpl-section-about scroll-mt-28"
      >
        <div className="container-app atpl-about-profile">
          <div className="atpl-about-segments">
            {profileSegments.map(({ key, title, Icon }) => (
              <article key={key} className="atpl-about-segment">
                <div className="atpl-about-segment-head">
                  <h2 className="atpl-about-segment-title">{title}</h2>
                  <span className="atpl-about-segment-icon" aria-hidden>
                    <Icon />
                  </span>
                </div>
                <div className="atpl-about-segment-body">
                  {segmentBodies[key]
                    .split(/\n\n+/)
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                </div>
              </article>
            ))}
          </div>

          <div className="atpl-about-profile-side">
            <article className="atpl-about-segment">
              <div className="atpl-about-segment-head">
                <h2 className="atpl-about-segment-title">{about.historyTitle}</h2>
                <span className="atpl-about-segment-icon" aria-hidden>
                  <History />
                </span>
              </div>
              <div className="atpl-about-segment-body">
                <p>{about.history}</p>
              </div>
            </article>

            <div className="atpl-about-values-block">
              <h2 className="atpl-about-values-heading">{about.valuesHeading}</h2>
              <div className="atpl-about-values">
                {about.values.map((v, i) => {
                  const Icon = VALUE_ICONS[i % VALUE_ICONS.length]!;
                  return (
                    <article key={v.title} className="atpl-about-value">
                      <span className="atpl-about-value-icon" aria-hidden>
                        <Icon />
                      </span>
                      <h3 className="atpl-about-value-title">{v.title}</h3>
                      <p className="atpl-about-value-body">{v.body}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="atpl-about-why-section">
        <div className="container-app">
          <div className="atpl-about-why-copy">
            <h2 className="atpl-heading-light">{whyAviatorPass.title}</h2>
          </div>
          <div className="atpl-about-why-grid">
            {whyAviatorPass.items.map((item, i) => {
              const Icon = WHY_AVIATOR_PASS_ICONS[i]!;
              return (
                <article key={item.title} className="atpl-about-why-box">
                  <span className="atpl-about-why-box-icon" aria-hidden>
                    <Icon />
                  </span>
                  <h3 className="atpl-about-why-box-title">{item.title}</h3>
                  <p className="atpl-about-why-box-body">{item.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="atpl-section atpl-section-light">
        <div className="container-app">
          <MarketingSectionKicker>{PLATFORM_FEATURES.kicker}</MarketingSectionKicker>
          <h2 className="atpl-heading mt-4 max-w-[20ch]">{PLATFORM_FEATURES.title}</h2>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORM_FEATURES.items.map((item, i) => {
              const Icon = PLATFORM_ICONS[i % PLATFORM_ICONS.length]!;
              return (
                <article key={item.title} className="atpl-platform-card">
                  <Icon className="h-6 w-6 text-accent" aria-hidden />
                  <h3 className="mt-4 font-display text-lg font-semibold text-[var(--landing-ink-soft)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <PartnerStrip size="large" />
    </>
  );
}

export { AboutPageContent };
