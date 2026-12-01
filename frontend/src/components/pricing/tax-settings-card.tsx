"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTaxSettings, useUpdateTaxSettings } from "@/hooks/use-pricing";
import { usePermission } from "@/hooks/use-permission";

export function TaxSettingsCard() {
  const canEdit = usePermission("pricing.edit");
  const { data } = useTaxSettings();
  const saveMut = useUpdateTaxSettings();
  const [enabled, setEnabled] = useState(false);
  const [rate, setRate] = useState("13");
  const [number, setNumber] = useState("");

  useEffect(() => {
    if (!data?.data) return;
    setEnabled(data.data.enabled);
    setRate(String(data.data.ratePercent));
    setNumber(data.data.registrationNumber);
  }, [data]);

  async function save() {
    try {
      await saveMut.mutateAsync({ enabled, ratePercent: Number(rate), registrationNumber: number });
      toast.success(enabled ? `HST of ${rate}% is now being charged` : "Saved. HST is switched off");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
      <h2 className="text-base font-semibold text-foreground">HST</h2>
      <p className="mt-1 text-sm text-muted">
        When switched on, HST is added to residential checkout, quotes and new invoices. Leave it off until the
        registration is confirmed.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-foreground">
          <input type="checkbox" checked={enabled} disabled={!canEdit} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4" />
          Charge HST
        </label>
        <div>
          <label htmlFor="hst-rate" className="mb-1 block text-xs text-muted">Rate (%)</label>
          <Input id="hst-rate" type="number" min="0" max="100" step="0.01" value={rate} disabled={!canEdit} onChange={(e) => setRate(e.target.value)} className="w-28 rounded-lg" />
        </div>
        <div className="grow">
          <label htmlFor="hst-number" className="mb-1 block text-xs text-muted">HST registration number</label>
          <Input id="hst-number" value={number} disabled={!canEdit} onChange={(e) => setNumber(e.target.value)} placeholder="Add when available" className="rounded-lg" />
        </div>
        {canEdit && (
          <Button onClick={save} disabled={saveMut.isPending} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">
            {saveMut.isPending ? "Saving…" : "Save"}
          </Button>
        )}
      </div>
    </div>
  );
}
