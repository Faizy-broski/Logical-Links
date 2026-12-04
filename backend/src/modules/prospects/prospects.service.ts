import { supabase } from '../../services/supabase.service'
import { AppError } from '../../lib/errors'
import { logger } from '../../lib/logger'
import { env } from '../../lib/env'
import { sendEmail } from '../../services/email/email.service'
import {
  prospectMeetingConfirmationEmail,
  prospectMeetingNotificationEmail,
} from '../../services/email/templates/prospect.templates'
import * as notificationsService from '../notifications/notifications.service'
import { generateSlots, formatMeetingDate, formatMeetingTime } from './availability'
import type {
  CreateProspectDto, UpdateProspectDto, ListProspectsQuery,
  CreateActivityDto, CreateMeetingDto, UpdateMeetingDto, BookIntroMeetingDto,
} from './prospects.schema'

const EMPLOYEE = 'assigned_employee:profiles!business_prospects_assigned_employee_id_fkey ( id, full_name, avatar_url )'
const nz = (v: string | null | undefined) => (v && v.trim() !== '' ? v.trim() : null)

// ── Admin: list / stats ───────────────────────────────────────────────────────
export async function listProspects(q: ListProspectsQuery) {
  let query = supabase
    .from('business_prospects')
    .select(`*, ${EMPLOYEE}`, { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((q.page - 1) * q.limit, q.page * q.limit - 1)

  if (q.status) query = query.eq('status', q.status)
  if (q.search) {
    // Strip characters that have meaning inside a PostgREST filter expression.
    const s = q.search.replace(/[,()%*\\]/g, ' ').trim()
    if (s) query = query.or(`company_name.ilike.%${s}%,contact_name.ilike.%${s}%,contact_email.ilike.%${s}%`)
  }
  const { data, count, error } = await query
  if (error) throw AppError.internal('Failed to load prospects', error)

  const ids = (data ?? []).map((p) => p.id as string)
  const nextByProspect = new Map<string, string>()
  if (ids.length) {
    const { data: meetings } = await supabase
      .from('prospect_meetings')
      .select('prospect_id, starts_at')
      .in('prospect_id', ids)
      .eq('status', 'scheduled')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true })
    for (const m of meetings ?? []) {
      if (!nextByProspect.has(m.prospect_id as string)) nextByProspect.set(m.prospect_id as string, m.starts_at as string)
    }
  }

  return {
    rows: (data ?? []).map((p) => ({ ...p, next_meeting_at: nextByProspect.get(p.id as string) ?? null })),
    total: count ?? 0,
  }
}

export async function prospectStats() {
  const count = async (build: (q: ReturnType<typeof base>) => unknown) => {
    const { count: c } = await (build(base()) as PromiseLike<{ count: number | null }>)
    return c ?? 0
  }
  const base = () => supabase.from('business_prospects').select('id', { count: 'exact', head: true })

  const [total, contacted, awaiting] = await Promise.all([
    count((q) => q),
    count((q) => q.neq('status', 'new_prospect')),
    count((q) => q.in('status', ['email_sent', 'follow_up'])),
  ])
  const { count: meetings } = await supabase
    .from('prospect_meetings')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'scheduled')
    .gte('starts_at', new Date().toISOString())

  return { total, contacted, awaitingResponse: awaiting, meetingsBooked: meetings ?? 0 }
}

// ── Admin: one prospect ───────────────────────────────────────────────────────
export async function getProspect(id: string) {
  const { data, error } = await supabase.from('business_prospects').select(`*, ${EMPLOYEE}`).eq('id', id).maybeSingle()
  if (error) throw AppError.internal('Failed to load the prospect', error)
  if (!data) throw AppError.notFound('Prospect')

  const [{ data: activities }, { data: meetings }] = await Promise.all([
    supabase.from('prospect_activities').select('*').eq('prospect_id', id).order('occurred_at', { ascending: false }),
    supabase.from('prospect_meetings').select('*').eq('prospect_id', id).order('starts_at', { ascending: false }),
  ])
  return { ...data, activities: activities ?? [], meetings: meetings ?? [] }
}

function toRow(dto: Partial<CreateProspectDto & UpdateProspectDto>): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  if (dto.companyName !== undefined)  row.company_name = dto.companyName
  if (dto.contactName !== undefined)  row.contact_name = nz(dto.contactName)
  if (dto.contactEmail !== undefined) row.contact_email = nz(dto.contactEmail)?.toLowerCase() ?? null
  if (dto.contactPhone !== undefined) row.contact_phone = nz(dto.contactPhone)
  if (dto.position !== undefined)     row.position = nz(dto.position)
  if (dto.website !== undefined)      row.website = nz(dto.website)
  if (dto.industry !== undefined)     row.industry = nz(dto.industry)
  if (dto.address !== undefined)      row.address = nz(dto.address)
  if (dto.status !== undefined)       row.status = dto.status
  if (dto.lastContactedAt !== undefined) row.last_contacted_at = dto.lastContactedAt
  if (dto.nextFollowUpAt !== undefined)  row.next_follow_up_at = dto.nextFollowUpAt
  if (dto.assignedEmployeeId !== undefined) row.assigned_employee_id = dto.assignedEmployeeId
  if (dto.followUpReason !== undefined) row.follow_up_reason = nz(dto.followUpReason)
  if (dto.followUpStatus !== undefined) row.follow_up_status = dto.followUpStatus
  if (dto.followUpNotes !== undefined)  row.follow_up_notes = nz(dto.followUpNotes)
  return row
}

// No duplicate checks on purpose: the same company or contact can always be re-added.
export async function createProspect(dto: CreateProspectDto, adminId: string) {
  const { data, error } = await supabase
    .from('business_prospects')
    .insert({ ...toRow(dto), created_by: adminId })
    .select('id')
    .single()
  if (error || !data) throw AppError.internal('Failed to add the prospect', error)

  if (dto.status === 'email_sent') await logIntroEmail(data.id as string, adminId)
  return getProspect(data.id as string)
}

async function logIntroEmail(prospectId: string, adminId: string | null) {
  const now = new Date().toISOString()
  await supabase.from('prospect_activities').insert({
    prospect_id: prospectId, type: 'intro_email', body: 'Introductory email sent', occurred_at: now, created_by: adminId,
  })
  await supabase.from('business_prospects').update({ last_contacted_at: now, updated_at: now }).eq('id', prospectId)
}

export async function updateProspect(id: string, dto: UpdateProspectDto, adminId: string) {
  const existing = await getProspect(id)
  const row = { ...toRow(dto), updated_at: new Date().toISOString() }
  const { error } = await supabase.from('business_prospects').update(row).eq('id', id)
  if (error) throw AppError.internal('Failed to update the prospect', error)

  // "Email Sent" is set by hand after sending the intro through Gmail: record it in the history.
  if (dto.status === 'email_sent' && existing.status !== 'email_sent') await logIntroEmail(id, adminId)
  return getProspect(id)
}

export async function deleteProspect(id: string) {
  const { error } = await supabase.from('business_prospects').delete().eq('id', id)
  if (error) throw AppError.internal('Failed to delete the prospect', error)
}

// ── Activity & communication ──────────────────────────────────────────────────
export async function addActivity(prospectId: string, dto: CreateActivityDto, adminId: string) {
  await getProspect(prospectId)
  const occurredAt = dto.occurredAt ? new Date(dto.occurredAt).toISOString() : new Date().toISOString()
  const { data, error } = await supabase
    .from('prospect_activities')
    .insert({ prospect_id: prospectId, type: dto.type, body: nz(dto.body), occurred_at: occurredAt, created_by: adminId })
    .select('*').single()
  if (error || !data) throw AppError.internal('Failed to record the activity', error)

  // Anything but an internal note counts as contact: keep "Last Contacted" current.
  if (dto.type !== 'note') {
    const { data: p } = await supabase.from('business_prospects').select('last_contacted_at').eq('id', prospectId).single()
    if (!p?.last_contacted_at || new Date(p.last_contacted_at as string) < new Date(occurredAt)) {
      await supabase.from('business_prospects').update({ last_contacted_at: occurredAt, updated_at: new Date().toISOString() }).eq('id', prospectId)
    }
  }
  return data
}

export async function deleteActivity(prospectId: string, activityId: string) {
  const { error } = await supabase.from('prospect_activities').delete().eq('id', activityId).eq('prospect_id', prospectId)
  if (error) throw AppError.internal('Failed to delete the activity', error)
}

// ── Meetings ──────────────────────────────────────────────────────────────────
export async function addMeeting(prospectId: string, dto: CreateMeetingDto) {
  await getProspect(prospectId)
  const { data, error } = await supabase
    .from('prospect_meetings')
    .insert({ prospect_id: prospectId, starts_at: new Date(dto.startsAt).toISOString(), notes: nz(dto.notes), source: 'manual' })
    .select('*').single()
  if (error) {
    if (error.code === '23505') throw AppError.conflict('Another meeting is already scheduled at that time')
    throw AppError.internal('Failed to schedule the meeting', error)
  }
  await supabase.from('business_prospects').update({ status: 'meeting_scheduled', updated_at: new Date().toISOString() }).eq('id', prospectId)
  return data
}

export async function updateMeeting(prospectId: string, meetingId: string, dto: UpdateMeetingDto) {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (dto.startsAt !== undefined) patch.starts_at = new Date(dto.startsAt).toISOString()
  if (dto.status !== undefined)   patch.status = dto.status
  if (dto.outcome !== undefined)  patch.outcome = nz(dto.outcome)
  if (dto.notes !== undefined)    patch.notes = nz(dto.notes)

  const { data, error } = await supabase
    .from('prospect_meetings').update(patch).eq('id', meetingId).eq('prospect_id', prospectId).select('*').maybeSingle()
  if (error) {
    if (error.code === '23505') throw AppError.conflict('Another meeting is already scheduled at that time')
    throw AppError.internal('Failed to update the meeting', error)
  }
  if (!data) throw AppError.notFound('Meeting')
  return data
}

export async function deleteMeeting(prospectId: string, meetingId: string) {
  const { error } = await supabase.from('prospect_meetings').delete().eq('id', meetingId).eq('prospect_id', prospectId)
  if (error) throw AppError.internal('Failed to delete the meeting', error)
}

// ── Public: Private Business Introduction calendar ────────────────────────────
async function bookedSlots(): Promise<Set<number>> {
  const { data } = await supabase
    .from('prospect_meetings').select('starts_at').eq('status', 'scheduled').gte('starts_at', new Date().toISOString())
  return new Set((data ?? []).map((m) => new Date(m.starts_at as string).getTime()))
}

export async function introAvailability() {
  return { timezone: 'America/Toronto', days: generateSlots(await bookedSlots()) }
}

export async function bookIntroMeeting(dto: BookIntroMeetingDto) {
  const start = new Date(dto.startsAt)
  const slotIso = start.toISOString()

  // Only a slot the calendar is actually offering can be booked.
  const offered = generateSlots(await bookedSlots()).some((d) => d.times.some((t) => t.startsAt === slotIso))
  if (!offered) throw AppError.conflict('That time is no longer available — please choose another slot')

  // Same contact booking again attaches to their existing prospect instead of duplicating it.
  const { data: existing } = await supabase
    .from('business_prospects').select('id, services_of_interest').eq('contact_email', dto.email)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()

  let prospectId: string
  if (existing) {
    prospectId = existing.id as string
    const services = Array.from(new Set([...(existing.services_of_interest as string[] ?? []), ...dto.services]))
    await supabase.from('business_prospects').update({
      company_name: dto.organization, contact_name: dto.fullName, contact_phone: dto.phone, position: dto.position,
      services_of_interest: services, status: 'meeting_scheduled', updated_at: new Date().toISOString(),
    }).eq('id', prospectId)
  } else {
    const { data: created, error } = await supabase.from('business_prospects').insert({
      company_name: dto.organization, contact_name: dto.fullName, contact_email: dto.email, contact_phone: dto.phone,
      position: dto.position, services_of_interest: dto.services, status: 'meeting_scheduled', source: 'intro_meeting',
    }).select('id').single()
    if (error || !created) throw AppError.internal('Failed to book the meeting', error)
    prospectId = created.id as string
  }

  const { error: mErr } = await supabase.from('prospect_meetings').insert({
    prospect_id: prospectId, starts_at: slotIso, source: 'intro_calendar',
    notes: `Services of interest: ${dto.services.join(', ')}`,
  })
  if (mErr) {
    if (mErr.code === '23505') throw AppError.conflict('That time was just taken — please choose another slot')
    throw AppError.internal('Failed to book the meeting', mErr)
  }

  const date = formatMeetingDate(slotIso)
  const time = formatMeetingTime(slotIso)
  const now = new Date().toISOString()
  await supabase.from('prospect_activities').insert({
    prospect_id: prospectId, type: 'response', occurred_at: now,
    body: `Booked a meeting through the Private Business Introduction for ${date} at ${time}.`,
  })
  await supabase.from('business_prospects').update({ last_contacted_at: now }).eq('id', prospectId)

  const details = { fullName: dto.fullName, organization: dto.organization, position: dto.position, email: dto.email, phone: dto.phone, services: dto.services, date, time }
  const internal = prospectMeetingNotificationEmail(details)
  const confirmation = prospectMeetingConfirmationEmail(details, env.COMPANY_NOTIFICATION_EMAIL)
  void sendEmail({ to: env.COMPANY_NOTIFICATION_EMAIL, replyTo: dto.email, ...internal })
    .catch((e) => logger.error('Prospect meeting notification failed', { error: String(e) }))
  void sendEmail({ to: dto.email, replyTo: env.COMPANY_NOTIFICATION_EMAIL, ...confirmation })
    .catch((e) => logger.error('Prospect meeting confirmation failed', { error: String(e) }))
  void notificationsService
    .notifyAllAdmins('system', 'New prospect meeting', `${dto.fullName} (${dto.organization}) booked ${date} at ${time}.`, 'business_prospect', prospectId)
    .catch(() => undefined)

  return { date, time }
}
