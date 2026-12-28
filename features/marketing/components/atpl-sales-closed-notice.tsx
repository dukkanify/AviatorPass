import {
  ATPL_SALES_CLOSED_BODY,
  ATPL_SALES_CLOSED_SOON,
  ATPL_SALES_CLOSED_TITLE,
} from "@/lib/marketing/atpl-sales-closed-copy";
import { cn } from "@/lib/utils";

type AtplSalesClosedNoticeProps = {
  tone?: "dark" | "light";
  className?: string;
};

function AtplSalesClosedNotice({ tone = "dark", className }: AtplSalesClosedNoticeProps) {
  const dark = tone === "dark";

  return (
    <div
      role="status"
      className={cn(
        "w-full max-w-xl rounded-2xl border px-4 py-4 sm:px-5",
        dark
          ? "border-accent/50 bg-accent/15 text-white"
          : "border-accent/40 bg-accent/10 text-[var(--landing-ink-soft)]",
        className,
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
        {ATPL_SALES_CLOSED_SOON}
      </p>
      <p className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl">
        {ATPL_SALES_CLOSED_TITLE}
      </p>
      <p
        className={cn(
          "mt-2 text-sm leading-relaxed",
          dark ? "text-white/80" : "text-muted-foreground",
        )}
      >
        {ATPL_SALES_CLOSED_BODY}
      </p>
    </div>
  );
}

function AtplSalesClosedBanner() {
  return (
    <div
      role="status"
      className="border-b border-accent/40 bg-[#143048] px-4 py-3 text-center text-white"
    >
      <p className="text-sm font-semibold tracking-tight sm:text-base">
        <span className="text-accent">{ATPL_SALES_CLOSED_TITLE}</span>
        <span className="mx-2 text-white/40" aria-hidden>
          ·
        </span>
        <span>{ATPL_SALES_CLOSED_SOON}</span>
      </p>
      <p className="mt-1 text-xs text-white/75 sm:text-sm">{ATPL_SALES_CLOSED_BODY}</p>
    </div>
  );
}

export { AtplSalesClosedBanner, AtplSalesClosedNotice };
