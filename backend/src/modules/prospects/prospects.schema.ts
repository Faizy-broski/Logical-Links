import { z } from 'zod'

export const PROSPECT_STATUSES = ['new_prospect', 'email_sent', 'follow_up', 'meeting_scheduled', 'not_interested'] as const
export const ACTIVITY_TYPES = ['intro_email', 'follow_up_email', 'phone_call', 'response', 'note'] as const
export const MEETING_STATUSES = ['scheduled', 'completed', 'cancelled', 'rescheduled'] as const

// Shown in the meeting form on the Private Business Introduction and reused for validation.
export const INTRO_SERVICES = [
  'Freight Brokerage',
  'Full Truckload (FTL)',
  'Less Than Truckload (LTL)',
  'Dedicated Freight',
  'Specialty and Heavy Transport',
  'Auto Transport',
  'Courier and Last-Mile Delivery',
  "Not Sure Yet – We'd Like to Discuss Our Requirements",
] as const

const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date')
const optText = (max: number) => z.string().trim().max(max).optional().nullable()
const optEmail = z.string().trim().toLowerCase().email('A valid email is required').max(320).optional().nullable().or(z.literal(''))

export const createProspectSchema = z.object({
  companyName:   z.string().trim().min(1, 'Company name is required').max(200),
  contactName:   optText(200),
  contactEmail:  optEmail,
  contactPhone:  optText(50),
  position:      optText(200),
  website:       optText(300),
  industry:      optText(200),
  address:       optText(400),
  status:        z.enum(PROSPECT_STATUSES).optional(),
  lastContactedAt:   isoDate.optional().nullable(),
  nextFollowUpAt:    isoDate.optional().nullable(),
  assignedEmployeeId: z.string().uuid().optional().nullable(),
})

export const updateProspectSchema = createProspectSchema.partial().extend({
  followUpReason: optText(300),
  followUpStatus: z.enum(['pending', 'done']).optional(),
  followUpNotes:  optText(2000),
})

export const listProspectsQuerySchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(PROSPECT_STATUSES).optional(),
})

export const createActivitySchema = z.object({
  type:       z.enum(ACTIVITY_TYPES),
  body:       optText(4000),
  occurredAt: isoDate.optional(),
})

export const createMeetingSchema = z.object({
  startsAt: isoDate,
  notes:    optText(4000),
})

export const updateMeetingSchema = z.object({
  startsAt: isoDate.optional(),
  status:   z.enum(MEETING_STATUSES).optional(),
  outcome:  optText(2000),
  notes:    optText(4000),
})

// Public: the visitor-facing booking form on the Private Business Introduction.
export const bookIntroMeetingSchema = z.object({
  fullName:     z.string().trim().min(1, 'Full name is required').max(200),
  organization: z.string().trim().min(1, 'Organization is required').max(200),
  position:     z.string().trim().min(1, 'Position is required').max(200),
  email:        z.string().trim().toLowerCase().email('A valid business email is required').max(320),
  phone:        z.string().trim().min(5, 'Telephone number is required').max(50),
  services:     z.array(z.enum(INTRO_SERVICES)).min(1, 'Choose at least one service').max(INTRO_SERVICES.length),
  startsAt:     isoDate,
})

export type CreateProspectDto = z.infer<typeof createProspectSchema>
export type UpdateProspectDto = z.infer<typeof updateProspectSchema>
export type ListProspectsQuery = z.infer<typeof listProspectsQuerySchema>
export type CreateActivityDto = z.infer<typeof createActivitySchema>
export type CreateMeetingDto = z.infer<typeof createMeetingSchema>
export type UpdateMeetingDto = z.infer<typeof updateMeetingSchema>
export type BookIntroMeetingDto = z.infer<typeof bookIntroMeetingSchema>
