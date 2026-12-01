import Stripe from 'stripe'
import { supabase } from '../../services/supabase.service'
import { AppError } from '../../lib/errors'
import { logger } from '../../lib/logger'
import { env, isOriginAllowed } from '../../lib/env'
import * as pricingService from '../pricing/pricing.service'
import * as quotationsService from '../quotations/quotations.service'
import * as rewardsCreditService from '../rewards-credit/rewards-credit.service'
import * as notificationsService from '../notifications/notifications.service'
import type { DecideAutoQuoteDto } from '../quotations/quotations.schema'

const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null

/** Payments are on only when a Stripe secret key is configured. */
export function paymentsEnabled(): boolean {
  return stripe !== null
}

const siteUrl = () => env.FRONTEND_URL.replace(/\/+$/, '')

// Send the customer back to the SAME address they started from (www / non-www /
// localhost keep separate logins), but only to an origin the API already trusts.
function returnBase(origin?: string): string {
  if (origin && isOriginAllowed(origin)) return origin.replace(/\/+$/, '')
  return siteUrl()
}

// ── 1. Start checkout ─────────────────────────────────────────────────────────
// The price is always calculated here from the rate cards; nothing the browser
// says about the amount is used.
export async function startCheckout(
  dto: DecideAutoQuoteDto,
  user: { id: string; email: string },
  context: { ipAddress?: string; userAgent?: string; origin?: string },
) {
  if (!stripe) return { enabled: false as const, url: null }
  if (dto.decision !== 'accept') throw AppError.badRequest('Only an accepted quote can be paid')

  const priced = await quotationsService.withServerDistance(dto)
  const breakdown = await pricingService.calculateDeliveryPrice({
    serviceType:          priced.serviceType,
    serviceLevel:         priced.serviceLevel,
    distanceKm:           priced.distanceKm,
    weightKg:             priced.weightKg,
    additionalChargeKeys: priced.additionalChargeKeys,
  })

  const discount = priced.applyRewards
    ? await rewardsCreditService.previewRedemption(user.id, breakdown.total)
    : 0
  const amountCents = Math.round((breakdown.total - discount) * 100)
  if (amountCents < 50) throw AppError.badRequest('The amount due is too small to pay online — please contact us')

  const { data: row, error } = await supabase
    .from('payment_checkouts')
    .insert({
      user_id:      user.id,
      payload:      priced,
      amount_cents: amountCents,
      currency:     'cad',
      ip_address:   context.ipAddress ?? null,
      user_agent:   context.userAgent ?? null,
    })
    .select('id')
    .single()
  if (error || !row) throw AppError.internal('Failed to start the payment', error)

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: priced.customerEmail || user.email,
    client_reference_id: row.id as string,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'cad',
        unit_amount: amountCents,
        product_data: {
          name: `${breakdown.label} Delivery (${breakdown.serviceLevelLabel})`,
          description: `${priced.originCity} to ${priced.destinationCity}${breakdown.tax > 0 ? ` · includes $${breakdown.tax.toFixed(2)} HST` : ''}${discount > 0 ? ` · includes $${discount.toFixed(2)} rewards credit` : ''}`,
        },
      },
    }],
    payment_intent_data: { receipt_email: priced.customerEmail || user.email },
    metadata: { checkout_id: row.id as string },
    success_url: `${returnBase(context.origin)}/residential/quotations?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:  `${returnBase(context.origin)}/residential/quotations?checkout=cancelled`,
  })

  await supabase.from('payment_checkouts').update({ stripe_session_id: session.id }).eq('id', row.id)
  return { enabled: true as const, url: session.url }
}

// ── 2. Fulfil a paid session (webhook AND return page; runs once) ─────────────
export async function fulfilSession(sessionId: string, expectedUserId?: string) {
  if (!stripe) throw AppError.badRequest('Online payments are not configured')

  const { data: row } = await supabase
    .from('payment_checkouts')
    .select('*')
    .eq('stripe_session_id', sessionId)
    .maybeSingle()
  if (!row || (expectedUserId && row.user_id !== expectedUserId)) throw AppError.notFound('Payment')

  if (row.status !== 'pending') return { status: row.status as string }

  const session = await stripe.checkout.sessions.retrieve(sessionId)
  if (session.payment_status !== 'paid') return { status: 'unpaid' }

  // Atomic claim so the webhook and the return page cannot both create a booking.
  const { data: claimed } = await supabase
    .from('payment_checkouts')
    .update({
      status: 'processing',
      paid_at: new Date().toISOString(),
      stripe_payment_intent_id: typeof session.payment_intent === 'string' ? session.payment_intent : null,
    })
    .eq('id', row.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle()
  if (!claimed) return { status: 'processing' }

  const amount = `$${((row.amount_cents as number) / 100).toFixed(2)} CAD`
  try {
    const { data: authUser } = await supabase.auth.admin.getUserById(row.user_id as string)
    const quotation = await quotationsService.decideAutoQuote(
      row.payload as DecideAutoQuoteDto,
      row.user_id as string,
      'residential',
      authUser.user?.email ?? '',
      null,
      { ipAddress: (row.ip_address as string | null) ?? undefined, userAgent: (row.user_agent as string | null) ?? undefined },
    )
    const q = quotation as { id: string; quotation_number: string }
    await supabase.from('payment_checkouts').update({ status: 'completed', quotation_id: q.id }).eq('id', row.id)
    void notificationsService.notifyAllAdmins(
      'quotation_accepted', 'Payment received',
      `${amount} paid by card for quotation ${q.quotation_number}.`,
      'quotation', q.id,
    )
    return { status: 'completed' }
  } catch (err) {
    // The money has been taken, so never lose this silently.
    const message = err instanceof Error ? err.message : String(err)
    logger.error('Paid checkout could not be booked', { checkoutId: row.id, error: message })
    await supabase.from('payment_checkouts').update({ status: 'failed', error: message }).eq('id', row.id)
    void notificationsService.notifyAllAdmins(
      'quotation_accepted', 'Paid booking needs attention',
      `${amount} was paid (Stripe session ${sessionId}) but the delivery could not be created: ${message}`,
      'quotation', row.id as string,
    )
    return { status: 'failed' }
  }
}

// ── Admin: transactions and refunds ──────────────────────────────────────────
export async function listPayments() {
  const { data, error } = await supabase
    .from('payment_checkouts')
    .select('id, amount_cents, status, quotation_id, error, paid_at, created_at, payload, refunds:payment_refunds ( amount_cents )')
    .neq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw AppError.internal('Failed to load payments', error)

  const quotationIds = (data ?? []).map((r) => r.quotation_id as string | null).filter(Boolean) as string[]
  const { data: quotes } = quotationIds.length
    ? await supabase.from('quotations').select('id, quotation_number, load_id').in('id', quotationIds)
    : { data: [] as { id: string; quotation_number: string; load_id: string | null }[] }
  const byId = new Map((quotes ?? []).map((q) => [q.id as string, q]))

  return (data ?? []).map((r) => {
    const payload = r.payload as { customerName?: string; customerEmail?: string; originCity?: string; destinationCity?: string }
    const refunds = (r.refunds ?? []) as { amount_cents: number }[]
    const quote = r.quotation_id ? byId.get(r.quotation_id as string) : undefined
    return {
      id: r.id as string,
      customer_name: payload.customerName ?? '',
      customer_email: payload.customerEmail ?? '',
      route: `${payload.originCity ?? ''} to ${payload.destinationCity ?? ''}`,
      amount_cents: r.amount_cents as number,
      refunded_cents: refunds.reduce((sum, x) => sum + x.amount_cents, 0),
      status: r.status as string,
      quotation_number: (quote?.quotation_number as string | undefined) ?? null,
      paid_at: (r.paid_at as string | null) ?? null,
      error: (r.error as string | null) ?? null,
    }
  })
}

export async function refundPayment(checkoutId: string, amountCents: number, adminId: string, reason?: string) {
  if (!stripe) throw AppError.badRequest('Online payments are not configured')
  const { data: row } = await supabase
    .from('payment_checkouts')
    .select('id, amount_cents, stripe_payment_intent_id, paid_at, refunds:payment_refunds ( amount_cents )')
    .eq('id', checkoutId)
    .maybeSingle()
  if (!row || !row.paid_at || !row.stripe_payment_intent_id) throw AppError.badRequest('This payment cannot be refunded')

  const already = ((row.refunds ?? []) as { amount_cents: number }[]).reduce((s, x) => s + x.amount_cents, 0)
  const remaining = (row.amount_cents as number) - already
  if (amountCents > remaining) {
    throw AppError.badRequest(`Only $${(remaining / 100).toFixed(2)} is left to refund on this payment`)
  }

  let refundId: string
  try {
    // The key stops a double click from refunding twice.
    const refund = await stripe.refunds.create(
      { payment_intent: row.stripe_payment_intent_id as string, amount: amountCents },
      { idempotencyKey: `refund-${checkoutId}-${already}-${amountCents}` },
    )
    refundId = refund.id
  } catch (err) {
    throw AppError.badRequest(err instanceof Error ? err.message : 'Stripe rejected the refund')
  }

  const { error } = await supabase.from('payment_refunds').insert({
    checkout_id: checkoutId, amount_cents: amountCents, stripe_refund_id: refundId,
    reason: reason?.trim() || null, created_by: adminId,
  })
  if (error) {
    logger.error('Refund sent to Stripe but not recorded', { checkoutId, refundId, error: error.message })
    throw AppError.internal(`Refund ${refundId} was processed by Stripe but could not be recorded`, error)
  }
  return { refundId, refundedCents: already + amountCents }
}

// ── 3. Webhook ────────────────────────────────────────────────────────────────
export async function handleWebhook(rawBody: Buffer, signature: string) {
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) throw AppError.badRequest('Webhook is not configured')
  let event: ReturnType<typeof stripe.webhooks.constructEvent>
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET)
  } catch {
    throw AppError.badRequest('Invalid webhook signature')
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    await fulfilSession((event.data.object as { id: string }).id)
  }
}
