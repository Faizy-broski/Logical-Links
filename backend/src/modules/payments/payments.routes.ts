import { Router, type Request, type Response, type NextFunction } from 'express'
import { z } from 'zod'
import { authMiddleware } from '../../middleware/auth.middleware'
import { requireRole, requireAdmin, requirePermission } from '../../middleware/role.middleware'
import { validate } from '../../lib/validate'
import { ok } from '../../lib/response'
import { decideAutoQuoteSchema, type DecideAutoQuoteDto } from '../quotations/quotations.schema'
import * as paymentsService from './payments.service'

export const paymentsRouter = Router()

const confirmSchema = z.object({ sessionId: z.string().min(10).max(200) })

paymentsRouter.post(
  '/checkout',
  authMiddleware,
  requireRole('residential'),
  validate(decideAutoQuoteSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      ok(res, await paymentsService.startCheckout(
        req.body as DecideAutoQuoteDto,
        { id: req.user!.id, email: req.user!.email },
        { ipAddress: req.ip, userAgent: req.get('user-agent'), origin: req.get('origin') },
      ))
    } catch (err) {
      next(err)
    }
  },
)

paymentsRouter.post(
  '/confirm',
  authMiddleware,
  requireRole('residential'),
  validate(confirmSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      ok(res, await paymentsService.fulfilSession(req.body.sessionId as string, req.user!.id))
    } catch (err) {
      next(err)
    }
  },
)

// Admin: transactions and refunds
paymentsRouter.get('/', authMiddleware, requireAdmin, requirePermission('invoices.view'), async (_req, res, next) => {
  try { ok(res, await paymentsService.listPayments()) } catch (err) { next(err) }
})

paymentsRouter.post(
  '/:id/refund',
  authMiddleware,
  requireAdmin,
  requirePermission('invoices.refund'),
  validate(z.object({ amountCents: z.number().int().positive(), reason: z.string().max(500).optional() })),
  async (req, res, next) => {
    try {
      ok(res, await paymentsService.refundPayment(String(req.params.id), req.body.amountCents, req.user!.id, req.body.reason), 'Refund processed')
    } catch (err) { next(err) }
  },
)

// Mounted in app.ts BEFORE the JSON parser: Stripe signs the raw bytes.
export async function stripeWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await paymentsService.handleWebhook(req.body as Buffer, req.get('stripe-signature') ?? '')
    res.json({ received: true })
  } catch (err) {
    next(err)
  }
}
