import { z } from 'zod'
import { ok } from '../../lib/response'
import { getTaxSettings, updateTaxSettings } from './tax.service'
import { drivingDistanceKm } from './distance.service'
import { Router } from 'express'
import { authMiddleware } from '../../middleware/auth.middleware'
import { requireAdmin, requirePermission } from '../../middleware/role.middleware'
import { validate } from '../../lib/validate'
import { calculatePriceSchema, updateWeightRateSchema } from './pricing.schema'
import * as pricingController from './pricing.controller'

export const pricingRouter = Router()

// Pure calculation against the global rates/charges — does not itself
// create a quotation. Used by admin's Pricing Calculator AND by both
// customer types' quote-request forms, so it's open to any authenticated
// user rather than admin-only; mutating the underlying rates/charges stays
// admin-only (see delivery-rates, additional-charges, weight-rate routes).
pricingRouter.post(
  '/calculate',
  authMiddleware,
  validate(calculatePriceSchema),
  pricingController.calculate,
)

// HST: any signed-in user may read it (quotes show tax); only pricing admins change it.
pricingRouter.get('/tax', authMiddleware, async (_req, res, next) => {
  try { ok(res, await getTaxSettings()) } catch (err) { next(err) }
})

pricingRouter.patch(
  '/tax',
  authMiddleware,
  requireAdmin,
  requirePermission('pricing.edit'),
  validate(z.object({
    enabled:            z.boolean(),
    ratePercent:        z.coerce.number().min(0).max(100),
    registrationNumber: z.string().max(40).default(''),
  })),
  async (req, res, next) => {
    try { ok(res, await updateTaxSettings(req.body), 'Tax settings saved') } catch (err) { next(err) }
  },
)

// Driving distance between two map points - the same figure the price uses.
pricingRouter.post(
  '/distance',
  authMiddleware,
  validate(z.object({
    originLat: z.coerce.number().min(-90).max(90),  originLng: z.coerce.number().min(-180).max(180),
    destinationLat: z.coerce.number().min(-90).max(90), destinationLng: z.coerce.number().min(-180).max(180),
  })),
  async (req, res, next) => {
    try {
      const d = req.body
      ok(res, { distanceKm: await drivingDistanceKm(
        { lat: d.originLat, lng: d.originLng }, { lat: d.destinationLat, lng: d.destinationLng }) })
    } catch (err) { next(err) }
  },
)

pricingRouter.get(
  '/weight-rate',
  authMiddleware,
  requireAdmin,
  requirePermission('pricing.view'),
  pricingController.getWeightRate,
)

pricingRouter.patch(
  '/weight-rate',
  authMiddleware,
  requireAdmin,
  requirePermission('pricing.edit'),
  validate(updateWeightRateSchema),
  pricingController.updateWeightRate,
)
