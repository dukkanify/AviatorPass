/**
 * Split Super Admin site-copy into an optional intro plus bullet points.
 * Clients often paste "- item" lines (or a single line of " - " separators).
 */

const LINE_BULLET = /^\s*(?:[-•*–—]|\d+[.)])\s+/;
const INLINE_BULLET = /\s+[-•–—]\s+/;

export type CopyBlocks = {
  intro: string;
  items: string[];
};

export function parseCopyBlocks(raw: string | undefined): CopyBlocks {
  const text = (raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!text) return { intro: "", items: [] };

  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const items: string[] = [];
  const introParts: string[] = [];
  let seenBullet = false;

  for (const line of lines) {
    if (LINE_BULLET.test(line)) {
      seenBullet = true;
      items.push(line.replace(LINE_BULLET, "").trim());
      continue;
    }
    if (seenBullet && items.length > 0) {
      items[items.length - 1] = `${items[items.length - 1]} ${line}`.trim();
      continue;
    }
    introParts.push(line);
  }

  if (items.length > 0) {
    return { intro: introParts.join(" ").trim(), items: items.filter(Boolean) };
  }

  const inline = text.split(INLINE_BULLET).map((part) => part.trim()).filter(Boolean);
  if (inline.length >= 2 && INLINE_BULLET.test(text)) {
    const first = inline[0]!.trim();
    const rest = inline.slice(1);
    if (rest.length >= 1) {
      return { intro: first, items: rest };
    }
  }

  return { intro: text, items: [] };
}

export function serializeCopyBlocks(intro: string, items: readonly string[]): string {
  const cleanItems = items.map((item) => item.trim()).filter(Boolean);
  const lead = intro.trim();
  if (cleanItems.length === 0) return lead;
  const bullets = cleanItems.map((item) => `- ${item}`).join("\n");
  return lead ? `${lead}\n${bullets}` : bullets;
}

export function copyBlocksHaveList(raw: string | undefined): boolean {
  return parseCopyBlocks(raw).items.length > 0;
}

export function siteCopyFieldAllowsBullets(key: string): boolean {
  return /^(whatIs|whoFor|includes|benefits)$/.test(key);
}
