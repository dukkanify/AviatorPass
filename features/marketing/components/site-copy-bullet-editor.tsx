"use client";

import * as React from "react";
import { List, Plus, Type, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addCopyBlockPoint,
  commitCopyBlockDraft,
  parseCopyBlocks,
  removeCopyBlockPoint,
  setCopyBlockIntro,
  setCopyBlockPoint,
  toCopyBlockDraft,
  type CopyBlockDraft,
} from "@/lib/marketing/copy-blocks";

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
  const lastEmitted = React.useRef(value);
  const [draft, setDraft] = React.useState<CopyBlockDraft>(() => toCopyBlockDraft(value));
  const rowKeys = React.useRef<number[]>([]);
  const rowSeq = React.useRef(0);
  const newPointRef = React.useRef<HTMLInputElement | null>(null);
  const pendingFocus = React.useRef(false);

  function keysFor(length: number) {
    while (rowKeys.current.length < length) {
      rowKeys.current.push(rowSeq.current++);
    }
    if (rowKeys.current.length > length) {
      rowKeys.current.splice(length);
    }
    return rowKeys.current;
  }

  React.useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    rowKeys.current = [];
    setDraft(toCopyBlockDraft(value));
  }, [value]);

  function emit(next: CopyBlockDraft) {
    setDraft(next);
    const serialized = commitCopyBlockDraft(next);
    lastEmitted.current = serialized;
    onChange(serialized);
  }

  const items = draft.items.length > 0 ? draft.items : [""];
  keysFor(items.length);

  React.useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    newPointRef.current?.focus();
  }, [items.length]);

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
            if (parseCopyBlocks(value).items.length === 0) {
              emit(toCopyBlockDraft(value));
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
            value={draft.intro}
            onChange={(e) => emit(setCopyBlockIntro(draft, e.target.value))}
          />
          <ul className="space-y-2">
            {items.map((item, index) => (
              <li key={`${id}-item-${rowKeys.current[index] ?? index}`} className="flex items-start gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/50" aria-hidden />
                <Input
                  ref={index === items.length - 1 ? newPointRef : undefined}
                  aria-label={`Bullet ${index + 1}`}
                  value={item}
                  placeholder={`Point ${index + 1}`}
                  onChange={(e) => emit(setCopyBlockPoint(draft, index, e.target.value))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 shrink-0 px-0"
                  aria-label={`Remove point ${index + 1}`}
                  disabled={items.length === 1 && !item}
                  onClick={() => {
                    rowKeys.current.splice(index, 1);
                    emit(removeCopyBlockPoint(draft, index));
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
            onClick={() => {
              pendingFocus.current = true;
              emit(addCopyBlockPoint({ ...draft, items }));
            }}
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
          onChange={(e) => {
            lastEmitted.current = e.target.value;
            onChange(e.target.value);
            setDraft(toCopyBlockDraft(e.target.value));
          }}
        />
      )}
    </div>
  );
}

export { SiteCopyBulletEditor };
