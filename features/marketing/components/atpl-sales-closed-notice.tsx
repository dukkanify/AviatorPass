import {
  ATPL_SALES_CLOSED_BODY,
  ATPL_SALES_CLOSED_SOON,
  ATPL_SALES_CLOSED_TITLE,
} from "@/lib/marketing/atpl-sales-closed-copy";
import { cn } from "@/lib/utils";

type AtplSalesClosedNoticeProps = {
  className?: string;
};

function AtplSalesClosedNotice({ className }: AtplSalesClosedNoticeProps) {
  return (
    <div
      role="status"
      className={cn(
        "w-full max-w-xl rounded-2xl border-2 border-red-300 bg-[#b91c1c] px-4 py-4 text-white shadow-[0_12px_32px_-16px_rgba(185,28,28,0.85)] sm:px-5",
        className,
      )}
    >
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-100">
        {ATPL_SALES_CLOSED_SOON}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {ATPL_SALES_CLOSED_TITLE}
      </p>
      <p className="mt-2 text-sm font-medium leading-relaxed text-white">
        {ATPL_SALES_CLOSED_BODY}
      </p>
    </div>
  );
}

function AtplSalesClosedBanner() {
  return (
    <div
      role="status"
      className="border-b-4 border-red-950 bg-[#b91c1c] px-4 py-4 text-center text-white"
    >
      <p className="text-base font-bold tracking-tight sm:text-lg">
        <span>{ATPL_SALES_CLOSED_TITLE}</span>
        <span className="mx-2 text-red-200" aria-hidden>
          ·
        </span>
        <span className="uppercase tracking-[0.12em]">{ATPL_SALES_CLOSED_SOON}</span>
      </p>
      <p className="mt-1 text-sm font-medium text-white">{ATPL_SALES_CLOSED_BODY}</p>
    </div>
  );
}

export { AtplSalesClosedBanner, AtplSalesClosedNotice };
