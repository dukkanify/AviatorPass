import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { WHY_AVIATOR_PASS } from "@/features/marketing/content/atpl-pass-home";

describe("About Why Aviator Pass", () => {
  it("ships titled points as boxed cards", () => {
    expect(WHY_AVIATOR_PASS.title).toBe("Why Aviator Pass?");
    expect(WHY_AVIATOR_PASS.items.map((item) => item.title)).toEqual([
      "Understand the why.",
      "Get support that fits you.",
      "Choose a time that works for you.",
      "Learn wherever you are.",
      "Practise before the real thing.",
      "Pathways available for everyone.",
    ]);
    expect(WHY_AVIATOR_PASS.items[5]?.body.toLowerCase()).toContain("general knowledge");
    expect(WHY_AVIATOR_PASS.items[5]?.body.toLowerCase()).toContain("ppl");
    expect(WHY_AVIATOR_PASS.items[5]?.body.toLowerCase()).toContain("profession");

    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/about-page-content.tsx"),
      "utf8",
    );
    expect(source).toContain("atpl-about-why-box");
    expect(source).toContain("WHY_AVIATOR_PASS");
    expect(source).not.toContain("Why Students Choose Us");
    expect(source).not.toContain("CheckCircle2");

    const css = readFileSync(path.join(process.cwd(), "styles/atpl-pass-home.css"), "utf8");
    const titleRule = css.match(/\.atpl-about-why-box-title\s*\{[^}]+\}/)?.[0] ?? "";
    expect(titleRule).toContain("font-style: normal");
    expect(titleRule).not.toContain("italic");
  });
});
