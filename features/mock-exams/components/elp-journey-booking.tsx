"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayInZone } from "@/lib/datetime/zoned";
import { formatMinor } from "@/lib/money";
import { routes } from "@/constants/routes";
import {
  browserTimeZone,
  formatDateTimeInViewer,
  formatSlotInViewer,
  resolveViewerTimeZone,
  workingHoursLocalSummary,
} from "@/features/mock-exams/lib/local-hours";
import type { MockExamSlot, MockExamType, MockExamWorkingHours } from "@/types/mock-exams";

type Catalog = {
  settings: {
    enabled: boolean;
    currency: string;
    timezone: string;
    workingHours: MockExamWorkingHours[];
  };
  examTypes: MockExamType[];
  examiners: Array<{ id: string; name: string }>;
};

export function ElpJourneyBooking() {
  const [catalog, setCatalog] = React.useState<Catalog | null>(null);
  const academyTz = catalog?.settings.timezone ?? "Asia/Kuwait";
  const [date, setDate] = React.useState(() => todayInZone("Asia/Kuwait"));
  const [slots, setSlots] = React.useState<MockExamSlot[]>([]);
  const [selected, setSelected] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);

  const viewerTz = React.useMemo(
    () =>
      resolveViewerTimeZone({
        browserTimeZone: browserTimeZone(),
        academyTimeZone: academyTz,
      }),
    [academyTz],
  );

  const hours = React.useMemo(() => {
    if (!catalog?.settings.workingHours?.length) return null;
    return workingHoursLocalSummary(catalog.settings.workingHours, academyTz, viewerTz);
  }, [catalog, academyTz, viewerTz]);

  React.useEffect(() => {
    void fetch("/api/public/mock-exams?view=catalog")
      .then((r) => r.json())
      .then((json: { success: boolean; data: Catalog; error: string | null }) => {
        if (!json.success) throw new Error(json.error ?? "Could not load ELP catalog");
        setCatalog(json.data);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  React.useEffect(() => {
    if (!catalog?.examiners[0] || !catalog.examTypes[0] || !date) return;
    const q = new URLSearchParams({
      view: "slots",
      date,
      examinerId: catalog.examiners[0].id,
      examTypeId: catalog.examTypes[0].id,
    });
    void fetch(`/api/public/mock-exams?${q}`)
      .then((r) => r.json())
      .then((json: { success: boolean; data: { slots: MockExamSlot[] }; error: string | null }) => {
        if (!json.success) throw new Error(json.error ?? "Could not load slots");
        setSlots((json.data.slots ?? []).filter((s) => s.available));
        setSelected("");
      })
      .catch((err: Error) => setError(err.message));
  }, [catalog, date]);

  const chosen = slots.find((s) => s.startsAt === selected);
  const loginHref = `${routes.login}?next=${encodeURIComponent(`/student/mock-exams?date=${date}&startsAt=${encodeURIComponent(selected)}`)}`;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 text-white sm:p-6">
      <h2 className="font-heading text-xl">Choose your mock exam slot</h2>
      <p className="mt-2 text-sm text-white/70">
        {hours ? (
          hours.sameZone ? (
            <>
              Only working hours appear. Monday–Friday {hours.weekday} · Saturday–Sunday{" "}
              {hours.weekend} ({hours.viewerLabel}).
            </>
          ) : (
            <>
              Your local time ({hours.viewerLabel}): Monday–Friday {hours.weekday} · Saturday–Sunday{" "}
              {hours.weekend}. Academy ({hours.academyLabel}): Mon–Fri {hours.academyWeekday} ·
              Sat–Sun {hours.academyWeekend}.
            </>
          )
        ) : (
          <>Only working hours appear. Times follow your local timezone.</>
        )}
      </p>
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      <div className="mt-4 space-y-3">
        <div className="space-y-1.5">
          <Label className="text-white/80">Date</Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="max-w-xs bg-white/10 text-white"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {slots.length === 0 ? (
            <p className="text-sm text-white/60">No open slots on this day.</p>
          ) : (
            slots.map((s) => (
              <Button
                key={s.startsAt}
                size="sm"
                variant={selected === s.startsAt ? "accent" : "outline"}
                className={
                  selected === s.startsAt
                    ? ""
                    : "border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                }
                data-testid="elp-slot"
                onClick={() => setSelected(s.startsAt)}
              >
                {formatSlotInViewer(s.startsAt, viewerTz)}
                {s.quote ? ` · ${formatMinor(s.quote.total, s.quote.currency)}` : ""}
              </Button>
            ))
          )}
        </div>
        {chosen?.quote ? (
          <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
            <p className="font-medium">Review before payment</p>
            <p className="mt-1 text-white/70">Name: shown after you sign in</p>
            <p className="text-white/70">Service: English Language Proficiency, Mock Exam</p>
            <p className="text-white/70">
              Date and time: {formatDateTimeInViewer(chosen.startsAt, viewerTz)} (
              {hours?.viewerLabel ?? "local"})
            </p>
            <p className="text-white/70">
              Base: {formatMinor(chosen.quote.baseAmount, chosen.quote.currency)}
            </p>
            {chosen.quote.extraFees.map((f) => (
              <p key={f.code} className="text-white/70">
                + {f.label}: {formatMinor(f.amount, chosen.quote!.currency)}
              </p>
            ))}
            <p className="mt-2 font-semibold">
              Total: {formatMinor(chosen.quote.total, chosen.quote.currency)}
            </p>
            <Button variant="accent" className="mt-4" asChild>
              <a href={loginHref}>Sign in to confirm and pay</a>
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
