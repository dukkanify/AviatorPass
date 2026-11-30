import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { QA_ITEMS, QA_PAGE } from "@/features/marketing/content/qa";

const PAYMENT_START = /pay|account before|currency|apple pay|payment fails/i;

describe("Q&A page", () => {
  it("uses Frequently Asked Questions as the section heading", () => {
    expect(QA_PAGE.heading).toBe("Frequently Asked Questions");
    expect(QA_PAGE.heading).not.toMatch(/then enrolment/i);
    expect(QA_PAGE.heading).not.toMatch(/What to know before you enrol/i);
  });

  it("opens with programmes, not payment", () => {
    expect(QA_ITEMS[0]?.topic).toBe("courses");
    expect(QA_ITEMS[0]?.q).not.toMatch(PAYMENT_START);
    const firstEnrolment = QA_ITEMS.findIndex((item) => item.topic === "enrolment");
    expect(firstEnrolment).toBeGreaterThan(0);
    expect(QA_ITEMS.slice(0, firstEnrolment).every((item) => item.topic !== "enrolment")).toBe(
      true,
    );
  });

  it("covers Foundation, PPL, and certificates", () => {
    const text = QA_ITEMS.map((item) => `${item.q} ${item.a}`).join("\n");
    expect(text).toMatch(/Foundation/i);
    expect(text).toMatch(/Basics of Aviation/i);
    expect(text).toMatch(/Private Pilot License/i);
    expect(text).toMatch(/\bPPL\b/);
    expect(QA_ITEMS.filter((item) => item.topic === "certificates").length).toBeGreaterThanOrEqual(
      2,
    );
    expect(text).toMatch(/certificate/i);
  });

  it("renders Q&A as cards instead of an accordion", () => {
    const page = readFileSync(path.join(process.cwd(), "app/(marketing)/qa/page.tsx"), "utf8");
    expect(page).toContain("QaCardGrid");
    expect(page).not.toContain("AtplCourseFaq");
    const grid = readFileSync(
      path.join(process.cwd(), "features/marketing/components/qa-card-grid.tsx"),
      "utf8",
    );
    expect(grid).toContain("atpl-qa-card");
    expect(grid).not.toContain("Accordion");
  });
});
