import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

describe("About Our Mission icon", () => {
  it("uses a target-with-arrow icon instead of a flag", () => {
    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/about-page-content.tsx"),
      "utf8",
    );
    expect(source).toMatch(/key:\s*"mission"[\s\S]*Icon:\s*Goal/);
    expect(source).not.toMatch(/Icon:\s*Flag/);
    expect(source).not.toMatch(/key:\s*"mission"[\s\S]*Icon:\s*Target/);
  });
});
