-- =============================================================================
-- Migration 093: HST setting, Stripe refunds, corporate cancellation settlement
-- =============================================================================

-- ── HST (off until the registration number is confirmed) ─────────────────────
ALTER TABLE public.pricing_settings ADD COLUMN IF NOT EXISTS text_value TEXT;

INSERT INTO public.pricing_settings (key, label, value, unit, text_value) VALUES
  ('hst_enabled', 'HST enabled', 0, 'flag', NULL),
  ('hst_rate',    'HST rate',   13, 'percent', NULL),
  ('hst_number',  'HST registration number', 0, 'text', '')
ON CONFLICT (key) DO NOTHING;

-- ── Refunds against Stripe payments ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkout_id      UUID NOT NULL REFERENCES public.payment_checkouts (id) ON DELETE CASCADE,
  amount_cents     INTEGER NOT NULL CHECK (amount_cents > 0),
  stripe_refund_id TEXT NOT NULL,
  reason           TEXT,
  created_by       UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_checkout ON public.payment_refunds (checkout_id);
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;

-- ── Corporate cancellation settlement ────────────────────────────────────────
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS carrier_cancellation_fee NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS cancellation_refund      NUMERIC(14,2);

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS cancellation_fee    NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS cancellation_refund NUMERIC(14,2);
