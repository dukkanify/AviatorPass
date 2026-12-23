"use client";

import * as React from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { csrfHeaders } from "@/lib/security/browser-csrf";
import { todayInZone } from "@/lib/datetime/zoned";
import { formatMinor } from "@/lib/money";
import { useAuth } from "@/providers/auth-provider";
import { InAppZoomRoom } from "@/features/zoom/components/in-app-zoom-room";
import { MockExamWrittenView } from "@/features/mock-exams/components/mock-exam-written-view";
import {
  browserTimeZone,
  formatDateTimeInViewer,
  formatSlotInViewer,
  resolveViewerTimeZone,
  workingHoursLocalSummary,
} from "@/features/mock-exams/lib/local-hours";
import type {
  MockExamSessionWithNames,
  MockExamSlot,
  MockExamType,
  MockExamWorkingHours,
} from "@/types/mock-exams";

type Catalog = {
  settings: {
    enabled: boolean;
    currency: string;
    timezone: string;
    pricingMode: string;
    workingHours: MockExamWorkingHours[];
  };
  examTypes: MockExamType[];
  examiners: Array<{ id: string; name: string; email: string }>;
};

async function apiGet<T>(query: string): Promise<T> {
  const res = await fetch(`/api/mock-exams${query}`, { cache: "no-store" });
  const json = (await res.json()) as { success: boolean; data: T; error: string | null };
  if (!res.ok || !json.success) throw new Error(json.error ?? "Request failed");
  return json.data;
}

async function apiPost(body: Record<string, unknown>) {
  const res = await fetch("/api/mock-exams", {
    method: "POST",
    headers: { "content-type": "application/json", ...csrfHeaders() },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { success: boolean; data: unknown; error: string | null };
  if (!res.ok || !json.success) throw new Error(json.error ?? "Request failed");
  return json.data;
}

function readQueryParam(name: string) {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(name) ?? "";
}

export function MockExamBookingView() {
  const { user } = useAuth();
  const [catalog, setCatalog] = React.useState<Catalog | null>(null);
  const [sessions, setSessions] = React.useState<MockExamSessionWithNames[]>([]);
  const [examTypeId, setExamTypeId] = React.useState("");
  const [examinerId, setExaminerId] = React.useState("");
  const academyTz = catalog?.settings.timezone ?? "Asia/Kuwait";
  const [date, setDate] = React.useState(
    () => readQueryParam("date") || todayInZone("Asia/Kuwait"),
  );
  const [slots, setSlots] = React.useState<MockExamSlot[]>([]);
  const [selectedStart, setSelectedStart] = React.useState(() => readQueryParam("startsAt"));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [studentName, setStudentName] = React.useState("");
  const [tab, setTab] = React.useState<"written" | "live">("written");

  const viewerTz = React.useMemo(
    () =>
      resolveViewerTimeZone({
        countryCode: user?.countryCode,
        profileTimeZone: user?.timezone,
        browserTimeZone: browserTimeZone(),
        academyTimeZone: academyTz,
      }),
    [user?.countryCode, user?.timezone, academyTz],
  );

  const hoursSummary = React.useMemo(() => {
    if (!catalog?.settings.workingHours?.length) return null;
    return workingHoursLocalSummary(catalog.settings.workingHours, academyTz, viewerTz);
  }, [catalog, academyTz, viewerTz]);

  const load = React.useCallback(async () => {
    const [c, s, me] = await Promise.all([
      apiGet<Catalog>("?view=catalog"),
      apiGet<MockExamSessionWithNames[]>("?view=sessions"),
      fetch("/api/auth/me").then((r) => r.json()) as Promise<{
        data?: { user?: { firstName?: string; lastName?: string; fullName?: string } };
      }>,
    ]);
    setCatalog(c);
    setSessions(s);
    const elp = c.examTypes.find((t) => t.code === "ELP-MOCK") ?? c.examTypes[0];
    if (elp) setExamTypeId(elp.id);
    if (c.examiners[0]) setExaminerId(c.examiners[0].id);
    setStudentName(me.data?.user?.fullName || me.data?.user?.firstName || "Student");
  }, []);

  React.useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  React.useEffect(() => {
    if (!examTypeId || !examinerId || !date) return;
    const q = new URLSearchParams({
      view: "slots",
      date,
      examinerId,
      examTypeId,
    });
    void apiGet<MockExamSlot[]>(`?${q}`)
      .then((rows) => {
        setSlots(rows.filter((s) => s.available));
      })
      .catch((err: Error) => setError(err.message));
  }, [examTypeId, examinerId, date]);

  async function reserveThenPay() {
    if (!selectedStart) {
      toast.error("Select a time slot");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const reserved = (await apiPost({
        action: "book",
        examinerId,
        examTypeId,
        startsAt: selectedStart,
        selectedExtraFeeIds: [],
        markPaid: false,
      })) as MockExamSessionWithNames;
      const paid = (await apiPost({
        action: "confirm_payment",
        sessionId: reserved.id,
      })) as MockExamSessionWithNames;
      toast.success("Booking confirmed. Zoom room and emails sent");
      setSelectedStart("");
      await load();
      void paid;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBusy(false);
    }
  }

  const selectedSlot = slots.find((s) => s.startsAt === selectedStart);
  const exam = catalog?.examTypes.find((t) => t.id === examTypeId);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Mock exams"
        description="Sit a timed written paper with saved attempts, or book a live examiner session."
        breadcrumbs={[{ label: "Student" }, { label: "Mock exams" }]}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          variant={tab === "written" ? "default" : "outline"}
          onClick={() => setTab("written")}
        >
          Written paper
        </Button>
        <Button variant={tab === "live" ? "default" : "outline"} onClick={() => setTab("live")}>
          Live examiner
        </Button>
      </div>

      {tab === "written" ? <MockExamWrittenView /> : null}

      {tab === "live" && error ? <p className="text-sm text-destructive">{error}</p> : null}
      {tab === "live" && !catalog ? (
        <p className="text-sm text-muted-foreground">Loading catalog…</p>
      ) : tab === "live" && catalog && !catalog.settings.enabled ? (
        <p className="text-sm text-muted-foreground">Mock exam booking is currently disabled.</p>
      ) : tab === "live" && catalog ? (
        <section className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {hoursSummary ? (
              hoursSummary.sameZone ? (
                <>
                  Working hours ({hoursSummary.viewerLabel}): Monday–Friday {hoursSummary.weekday} ·
                  Saturday–Sunday {hoursSummary.weekend}. Slots outside these hours are hidden.
                </>
              ) : (
                <>
                  Your local time ({hoursSummary.viewerLabel}): Monday–Friday {hoursSummary.weekday}{" "}
                  · Saturday–Sunday {hoursSummary.weekend}. Academy hours (
                  {hoursSummary.academyLabel}): Mon–Fri {hoursSummary.academyWeekday} · Sat–Sun{" "}
                  {hoursSummary.academyWeekend}. Dates use the academy calendar.
                </>
              )
            ) : (
              <>
                Working hours shown in your local timezone. Slots outside working hours are hidden.
              </>
            )}
          </p>
          <div className="space-y-1.5 max-w-xs">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Available slots ({hoursSummary?.viewerLabel ?? "local"} time)</Label>
            {slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open slots for this day.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <Button
                    key={s.startsAt}
                    size="sm"
                    variant={selectedStart === s.startsAt ? "default" : "outline"}
                    data-testid="elp-slot"
                    onClick={() => setSelectedStart(s.startsAt)}
                  >
                    {formatSlotInViewer(s.startsAt, viewerTz)}
                    {s.quote ? ` · ${formatMinor(s.quote.total, s.quote.currency)}` : ""}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {selectedSlot?.quote ? (
            <div className="space-y-1 rounded-xl border border-border p-4 text-sm">
              <p className="font-medium">Review before payment</p>
              <p>Name: {studentName}</p>
              <p>Service: {exam?.name ?? "ELP Mock Exam"}</p>
              <p>
                Date and time: {formatDateTimeInViewer(selectedSlot.startsAt, viewerTz)} (
                {hoursSummary?.viewerLabel ?? "local"})
              </p>
              <p>Base: {formatMinor(selectedSlot.quote.baseAmount, selectedSlot.quote.currency)}</p>
              {selectedSlot.quote.extraFees.map((f) => (
                <p key={f.code} className="text-muted-foreground">
                  + {f.label}: {formatMinor(f.amount, selectedSlot.quote!.currency)}
                </p>
              ))}
              <p className="font-medium">
                Total: {formatMinor(selectedSlot.quote.total, selectedSlot.quote.currency)}
              </p>
              <Button
                className="mt-3"
                data-testid="elp-confirm-pay"
                disabled={busy || !selectedStart}
                onClick={() => void reserveThenPay()}
              >
                {busy ? "Confirming…" : "Confirm and pay"}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "live" ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">My mock exams</h2>
          <ul className="space-y-3 text-sm">
            {sessions.length === 0 ? (
              <li className="text-muted-foreground">No mock exams booked yet.</li>
            ) : (
              sessions.map((s) => (
                <li key={s.id} className="border-b border-border/60 pb-3">
                  <p className="font-medium">
                    {s.examTypeName} · <Badge variant="secondary">{s.status}</Badge>
                  </p>
                  <p className="text-muted-foreground">
                    {formatDateTimeInViewer(s.startsAt, viewerTz)} · Examiner:{" "}
                    {s.examinerName ?? "-"} · {formatMinor(s.quote.total, s.currency)}
                  </p>
                  {s.zoom ? (
                    <div className="mt-3 space-y-3">
                      {s.zoom.topic ? (
                        <span className="block text-muted-foreground">{s.zoom.topic}</span>
                      ) : null}
                      <InAppZoomRoom
                        joinUrl={s.zoom.joinUrl}
                        startUrl={s.zoom.startUrl}
                        meetingNumber={s.zoom.meetingNumber}
                        password={s.zoom.password}
                        providerMode={s.zoom.providerMode}
                        title={s.examTypeName}
                        leaveHref="/student/mock-exams"
                      />
                    </div>
                  ) : null}
                  {s.documents?.length ? (
                    <ul className="mt-1 text-muted-foreground">
                      {s.documents.map((doc) => (
                        <li key={doc.id}>
                          <a
                            className="text-primary hover:underline"
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {doc.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {s.certificateId ? (
                    <p className="text-muted-foreground">
                      Aviator Pass certificate available · score {s.scorePercent ?? "-"}% ·{" "}
                      <a
                        className="text-primary hover:underline"
                        href={`/api/mock-exams/certificate/${s.certificateId}`}
                      >
                        View certificate
                      </a>
                    </p>
                  ) : null}
                  {s.status === "pending_payment" ? (
                    <Button
                      size="sm"
                      className="mt-2"
                      onClick={() =>
                        void apiPost({ action: "confirm_payment", sessionId: s.id }).then(() =>
                          load(),
                        )
                      }
                    >
                      Pay now
                    </Button>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
