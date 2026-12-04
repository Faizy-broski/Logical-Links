import { Router, type Request, type Response, type NextFunction } from 'express'
import rateLimit from 'express-rate-limit'
import { authMiddleware } from '../../middleware/auth.middleware'
import { requireAdmin, requirePermission } from '../../middleware/role.middleware'
import { validate } from '../../lib/validate'
import { ok, created, noContent, paginated } from '../../lib/response'
import {
  createProspectSchema, updateProspectSchema, listProspectsQuerySchema,
  createActivitySchema, createMeetingSchema, updateMeetingSchema, bookIntroMeetingSchema,
  type ListProspectsQuery,
} from './prospects.schema'
import * as service from './prospects.service'

type Handler = (req: Request, res: Response) => Promise<void>
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next) }
const id = (req: Request) => String(req.params.id)

// ── Admin: Business Prospects (reuses the customer permission keys) ───────────
export const prospectsRouter = Router()
prospectsRouter.use(authMiddleware, requireAdmin)

prospectsRouter.get('/stats', requirePermission('customers.view'), wrap(async (_req, res) => { ok(res, await service.prospectStats()) }))

prospectsRouter.get('/', requirePermission('customers.view'), validate(listProspectsQuerySchema, 'query'), wrap(async (req, res) => {
  const q = req.query as unknown as ListProspectsQuery
  const { rows, total } = await service.listProspects(q)
  paginated(res, rows, { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) })
}))

prospectsRouter.post('/', requirePermission('customers.create'), validate(createProspectSchema), wrap(async (req, res) => {
  created(res, await service.createProspect(req.body, req.user!.id))
}))

prospectsRouter.get('/:id', requirePermission('customers.view'), wrap(async (req, res) => { ok(res, await service.getProspect(id(req))) }))

prospectsRouter.patch('/:id', requirePermission('customers.edit'), validate(updateProspectSchema), wrap(async (req, res) => {
  ok(res, await service.updateProspect(id(req), req.body, req.user!.id))
}))

prospectsRouter.delete('/:id', requirePermission('customers.delete'), wrap(async (req, res) => {
  await service.deleteProspect(id(req)); noContent(res)
}))

prospectsRouter.post('/:id/activities', requirePermission('customers.edit'), validate(createActivitySchema), wrap(async (req, res) => {
  created(res, await service.addActivity(id(req), req.body, req.user!.id))
}))
prospectsRouter.delete('/:id/activities/:activityId', requirePermission('customers.edit'), wrap(async (req, res) => {
  await service.deleteActivity(id(req), String(req.params.activityId)); noContent(res)
}))

prospectsRouter.post('/:id/meetings', requirePermission('customers.edit'), validate(createMeetingSchema), wrap(async (req, res) => {
  created(res, await service.addMeeting(id(req), req.body))
}))
prospectsRouter.patch('/:id/meetings/:meetingId', requirePermission('customers.edit'), validate(updateMeetingSchema), wrap(async (req, res) => {
  ok(res, await service.updateMeeting(id(req), String(req.params.meetingId), req.body))
}))
prospectsRouter.delete('/:id/meetings/:meetingId', requirePermission('customers.edit'), wrap(async (req, res) => {
  await service.deleteMeeting(id(req), String(req.params.meetingId)); noContent(res)
}))

// ── Public: Private Business Introduction calendar (no login) ─────────────────
const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: { message: 'Too many requests — please try again later', code: 'RATE_LIMITED' } },
})

export const introRouter = Router()
introRouter.get('/availability', wrap(async (_req, res) => { ok(res, await service.introAvailability()) }))
introRouter.post('/meetings', bookingLimiter, validate(bookIntroMeetingSchema), wrap(async (req, res) => {
  created(res, await service.bookIntroMeeting(req.body), 'Meeting booked')
}))
