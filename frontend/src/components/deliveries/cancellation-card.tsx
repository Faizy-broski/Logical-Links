"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type ApiResponse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Corporate cancellation: the admin enters what the carrier charged; the refund
// is worked out by the server. If transportation had already started, the server
// asks for the refund amount instead.
export function CancellationCard({
  deliveryId,
  carrierFee,
  refund,
}: {
  deliveryId: string;
  carrierFee?: number | null;
  refund?: number | null;
}) {
  const qc = useQueryClient();
  const [fee, setFee] = useState(carrierFee != null ? String(carrierFee) : "");
  const [manualRefund, setManualRefund] = useState("");
  const [needsRefund, setNeedsRefund] = useState(false);
  const [saved, setSaved] = useState<{ carrierFee: number; refund: number } | null>(
    carrierFee != null ? { carrierFee: Number(carrierFee), refund: Number(refund ?? 0) } : null,
  );

  const mut = useMutation({
    mutationFn: (body: { carrierFee: number; refundAmount?: number }) =>
      api.post<ApiResponse<{ carrierFee: number; refund: number; invoicesUpdated: number }>>(
        `/api/v1/deliveries/${deliveryId}/cancellation-settlement`, body),
    onSuccess: () => qc.invalidateQueries(),
  });

  async function save() {
    try {
      const res = await mut.mutateAsync({
        carrierFee: Number(fee || 0),
        ...(needsRefund && manualRefund !== "" ? { refundAmount: Number(manualRefund) } : {}),
      });
      setSaved(res.data);
      toast.success(
        res.data.invoicesUpdated > 0
          ? "Cancellation saved and added to the invoice"
          : "Cancellation saved. There is no invoice for this delivery yet",
      );
    } catch (err) {
      const message = (err as Error).message;
      if (message.startsWith("Transportation had started")) setNeedsRefund(true);
      toast.error(message);
    }
  }

  return (
    <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
      <h2 className="text-sm font-semibold text-foreground">Cancellation &amp; refund</h2>
      <p className="mt-1 text-xs text-muted">
        Enter the fee the carrier actually charged (0 if no carrier was booked).
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="carrier-fee" className="mb-1 block text-xs text-muted">Carrier cancellation fee</label>
          <Input id="carrier-fee" type="number" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className="w-40 rounded-lg" />
        </div>
        {needsRefund && (
          <div>
            <label htmlFor="manual-refund" className="mb-1 block text-xs text-muted">Refund amount (after review)</label>
            <Input id="manual-refund" type="number" min="0" step="0.01" value={manualRefund} onChange={(e) => setManualRefund(e.target.value)} className="w-40 rounded-lg" />
          </div>
        )}
        <Button onClick={save} disabled={mut.isPending} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">
          {mut.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
      {saved && (
        <p className="mt-3 text-sm text-foreground">
          Carrier fee ${saved.carrierFee.toFixed(2)} · <strong>refund due ${saved.refund.toFixed(2)}</strong>
        </p>
      )}
    </div>
  );
}
