import { describe, expect, it } from "vitest";

import {
  copyBlocksHaveList,
  parseCopyBlocks,
  serializeCopyBlocks,
  siteCopyFieldAllowsBullets,
} from "@/lib/marketing/copy-blocks";

describe("copy blocks", () => {
  it("keeps a plain paragraph as intro", () => {
    expect(parseCopyBlocks("A live English Language Proficiency mock exam.")).toEqual({
      intro: "A live English Language Proficiency mock exam.",
      items: [],
    });
  });

  it("splits newline dash lists and an intro line", () => {
    const parsed = parseCopyBlocks(
      "This course is designed for:\n- Students currently enrolled in EASA ATPL theoretical knowledge training.\n- ATPL students seeking additional academic support and instructor guidance.",
    );
    expect(parsed.intro).toBe("This course is designed for:");
    expect(parsed.items).toEqual([
      "Students currently enrolled in EASA ATPL theoretical knowledge training.",
      "ATPL students seeking additional academic support and instructor guidance.",
    ]);
  });

  it("splits a collapsed single line of dash points", () => {
    const parsed = parseCopyBlocks(
      "This course is designed for: - Students currently enrolled. - ATPL students seeking support. - Individuals looking for flexible learning.",
    );
    expect(parsed.intro).toBe("This course is designed for:");
    expect(parsed.items).toHaveLength(3);
    expect(parsed.items[0]).toMatch(/Students currently enrolled/);
  });

  it("round-trips through serializeCopyBlocks", () => {
    const next = serializeCopyBlocks("This course is designed for:", [
      "Students currently enrolled.",
      "ATPL students seeking support.",
    ]);
    expect(next).toContain("\n- Students currently enrolled.");
    expect(parseCopyBlocks(next).items).toHaveLength(2);
    expect(copyBlocksHaveList(next)).toBe(true);
  });

  it("enables the Site Copy bullet control on course-detail fields", () => {
    expect(siteCopyFieldAllowsBullets("whoFor")).toBe(true);
    expect(siteCopyFieldAllowsBullets("includes")).toBe(true);
    expect(siteCopyFieldAllowsBullets("intro")).toBe(false);
  });
});
