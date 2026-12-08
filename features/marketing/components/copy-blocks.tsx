import { parseCopyBlocks } from "@/lib/marketing/copy-blocks";

function CopyBlocks({ text, className }: { text: string; className?: string }) {
  const parsed = parseCopyBlocks(text);
  const items = parsed.items.filter(Boolean);
  const intro = parsed.intro;

  if (items.length === 0) {
    return intro ? <p className={className}>{intro}</p> : null;
  }

  return (
    <div className={className}>
      {intro ? <p className="atpl-copy-blocks-intro">{intro}</p> : null}
      <ul className="atpl-copy-blocks-list">
        {items.map((item, index) => (
          <li key={`${index}-${item.slice(0, 24)}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export { CopyBlocks };
