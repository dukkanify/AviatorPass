/**
 * Site copy resolve / update / reset for Super Admin CMS.
 */

import {
  getSiteCopyDefaults,
  getSiteCopyPageDef,
  isSiteCopyPageId,
  parseQaTopic,
  QA_CMS_ITEM_COUNT,
  SITE_COPY_PAGES,
} from "@/services/marketing/site-copy-catalog";
import { QA_ITEMS, QA_PAGE } from "@/features/marketing/content/qa";
import { WHY_AVIATOR_PASS, WHY_CHOOSE } from "@/features/marketing/content/atpl-pass-home";
import { readSiteCopyDb, writeSiteCopyDb } from "@/services/marketing/site-copy-store";
import type {
  SiteCopyPageId,
  SiteCopyPageOverrides,
  SiteCopyPageSnapshot,
} from "@/types/site-copy";

function mergePageCopy(
  pageId: SiteCopyPageId,
  overrides: SiteCopyPageOverrides | undefined,
): Record<string, string> {
  const defaults = getSiteCopyDefaults(pageId);
  const merged = { ...defaults };
  if (!overrides) return merged;
  for (const key of Object.keys(defaults)) {
    const override = overrides[key];
    if (typeof override !== "string" || !override.trim()) continue;
    if (key === "about.vision" && /middle\s*east/i.test(override)) continue;
    merged[key] = override;
  }
  return merged;
}

/** Resolved flat copy for a marketing page (defaults ← overrides). */
export function resolvePageCopy(pageId: SiteCopyPageId): Record<string, string> {
  const db = readSiteCopyDb();
  return mergePageCopy(pageId, db.pages[pageId]);
}

export function getPageCopy(field: string, pageId: SiteCopyPageId): string {
  return resolvePageCopy(pageId)[field] ?? "";
}

export function listSiteCopySnapshots(): SiteCopyPageSnapshot[] {
  const db = readSiteCopyDb();
  return SITE_COPY_PAGES.map((page) => {
    const defaults = getSiteCopyDefaults(page.id);
    const overrides = db.pages[page.id] ?? {};
    const resolved = mergePageCopy(page.id, overrides);
    return {
      id: page.id,
      label: page.label,
      path: page.path,
      fields: page.fields.map((field) => {
        const defaultValue = defaults[field.key] ?? "";
        const value = resolved[field.key] ?? defaultValue;
        const overridden =
          typeof overrides[field.key] === "string" && overrides[field.key]!.trim().length > 0;
        return { ...field, defaultValue, value, overridden };
      }),
    };
  });
}

export function getSiteCopySnapshot(pageId: SiteCopyPageId): SiteCopyPageSnapshot {
  const all = listSiteCopySnapshots();
  const snap = all.find((p) => p.id === pageId);
  if (!snap) throw new Error(`Unknown site copy page: ${pageId}`);
  return snap;
}

export function updatePageCopy(
  pageId: SiteCopyPageId,
  fields: Record<string, string>,
): SiteCopyPageSnapshot {
  getSiteCopyPageDef(pageId);
  const defaults = getSiteCopyDefaults(pageId);
  const allowed = new Set(Object.keys(defaults));
  const db = readSiteCopyDb();
  const next: SiteCopyPageOverrides = { ...(db.pages[pageId] ?? {}) };

  for (const [key, raw] of Object.entries(fields)) {
    if (!allowed.has(key)) continue;
    const value = typeof raw === "string" ? raw : "";
    if (!value.trim() || value === defaults[key]) {
      delete next[key];
    } else {
      next[key] = value;
    }
  }

  if (Object.keys(next).length === 0) {
    delete db.pages[pageId];
  } else {
    db.pages[pageId] = next;
  }
  db.updatedAt = new Date().toISOString();
  writeSiteCopyDb(db);
  return getSiteCopySnapshot(pageId);
}

export function resetPageCopy(pageId: SiteCopyPageId): SiteCopyPageSnapshot {
  getSiteCopyPageDef(pageId);
  const db = readSiteCopyDb();
  delete db.pages[pageId];
  db.updatedAt = new Date().toISOString();
  writeSiteCopyDb(db);
  return getSiteCopySnapshot(pageId);
}

export function resetFieldCopy(pageId: SiteCopyPageId, fieldKey: string): SiteCopyPageSnapshot {
  getSiteCopyPageDef(pageId);
  const defaults = getSiteCopyDefaults(pageId);
  if (!(fieldKey in defaults)) {
    throw new Error(`Unknown field ${fieldKey} on page ${pageId}`);
  }
  const db = readSiteCopyDb();
  const page = { ...(db.pages[pageId] ?? {}) };
  delete page[fieldKey];
  if (Object.keys(page).length === 0) {
    delete db.pages[pageId];
  } else {
    db.pages[pageId] = page;
  }
  db.updatedAt = new Date().toISOString();
  writeSiteCopyDb(db);
  return getSiteCopySnapshot(pageId);
}

export function parseSiteCopyPageId(value: unknown): SiteCopyPageId | null {
  if (typeof value !== "string") return null;
  return isSiteCopyPageId(value) ? value : null;
}

/** Typed helpers for marketing components. */
export function getHomeSiteCopy() {
  const c = resolvePageCopy("home");
  return {
    hero: {
      kicker: c["hero.kicker"],
      headline: c["hero.headline"],
      subheadline: c["hero.subheadline"],
      audience: c["hero.audience"],
      primaryCta: c["hero.primaryCta"],
      secondaryCta: c["hero.secondaryCta"],
    },
    about: {
      kicker: c["about.kicker"],
      title: c["about.title"],
      whoWeAreTitle: c["about.whoWeAreTitle"],
      whoWeAre: c["about.whoWeAre"],
      missionTitle: c["about.missionTitle"],
      mission: c["about.mission"],
      visionTitle: c["about.visionTitle"],
      vision: c["about.vision"],
      historyTitle: c["about.historyTitle"],
      history: c["about.history"],
      valuesHeading: c["about.valuesHeading"],
      values: [0, 1, 2, 3].map((i) => ({
        title: c[`about.values.${i}.title`] ?? "",
        body: c[`about.values.${i}.body`] ?? "",
      })),
    },
    whyAviatorPass: {
      title: c["whyAviatorPass.title"] || WHY_AVIATOR_PASS.title,
      items: WHY_AVIATOR_PASS.items.map((item, i) => ({
        title: c[`whyAviatorPass.items.${i}.title`] || item.title,
        body: c[`whyAviatorPass.items.${i}.body`] || item.body,
      })),
    },
    whyChoose: {
      kicker: c["whyChoose.kicker"] || WHY_CHOOSE.kicker,
      title: c["whyChoose.title"] || WHY_CHOOSE.title,
      features: WHY_CHOOSE.features.map((item, i) => ({
        title: c[`whyChoose.features.${i}.title`] || item.title,
        body: c[`whyChoose.features.${i}.body`] || item.body,
      })),
    },
    howItWorks: {
      kicker: c["howItWorks.kicker"],
      title: c["howItWorks.title"],
      subtitle: c["howItWorks.subtitle"],
      steps: [0, 1, 2, 3].map((i) => ({
        title: c[`howItWorks.steps.${i}.title`] ?? "",
        body: c[`howItWorks.steps.${i}.body`] ?? "",
      })),
    },
  };
}

export function getAtplSiteCopy() {
  const c = resolvePageCopy("atpl");
  return {
    hero: {
      kicker: c["hero.kicker"],
      headline: c["hero.headline"],
      subheadline: c["hero.subheadline"],
      primaryCta: c["hero.primaryCta"],
      secondaryCta: c["hero.secondaryCta"],
    },
    overview: {
      title: c["overview.title"],
      body: c["overview.body"],
    },
    description: {
      detailsKicker: c.detailsKicker,
      detailsTitle: c.detailsTitle,
      whatIs: c.whatIs,
      whoFor: c.whoFor,
      includes: c.includes,
      benefits: c.benefits,
      detailsDownload: c.detailsDownload,
    },
  };
}

export function getOnlineCoursesHubSiteCopy() {
  const c = resolvePageCopy("online-courses");
  return {
    kicker: c["hub.kicker"],
    title: c["hub.title"],
    intro: c["hub.intro"],
    locationsLabel: c["hub.locationsLabel"],
  };
}

export function getProgrammePageSiteCopy(
  pageId: "online-courses-basics" | "online-courses-ppl" | "online-courses-elp",
) {
  const c = resolvePageCopy(pageId);
  return {
    kicker: c.kicker,
    title: c.title,
    intro: c.intro,
    detailsKicker: c.detailsKicker,
    detailsTitle: c.detailsTitle,
    whatIs: c.whatIs,
    whoFor: c.whoFor,
    includes: c.includes,
    benefits: c.benefits,
    detailsDownload: c.detailsDownload,
  };
}

export function getQaSiteCopy() {
  const c = resolvePageCopy("qa");
  return {
    kicker: c.kicker || QA_PAGE.kicker,
    title: c.title || QA_PAGE.title,
    intro: c.intro || QA_PAGE.intro,
    heading: c.heading || QA_PAGE.heading,
    items: Array.from({ length: QA_CMS_ITEM_COUNT }, (_, i) => {
      const fallback = QA_ITEMS[i];
      return {
        topic: parseQaTopic(c[`items.${i}.topic`] || fallback?.topic),
        q: (c[`items.${i}.q`] || fallback?.q || "").trim(),
        a: (c[`items.${i}.a`] || fallback?.a || "").trim(),
      };
    }).filter((item) => item.q.length > 0),
  };
}

export function getFlightpathSiteCopy() {
  const c = resolvePageCopy("flightpath");
  return {
    kicker: c.kicker,
    title: c.title,
    subtitle: c.subtitle,
    intro: c.intro,
  };
}

export function getLiveSiteCopy() {
  const c = resolvePageCopy("live");
  return {
    kicker: c.kicker,
    title: c.title,
    subtitle: c.subtitle,
    intro: c.intro,
  };
}

export function getContactSiteCopy() {
  const c = resolvePageCopy("contact");
  return {
    kicker: c.kicker,
    title: c.title,
    intro: c.intro,
  };
}
