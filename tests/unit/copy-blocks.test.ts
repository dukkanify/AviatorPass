import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  addCopyBlockPoint,
  commitCopyBlockDraft,
  copyBlocksHaveList,
  parseCopyBlocks,
  removeCopyBlockPoint,
  serializeCopyBlocks,
  setCopyBlockPoint,
  siteCopyFieldAllowsBullets,
  toCopyBlockDraft,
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

  it("keeps a blank point after Add even though save omits empty lines", () => {
    let draft = toCopyBlockDraft(
      "This course is designed for:\n- Students currently enrolled.\n- ATPL students seeking support.",
    );
    expect(draft.items).toHaveLength(2);

    draft = addCopyBlockPoint(draft);
    expect(draft.items).toEqual([
      "Students currently enrolled.",
      "ATPL students seeking support.",
      "",
    ]);
    expect(commitCopyBlockDraft(draft)).toBe(
      "This course is designed for:\n- Students currently enrolled.\n- ATPL students seeking support.",
    );

    draft = setCopyBlockPoint(draft, 2, "People exploring a first aviation course.");
    expect(parseCopyBlocks(commitCopyBlockDraft(draft)).items).toEqual([
      "Students currently enrolled.",
      "ATPL students seeking support.",
      "People exploring a first aviation course.",
    ]);
  });

  it("starts Bullet list on a paragraph with one empty point", () => {
    const draft = toCopyBlockDraft("A live English Language Proficiency mock exam.");
    expect(draft.intro).toBe("A live English Language Proficiency mock exam.");
    expect(draft.items).toEqual([""]);
    expect(commitCopyBlockDraft(draft)).toBe("A live English Language Proficiency mock exam.");
  });

  it("removes a point and keeps at least one empty row", () => {
    let draft = toCopyBlockDraft("- Only point");
    draft = removeCopyBlockPoint(draft, 0);
    expect(draft.items).toEqual([""]);
    expect(commitCopyBlockDraft(draft)).toBe("");
  });

  it("keeps empty Add-point rows in the Site Copy editor draft, not the saved string", () => {
    const source = readFileSync(
      path.join(process.cwd(), "features/marketing/components/site-copy-bullet-editor.tsx"),
      "utf8",
    );
    expect(source).toContain("addCopyBlockPoint");
    expect(source).toContain("lastEmitted");
    expect(source).toContain("commitCopyBlockDraft");
  });
});
