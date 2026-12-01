"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type ApiResponse } from "@/lib/api";
import { usePermission } from "@/hooks/use-permission";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";

type Payment = {
  id: string;
  customer_name: string;
  customer_email: string;
  route: string;
  amount_cents: number;
  refunded_cents: number;
  status: string;
  quotation_number: string | null;
  paid_at: string | null;
  error: string | null;
};

const money = (cents: number) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });

const STATUS_LABEL: Record<string, string> = {
  completed: "Paid",
  processing: "Processing",
  failed: "Paid – booking failed",
};

export default function PaymentsPage() {
  const canView = usePermission("invoices.view");
  const canRefund = usePermission("invoices.refund");
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["payments"],
    queryFn: () => api.get<ApiResponse<Payment[]>>("/api/v1/payments"),
    enabled: canView,
  });
  const payments = data?.data ?? [];

  const [target, setTarget] = useState<Payment | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const refundMut = useMutation({
    mutationFn: (v: { id: string; amountCents: number; reason?: string }) =>
      api.post<ApiResponse<{ refundId: string }>>(`/api/v1/payments/${v.id}/refund`, { amountCents: v.amountCents, reason: v.reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payments"] }),
  });

  const remaining = target ? target.amount_cents - target.refunded_cents : 0;
  const amountCents = Math.round(Number(amount) * 100);
  const amountValid = amountCents > 0 && amountCents <= remaining;

  function open(p: Payment) {
    setTarget(p);
    setAmount(((p.amount_cents - p.refunded_cents) / 100).toFixed(2));
    setReason("");
    setReviewing(false);
  }

  async function processRefund() {
    if (!target || !amountValid) return;
    try {
      await refundMut.mutateAsync({ id: target.id, amountCents, reason: reason || undefined });
      toast.success(`${money(amountCents)} refunded to the customer's original payment method`);
      setTarget(null);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  if (!canView) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted">You do not have access to Payments.</div>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Administration</p>
        <h1 className="mt-2 text-3xl font-bold text-foreground">Payments</h1>
        <p className="mt-2 text-sm text-muted">Residential card payments through Stripe. Refunds go back to the original card.</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-card-border bg-card shadow-sm">
        <table className="w-full min-w-180 text-sm">
          <thead>
            <tr className="border-b border-card-border text-left text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3">Date</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Quote / route</th>
              <th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Refunded</th>
              <th className="px-4 py-3">Status</th><th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">Loading…</td></tr>}
            {error && <tr><td colSpan={7} className="px-4 py-8 text-center text-red-600">{(error as Error).message}</td></tr>}
            {!isLoading && !error && payments.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No payments yet.</td></tr>
            )}
            {payments.map((p) => (
              <tr key={p.id} className="border-b border-card-border last:border-0">
                <td className="px-4 py-3 text-muted">{p.paid_at ? new Date(p.paid_at).toLocaleDateString("en-CA") : "—"}</td>
                <td className="px-4 py-3"><p className="font-medium text-foreground">{p.customer_name}</p><p className="text-xs text-muted">{p.customer_email}</p></td>
                <td className="px-4 py-3"><p className="text-foreground">{p.quotation_number ?? "—"}</p><p className="text-xs text-muted">{p.route}</p></td>
                <td className="px-4 py-3 text-right tabular-nums text-foreground">{money(p.amount_cents)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-muted">{p.refunded_cents ? money(p.refunded_cents) : "—"}</td>
                <td className="px-4 py-3">
                  <span className={p.status === "failed" ? "font-medium text-red-600" : "text-foreground"} title={p.error ?? undefined}>
                    {p.refunded_cents >= p.amount_cents ? "Refunded" : STATUS_LABEL[p.status] ?? p.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {canRefund && p.paid_at && p.refunded_cents < p.amount_cents && (
                    <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => open(p)}>Refund</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sheet open={!!target} onClose={() => setTarget(null)}>
        {target && (
          <div className="space-y-5 p-6">
            <div>
              <h2 className="text-lg font-bold text-foreground">Refund payment</h2>
              <p className="mt-1 text-sm text-muted">{target.customer_name} · {target.quotation_number ?? target.route}</p>
              <p className="text-sm text-muted">Paid {money(target.amount_cents)} · available to refund {money(remaining)}</p>
            </div>
            {!reviewing ? (
              <>
                <div>
                  <label htmlFor="refund-amount" className="mb-1 block text-sm font-medium text-foreground">Refund amount (CAD)</label>
                  <Input id="refund-amount" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="rounded-lg" />
                  {!amountValid && <p className="mt-1 text-xs text-red-600">Enter an amount up to {money(remaining)}.</p>}
                </div>
                <div>
                  <label htmlFor="refund-reason" className="mb-1 block text-sm font-medium text-foreground">Reason (optional)</label>
                  <Input id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-lg" />
                </div>
                <Button disabled={!amountValid} onClick={() => setReviewing(true)} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">Review refund</Button>
              </>
            ) : (
              <>
                <p className="rounded-lg border border-card-border p-4 text-sm text-foreground">
                  <strong>{money(amountCents)}</strong> will be returned to {target.customer_name}&apos;s original payment method.
                  This cannot be undone.
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setReviewing(false)} disabled={refundMut.isPending} className="rounded-lg">Back</Button>
                  <Button onClick={processRefund} disabled={refundMut.isPending} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">
                    {refundMut.isPending ? "Processing…" : "Process Refund"}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
