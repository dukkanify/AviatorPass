import { afterEach, describe, expect, it } from "vitest";

import { ABOUT, HERO } from "@/features/marketing/content/atpl-pass-home";
import {
  getHomeSiteCopy,
  getQaSiteCopy,
  listSiteCopySnapshots,
  resetFieldCopy,
  resetPageCopy,
  resolvePageCopy,
  updatePageCopy,
} from "@/services/marketing/site-copy-service";
import { resetSiteCopyDbForTests } from "@/services/marketing/site-copy-store";

afterEach(() => {
  resetSiteCopyDbForTests();
});

describe("site copy CMS", () => {
  it("resolves code defaults when no overrides exist", () => {
    const copy = resolvePageCopy("home");
    expect(copy["hero.headline"]).toBe(HERO.headline);
    expect(copy["hero.kicker"]).toBe(HERO.kicker);
    expect(getHomeSiteCopy().hero.headline).toBe(HERO.headline);
  });

  it("merges overrides over defaults and ignores empty strings", () => {
    updatePageCopy("home", {
      "hero.headline": "Train with Aviator Pass today",
      "hero.kicker": "   ",
    });
    const copy = resolvePageCopy("home");
    expect(copy["hero.headline"]).toBe("Train with Aviator Pass today");
    expect(copy["hero.kicker"]).toBe(HERO.kicker);
  });

  it("treats value equal to default as not overridden", () => {
    updatePageCopy("home", { "hero.headline": HERO.headline });
    const snap = listSiteCopySnapshots().find((p) => p.id === "home");
    const headline = snap?.fields.find((f) => f.key === "hero.headline");
    expect(headline?.overridden).toBe(false);
  });

  it("resets a single field and a whole page", () => {
    updatePageCopy("home", {
      "hero.headline": "Custom headline",
      "hero.primaryCta": "Custom CTA",
    });
    resetFieldCopy("home", "hero.headline");
    expect(resolvePageCopy("home")["hero.headline"]).toBe(HERO.headline);
    expect(resolvePageCopy("home")["hero.primaryCta"]).toBe("Custom CTA");

    resetPageCopy("home");
    expect(resolvePageCopy("home")["hero.primaryCta"]).toBe(HERO.primaryCta);
  });

  it("lists all marketing pages with field snapshots", () => {
    const pages = listSiteCopySnapshots();
    expect(pages.map((p) => p.id)).toEqual([
      "home",
      "atpl",
      "online-courses",
      "online-courses-basics",
      "online-courses-ppl",
      "online-courses-elp",
      "qa",
      "flightpath",
      "live",
      "contact",
    ]);
    expect(pages.every((p) => p.fields.length > 0)).toBe(true);
  });

  it("exposes the full About section for Home site copy", () => {
    const home = listSiteCopySnapshots().find((p) => p.id === "home");
    const keys = home?.fields.map((f) => f.key) ?? [];
    expect(keys).toContain("about.mission");
    expect(keys).toContain("about.vision");
    expect(keys).toContain("about.history");
    expect(keys).toContain("about.values.0.title");
    expect(keys).toContain("whyAviatorPass.title");
    expect(keys).toContain("whyAviatorPass.items.5.body");
    expect(keys).toContain("whyChoose.features.0.title");

    updatePageCopy("home", { "about.mission": "Custom mission for Aviator Pass" });
    expect(getHomeSiteCopy().about.mission).toBe("Custom mission for Aviator Pass");
    expect(getHomeSiteCopy().about.vision).toBe(ABOUT.vision);
  });

  it("drops a stored Middle East vision override", () => {
    expect(ABOUT.vision.toLowerCase()).toContain("world's most");
    expect(ABOUT.vision.toLowerCase()).not.toContain("middle east");

    updatePageCopy("home", {
      "about.vision":
        "To build the Middle East's most trusted aviation learning community, where aspiring aviators, pilots, instructors, and aviation organizations connect, learn, and grow together.",
    });
    const vision = getHomeSiteCopy().about.vision ?? "";
    expect(vision).toBe(ABOUT.vision);
    expect(vision.toLowerCase()).not.toContain("middle east");
  });

  it("exposes the homepage hero audience line for Site copy", () => {
    const home = listSiteCopySnapshots().find((p) => p.id === "home");
    const audience = home?.fields.find((f) => f.key === "hero.audience");
    expect(audience?.defaultValue).toBe(HERO.audience);
    expect(audience?.overridden).toBe(false);

    updatePageCopy("home", {
      "hero.audience": "Serving students across the Gulf and worldwide.",
    });
    expect(getHomeSiteCopy().hero.audience).toBe("Serving students across the Gulf and worldwide.");
    expect(getHomeSiteCopy().hero.headline).toBe(HERO.headline);
  });

  it("exposes How It Works fields for Home site copy", () => {
    const home = listSiteCopySnapshots().find((p) => p.id === "home");
    const keys = home?.fields.map((f) => f.key) ?? [];
    expect(keys).toContain("howItWorks.title");
    expect(keys).toContain("howItWorks.steps.0.title");
    expect(keys).toContain("howItWorks.steps.3.body");

    updatePageCopy("home", { "howItWorks.steps.0.title": "Open your account" });
    expect(getHomeSiteCopy().howItWorks.steps[0]?.title).toBe("Open your account");
    expect(getHomeSiteCopy().howItWorks.title).toBe("How It Works");
  });

  it("lets Super Admin rewrite Why Aviator Pass, Why Choose, and Q&A", () => {
    updatePageCopy("home", {
      "whyAviatorPass.items.5.body": "CMS pathways for every audience.",
      "whyChoose.features.5.body": "CMS EASA syllabus line.",
    });
    expect(getHomeSiteCopy().whyAviatorPass.items[5]?.body).toBe(
      "CMS pathways for every audience.",
    );
    expect(getHomeSiteCopy().whyChoose.features[5]?.body).toBe("CMS EASA syllabus line.");

    const qa = listSiteCopySnapshots().find((page) => page.id === "qa");
    expect(qa?.fields.some((field) => field.key === "items.0.q")).toBe(true);
    expect(qa?.fields.some((field) => field.key === "items.17.q")).toBe(true);

    updatePageCopy("qa", {
      heading: "Questions we hear often",
      "items.17.q": "Can I add a new question from Site copy?",
      "items.17.a": "Yes. Spare slots appear at the bottom of Q&A.",
    });
    const liveQa = getQaSiteCopy();
    expect(liveQa.heading).toBe("Questions we hear often");
    expect(liveQa.items.some((item) => item.q.includes("new question from Site copy"))).toBe(true);
  });
});
