-- =============================================================================
-- Migration 092: payment_checkouts (Stripe Checkout for residential bookings)
--
-- A residential customer's accepted instant quote is held here while they pay
-- on Stripe's hosted page. The delivery is only created once Stripe confirms
-- the payment. `status` makes fulfilment run exactly once even though both the
-- webhook and the return page report the same payment.
--
-- Service-role only (RLS on, no policies).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.payment_checkouts (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  payload                  JSONB NOT NULL,
  amount_cents             INTEGER NOT NULL CHECK (amount_cents > 0),
  currency                 TEXT NOT NULL DEFAULT 'cad',
  status                   TEXT NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  stripe_session_id        TEXT UNIQUE,
  stripe_payment_intent_id TEXT,
  quotation_id             UUID,
  error                    TEXT,
  ip_address               TEXT,
  user_agent               TEXT,
  paid_at                  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_checkouts_user ON public.payment_checkouts (user_id, created_at DESC);

ALTER TABLE public.payment_checkouts ENABLE ROW LEVEL SECURITY;
