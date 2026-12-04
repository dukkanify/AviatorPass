"use client";

import { List, Plus, Type, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseCopyBlocks, serializeCopyBlocks } from "@/lib/marketing/copy-blocks";

function SiteCopyBulletEditor({
  id,
  value,
  onChange,
  listMode,
  onListModeChange,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  listMode: boolean;
  onListModeChange: (next: boolean) => void;
}) {
  const parsed = parseCopyBlocks(value);
  const items = parsed.items.length > 0 ? parsed.items : [""];

  function write(intro: string, nextItems: string[]) {
    onChange(serializeCopyBlocks(intro, nextItems));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 rounded-lg border border-border p-1 w-fit">
        <Button
          type="button"
          size="sm"
          variant={listMode ? "ghost" : "secondary"}
          className="h-8 gap-1.5 px-3 text-xs"
          onClick={() => onListModeChange(false)}
        >
          <Type className="size-3.5" />
          Paragraph
        </Button>
        <Button
          type="button"
          size="sm"
          variant={listMode ? "secondary" : "ghost"}
          className="h-8 gap-1.5 px-3 text-xs"
          onClick={() => {
            if (parsed.items.length === 0) {
              write(parsed.intro, [""]);
            }
            onListModeChange(true);
          }}
        >
          <List className="size-3.5" />
          Bullet list
        </Button>
      </div>

      {listMode ? (
        <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
          <Input
            id={id}
            placeholder="Optional intro, e.g. This course is designed for:"
            value={parsed.intro}
            onChange={(e) => write(e.target.value, items)}
          />
          <ul className="space-y-2">
            {items.map((item, index) => (
              <li key={`${id}-item-${index}`} className="flex items-start gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/50" aria-hidden />
                <Input
                  aria-label={`Bullet ${index + 1}`}
                  value={item}
                  placeholder={`Point ${index + 1}`}
                  onChange={(e) => {
                    const next = [...items];
                    next[index] = e.target.value;
                    write(parsed.intro, next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 shrink-0 px-0"
                  aria-label={`Remove point ${index + 1}`}
                  disabled={items.length === 1 && !item}
                  onClick={() => {
                    const next = items.filter((_, i) => i !== index);
                    write(parsed.intro, next.length ? next : [""]);
                  }}
                >
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => write(parsed.intro, [...items, ""])}
          >
            <Plus className="me-1.5 size-3.5" />
            Add point
          </Button>
        </div>
      ) : (
        <Textarea
          id={id}
          rows={5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

export { SiteCopyBulletEditor };
