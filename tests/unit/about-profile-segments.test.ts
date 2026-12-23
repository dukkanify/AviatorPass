import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

describe("About Who We Are, Mission, and Vision segments", () => {
  it("renders those blocks as boxed segments like Our Values", () => {
    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/about-page-content.tsx"),
      "utf8",
    );
    expect(source).toContain("profileSegments");
    expect(source).toContain("atpl-about-segment");
    expect(source).toContain("atpl-about-values");
    expect(source).not.toContain("Built for every stage of the pilot journey");
    expect(source).not.toContain("atpl-about-intro");
    expect(source).toMatch(/key:\s*"whoWeAre"[\s\S]*title:\s*about\.whoWeAreTitle/);
    expect(source).toContain('whoWeAreTitle: copy.about.whoWeAreTitle || "Who We Are"');
    expect(source).toMatch(/key:\s*"mission"[\s\S]*Icon:\s*Goal/);
    expect(source).toMatch(/key:\s*"vision"[\s\S]*title:\s*about\.visionTitle/);
    expect(source).toContain('visionTitle: copy.about.visionTitle || "Our Vision"');
  });
});
