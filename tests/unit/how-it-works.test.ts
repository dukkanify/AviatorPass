import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { HOW_IT_WORKS } from "@/features/marketing/content/atpl-pass-home";

describe("How It Works", () => {
  it("starts with choosing a pathway, not creating an account", () => {
    expect(HOW_IT_WORKS.steps.map((step) => step.title)).toEqual([
      "Choose Your Pathway",
      "Choose Your Package",
      "Book Your Session",
      "Start Learning",
    ]);
    expect(HOW_IT_WORKS.steps[0]?.body).toMatch(/course you want/i);
    expect(HOW_IT_WORKS.steps[1]?.body).toMatch(/package that suits/i);
    expect(HOW_IT_WORKS.subtitle).not.toMatch(/sign-up/i);
    expect(HOW_IT_WORKS.steps.some((step) => /create an account/i.test(step.title))).toBe(false);
  });

  it("renders arrows between homepage steps", () => {
    const page = readFileSync(
      path.join(process.cwd(), "features/marketing/components/atpl-pass-homepage.tsx"),
      "utf8",
    );
    expect(page).toContain("atpl-how-arrow");
    expect(page).toContain("atpl-how-connector");
    expect(page).toContain("ArrowRight");
    const css = readFileSync(path.join(process.cwd(), "styles/atpl-pass-home.css"), "utf8");
    expect(css).toMatch(/atpl-how-connector/);
    expect(css).toMatch(/align-items:\s*center/);
  });
});
