"use client";

import * as React from "react";
import Link from "@/components/ui/app-link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authFetch } from "@/features/auth/services/auth-api";
import { COURSE_CURRENCIES } from "@/features/courses/lib/course-studio";

type ProgrammePackagePriceSku =
  | "BASICS-RECORDED"
  | "BASICS-LIVE"
  | "PPL-RECORDED"
  | "PPL-LIVE";

const PRICE_CODES = ["KWD", "AED", "SAR", "USD", "EUR"] as const;

type PackageRow = {
  sku: ProgrammePackagePriceSku;
  programme: string;
  packageName: string;
  productId: string | null;
  prices: Record<string, string>;
};

function EasyProgrammePrices() {
  const [rows, setRows] = React.useState<PackageRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    const result = await authFetch<{
      packages: Array<{
        sku: ProgrammePackagePriceSku;
        programme: string;
        packageName: string;
        productId: string | null;
        prices: Record<string, number>;
      }>;
    }>("/api/payments/catalog?view=programme_prices");
    setRows(
      (result.data?.packages ?? []).map((row) => {
        const prices: Record<string, string> = {};
        for (const code of PRICE_CODES) {
          prices[code] = row.prices?.[code] != null ? String(row.prices[code]) : "";
        }
        return {
          sku: row.sku,
          programme: row.programme,
          packageName: row.packageName,
          productId: row.productId,
          prices,
        };
      }),
    );
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function setPrice(sku: ProgrammePackagePriceSku, code: string, value: string) {
    setRows((current) =>
      current.map((row) =>
        row.sku === sku ? { ...row, prices: { ...row.prices, [code]: value } } : row,
      ),
    );
  }

  async function save() {
    setSaving(true);
    const payload: Partial<Record<ProgrammePackagePriceSku, Record<string, number>>> = {};
    for (const row of rows) {
      const majors: Record<string, number> = {};
      for (const code of PRICE_CODES) {
        majors[code] = Number(row.prices[code] || 0);
      }
      payload[row.sku] = majors;
    }
    const result = await authFetch("/api/payments/catalog", {
      method: "POST",
      body: JSON.stringify({ action: "programme_prices", packages: payload }),
    });
    setSaving(false);
    if (!result.success) {
      toast.error(result.error ?? "Could not save course package prices");
      return;
    }
    toast.success("Live and Recorded package prices updated on the course pages");
    void load();
  }

  const groups = React.useMemo(() => {
    const map = new Map<string, PackageRow[]>();
    for (const row of rows) {
      const current = map.get(row.programme) ?? [];
      current.push(row);
      map.set(row.programme, current);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <Card id="programme-prices" className="rounded-2xl shadow-soft">
      <CardHeader>
        <CardTitle className="text-base">Basics & PPL package prices</CardTitle>
        <CardDescription>
          One course page each, two packages: Recorded and Live. These amounts appear on the course
          page and at checkout. Hide a lane from{" "}
          <Link href="/super-admin/courses/publishing" className="underline underline-offset-2">
            Course publishing
          </Link>
          .
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading prices…</p>
        ) : (
          groups.map(([programme, packages]) => (
            <div key={programme} className="space-y-3">
              <p className="text-sm font-semibold text-foreground">{programme}</p>
              {packages.map((row) => (
                <div
                  key={row.sku}
                  className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{row.packageName}</p>
                    <p className="text-xs text-muted-foreground">{row.sku}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {PRICE_CODES.map((code) => {
                      const meta = COURSE_CURRENCIES.find((item) => item.code === code);
                      return (
                        <div key={`${row.sku}-${code}`} className="space-y-2">
                          <Label htmlFor={`pkg-price-${row.sku}-${code}`}>
                            {meta?.flag} {code}
                          </Label>
                          <Input
                            id={`pkg-price-${row.sku}-${code}`}
                            type="number"
                            min={0}
                            step="0.001"
                            value={row.prices[code] ?? ""}
                            onChange={(event) => setPrice(row.sku, code, event.target.value)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
        <Button type="button" onClick={() => void save()} disabled={saving || loading}>
          {saving ? "Saving…" : "Save package prices"}
        </Button>
      </CardContent>
    </Card>
  );
}

export { EasyProgrammePrices };
