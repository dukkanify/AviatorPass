"use client";

import * as React from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/dashboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatZonedDateTime } from "@/lib/datetime/zoned";
import { csrfHeaders } from "@/lib/security/browser-csrf";
import { formatMinor, majorToMinor, minorToMajor } from "@/services/payments/money";
import type {
  MockExamExtraFee,
  MockExamSessionWithNames,
  MockExamSettings,
  MockExamType,
} from "@/types/mock-exams";
import { Award, CalendarCheck2, Clock3, FileBadge2, Save } from "lucide-react";

type Overview = {
  settings: MockExamSettings;
  examTypes: MockExamType[];
  extraFees: MockExamExtraFee[];
  counts: {
    total: number;
    pendingPayment: number;
    confirmed: number;
    completed: number;
    certificates: number;
  };
  recent: MockExamSessionWithNames[];
};

type PriceDraft = {
  amount: string;
  active: boolean;
};

async function apiGet<T>(query: string): Promise<T> {
  const res = await fetch(`/api/mock-exams${query}`, { cache: "no-store" });
  const json = (await res.json()) as { success: boolean; data: T; error: string | null };
  if (!res.ok || !json.success) throw new Error(json.error ?? "Failed");
  return json.data;
}

async function apiPost(body: Record<string, unknown>) {
  const res = await fetch("/api/mock-exams", {
    method: "POST",
    headers: { "content-type": "application/json", ...csrfHeaders() },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { success: boolean; data: unknown; error: string | null };
  if (!res.ok || !json.success) throw new Error(json.error ?? "Failed");
  return json.data;
}

function parseMajorAmount(raw: string, label: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a number that is 0 or greater`);
  }
  return value;
}

export function MockExamAdminView({ roleLabel = "Super Admin" }: { roleLabel?: string }) {
  const [data, setData] = React.useState<Overview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [pricingMode, setPricingMode] = React.useState<"fixed" | "dynamic">("dynamic");
  const [weekdayStart, setWeekdayStart] = React.useState("17");
  const [weekdayEnd, setWeekdayEnd] = React.useState("20");
  const [weekendStart, setWeekendStart] = React.useState("9");
  const [weekendEnd, setWeekendEnd] = React.useState("18");
  const [examDrafts, setExamDrafts] = React.useState<Record<string, PriceDraft>>({});
  const [feeDrafts, setFeeDrafts] = React.useState<Record<string, PriceDraft>>({});
  const [completeId, setCompleteId] = React.useState("");
  const [score, setScore] = React.useState("75");

  const currency = data?.settings.currency ?? "KWD";

  const refresh = React.useCallback(async () => {
    const overview = await apiGet<Overview>("?view=admin");
    setData(overview);
    setPricingMode(overview.settings.pricingMode);
    const mon = overview.settings.workingHours.find((w) => w.weekday === 1);
    const sat = overview.settings.workingHours.find((w) => w.weekday === 6);
    if (mon) {
      setWeekdayStart(String(mon.startHour));
      setWeekdayEnd(String(mon.endHour));
    }
    if (sat) {
      setWeekendStart(String(sat.startHour));
      setWeekendEnd(String(sat.endHour));
    }
    const nextExams: Record<string, PriceDraft> = {};
    for (const exam of overview.examTypes) {
      nextExams[exam.id] = {
        amount: String(minorToMajor(exam.basePrice, overview.settings.currency)),
        active: exam.active,
      };
    }
    setExamDrafts(nextExams);
    const nextFees: Record<string, PriceDraft> = {};
    for (const fee of overview.extraFees) {
      nextFees[fee.id] = {
        amount: String(minorToMajor(fee.amount, overview.settings.currency)),
        active: fee.active,
      };
    }
    setFeeDrafts(nextFees);
  }, []);

  React.useEffect(() => {
    void refresh().catch((err: Error) => setError(err.message));
  }, [refresh]);

  async function saveConfig() {
    if (!data) return;
    setSaving(true);
    try {
      const wdStart = Number(weekdayStart);
      const wdEnd = Number(weekdayEnd);
      const weStart = Number(weekendStart);
      const weEnd = Number(weekendEnd);
      if (![wdStart, wdEnd, weStart, weEnd].every((n) => Number.isFinite(n))) {
        throw new Error("Working hours must be numbers");
      }

      const workingHours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
        const weekend = weekday === 0 || weekday === 6;
        return {
          weekday,
          startHour: weekend ? weStart : wdStart,
          endHour: weekend ? weEnd : wdEnd,
          active: true,
        };
      });

      const examTypes = data.examTypes.map((exam) => {
        const draft = examDrafts[exam.id];
        const major = parseMajorAmount(draft?.amount ?? "0", exam.name);
        return {
          ...exam,
          active: draft?.active ?? exam.active,
          basePrice: majorToMinor(major, currency),
        };
      });

      const extraFees = data.extraFees.map((fee) => {
        const draft = feeDrafts[fee.id];
        const major = parseMajorAmount(draft?.amount ?? "0", fee.label);
        return {
          ...fee,
          active: draft?.active ?? fee.active,
          amount: majorToMinor(major, currency),
        };
      });

      await apiPost({
        action: "update_settings",
        settings: {
          pricingMode,
          workingHours,
          examTypes,
          extraFees,
          enabled: true,
        },
      });
      toast.success("Mock exam pricing saved");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function completeSession() {
    if (!completeId) return;
    try {
      await apiPost({
        action: "complete",
        sessionId: completeId,
        scorePercent: Number(score),
        passed: Number(score) >= 75,
        notes: "Session completed by admin",
      });
      toast.success("Session approved. Aviator Pass certificate issued");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Complete failed");
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Mock exam configuration"
        description="Set exam prices, rush fees, working hours, Zoom meetings, and certificates."
        breadcrumbs={[{ label: roleLabel }, { label: "Mock exams" }]}
        actions={
          data ? (
            <Button onClick={() => void saveConfig()} disabled={saving}>
              <Save className="me-2 size-4" />
              {saving ? "Saving…" : "Save pricing"}
            </Button>
          ) : null
        }
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Sessions" value={data.counts.total} icon={CalendarCheck2} />
            <StatCard label="Confirmed" value={data.counts.confirmed} icon={Clock3} />
            <StatCard label="Completed" value={data.counts.completed} icon={Award} />
            <StatCard label="Certificates" value={data.counts.certificates} icon={FileBadge2} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Exam prices</CardTitle>
              <CardDescription>
                Base price for each mock exam in {currency}. Students see this amount before rush
                fees. ELP Mock is the live English exam on the public booking page.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-border/70">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Exam</th>
                      <th className="px-4 py-3 font-medium">Code</th>
                      <th className="px-4 py-3 font-medium">Base price ({currency})</th>
                      <th className="px-4 py-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.examTypes.map((exam) => {
                      const draft = examDrafts[exam.id] ?? {
                        amount: String(minorToMajor(exam.basePrice, currency)),
                        active: exam.active,
                      };
                      return (
                        <tr key={exam.id} className="border-t border-border/60">
                          <td className="px-4 py-3">
                            <div className="font-medium text-foreground">{exam.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {exam.durationMinutes} min · now{" "}
                              {formatMinor(exam.basePrice, currency)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="secondary">{exam.code}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min={0}
                              step={currency === "KWD" ? "0.001" : "0.01"}
                              inputMode="decimal"
                              className="max-w-[10rem]"
                              value={draft.amount}
                              aria-label={`Base price for ${exam.name}`}
                              onChange={(e) =>
                                setExamDrafts((prev) => ({
                                  ...prev,
                                  [exam.id]: { ...draft, amount: e.target.value },
                                }))
                              }
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Switch
                              checked={draft.active}
                              onCheckedChange={(checked) =>
                                setExamDrafts((prev) => ({
                                  ...prev,
                                  [exam.id]: { ...draft, active: checked },
                                }))
                              }
                              aria-label={`Active ${exam.name}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Extra fees</CardTitle>
              <CardDescription>
                Rush fees apply automatically when the booking is close. Amounts are in {currency}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-border/70">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Fee</th>
                      <th className="px-4 py-3 font-medium">Code</th>
                      <th className="px-4 py-3 font-medium">Amount ({currency})</th>
                      <th className="px-4 py-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.extraFees.map((fee) => {
                      const draft = feeDrafts[fee.id] ?? {
                        amount: String(minorToMajor(fee.amount, currency)),
                        active: fee.active,
                      };
                      return (
                        <tr key={fee.id} className="border-t border-border/60">
                          <td className="px-4 py-3">
                            <div className="font-medium text-foreground">{fee.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {fee.autoApply ? "Auto-applied when rules match" : "Optional add-on"}{" "}
                              · now {formatMinor(fee.amount, currency)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{fee.code}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              min={0}
                              step={currency === "KWD" ? "0.001" : "0.01"}
                              inputMode="decimal"
                              className="max-w-[10rem]"
                              value={draft.amount}
                              aria-label={`Amount for ${fee.label}`}
                              onChange={(e) =>
                                setFeeDrafts((prev) => ({
                                  ...prev,
                                  [fee.id]: { ...draft, amount: e.target.value },
                                }))
                              }
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Switch
                              checked={draft.active}
                              onCheckedChange={(checked) =>
                                setFeeDrafts((prev) => ({
                                  ...prev,
                                  [fee.id]: { ...draft, active: checked },
                                }))
                              }
                              aria-label={`Active ${fee.label}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Schedule & pricing mode</CardTitle>
              <CardDescription>
                Kuwait wall-clock hours for booking slots. Dynamic mode can raise peak-hour prices
                for non-ELP exams.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="form-row-responsive">
                <div className="min-w-0 w-full space-y-1.5 sm:w-auto sm:min-w-[180px]">
                  <Label>Pricing mode</Label>
                  <Select
                    value={pricingMode}
                    onValueChange={(v) => setPricingMode(v as "fixed" | "dynamic")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dynamic">Dynamic</SelectItem>
                      <SelectItem value="fixed">Fixed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Mon–Fri start</Label>
                  <Input value={weekdayStart} onChange={(e) => setWeekdayStart(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Mon–Fri end</Label>
                  <Input value={weekdayEnd} onChange={(e) => setWeekdayEnd(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Sat–Sun start</Label>
                  <Input value={weekendStart} onChange={(e) => setWeekendStart(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Sat–Sun end</Label>
                  <Input value={weekendEnd} onChange={(e) => setWeekendEnd(e.target.value)} />
                </div>
                <Button onClick={() => void saveConfig()} disabled={saving}>
                  <Save className="me-2 size-4" />
                  {saving ? "Saving…" : "Save pricing"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Complete session</h2>
            <div className="form-row-responsive">
              <div className="min-w-0 w-full space-y-1.5 sm:w-auto sm:min-w-[180px]">
                <Label>Session</Label>
                <Select value={completeId} onValueChange={setCompleteId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select confirmed session" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.recent
                      .filter((s) => s.status === "confirmed" || s.status === "in_progress")
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.examTypeName} · {s.studentName ?? s.studentId.slice(0, 6)} ·{" "}
                          {formatZonedDateTime(new Date(s.startsAt), s.timezone)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Score %</Label>
                <Input value={score} onChange={(e) => setScore(e.target.value)} />
              </div>
              <Button onClick={() => void completeSession()}>Complete + certificate</Button>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Recent sessions</h2>
            <ul className="space-y-2 text-sm">
              {data.recent.map((s) => (
                <li key={s.id} className="border-b border-border/60 pb-2">
                  <span className="font-medium">{s.examTypeName}</span> · {s.studentName} ·{" "}
                  <Badge variant="secondary">{s.status}</Badge>
                  <div className="text-muted-foreground">
                    {formatZonedDateTime(new Date(s.startsAt), s.timezone)} ·{" "}
                    {formatMinor(s.quote.total, s.currency)}
                    {s.zoom ? ` · ${s.zoom.topic || "Zoom ready"}` : ""}
                    {s.certificateId ? ` · Cert ${s.scorePercent}%` : ""}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
