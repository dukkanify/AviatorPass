"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { authFetch } from "@/features/auth/services/auth-api";

function EasyAtplSales() {
  const [open, setOpen] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    const result = await authFetch<{ atplSalesOpen: boolean }>(
      "/api/payments/catalog?view=atpl_sales",
    );
    if (result.success && result.data) {
      setOpen(result.data.atplSalesOpen !== false);
    } else {
      toast.error(result.error ?? "Could not load ATPL sales");
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    const result = await authFetch<{ atplSalesOpen: boolean }>("/api/payments/catalog", {
      method: "POST",
      body: JSON.stringify({ action: "atpl_sales", open }),
    });
    setSaving(false);
    if (!result.success || !result.data) {
      toast.error(result.error ?? "Could not save ATPL sales");
      return;
    }
    setOpen(result.data.atplSalesOpen !== false);
    toast.success(
      result.data.atplSalesOpen
        ? "ATPL sales are open"
        : "ATPL Course is closed. Coming soon. Enrolled students keep access.",
    );
  }

  return (
    <Card className="rounded-2xl shadow-soft">
      <CardHeader>
        <CardTitle className="text-base">ATPL sales</CardTitle>
        <CardDescription>
          Stop new ATPL package purchases from the public ATPL page and checkout. Students already
          enrolled keep their access.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading ATPL sales…</p>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
            <div>
              <p className="text-sm font-medium">
                {open ? "ATPL sales open" : "ATPL sales closed"}
              </p>
              <p className="text-xs text-muted-foreground">
                {open
                  ? "New students can choose an ATPL package and pay."
                  : "The ATPL page shows Closed and Coming soon. Checkout refuses new ATPL purchases."}
              </p>
            </div>
            <Switch checked={open} onCheckedChange={setOpen} aria-label="ATPL sales open" />
          </div>
        )}
        <Button type="button" onClick={() => void save()} disabled={saving || loading}>
          {saving ? "Saving…" : "Save ATPL sales"}
        </Button>
      </CardContent>
    </Card>
  );
}

export { EasyAtplSales };
