// Meeting availability for the Private Business Introduction calendar.
// Mon–Fri, 9:00 AM – 5:00 PM Eastern (Toronto), 30-minute slots, bookable from
// 24 hours ahead up to 3 weeks out. Slots already booked are removed.

export const MEETING_TZ = 'America/Toronto'
const SLOT_MINUTES = 30
const OPEN_HOUR = 9
const CLOSE_HOUR = 17
const MIN_NOTICE_MS = 24 * 60 * 60 * 1000
const DAYS_AHEAD = 21

function parts(utcMs: number) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: MEETING_TZ, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const o: Record<string, number> = {}
  for (const p of f.formatToParts(new Date(utcMs))) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return o
}

function offsetMs(utcMs: number): number {
  const p = parts(utcMs)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000
}

/** The UTC instant for a wall-clock time in Toronto (handles daylight saving). */
function torontoToUtc(y: number, m: number, d: number, h: number, min: number): Date {
  const guess = Date.UTC(y, m - 1, d, h, min)
  let utc = guess - offsetMs(guess)
  utc = guess - offsetMs(utc)
  return new Date(utc)
}

export type AvailableDay = { date: string; times: { startsAt: string; label: string }[] }

const fmtTime = new Intl.DateTimeFormat('en-US', { timeZone: MEETING_TZ, hour: 'numeric', minute: '2-digit' })

export function generateSlots(booked: Set<number>, now = new Date()): AvailableDay[] {
  const today = parts(now.getTime())
  const earliest = now.getTime() + MIN_NOTICE_MS
  const days: AvailableDay[] = []

  for (let i = 0; i <= DAYS_AHEAD; i++) {
    // Calendar-day arithmetic on the Toronto date (Date.UTC normalises month overflow).
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + i))
    const dow = day.getUTCDay()
    if (dow === 0 || dow === 6) continue
    const y = day.getUTCFullYear(), m = day.getUTCMonth() + 1, d = day.getUTCDate()

    const times: AvailableDay['times'] = []
    for (let mins = OPEN_HOUR * 60; mins + SLOT_MINUTES <= CLOSE_HOUR * 60; mins += SLOT_MINUTES) {
      const start = torontoToUtc(y, m, d, Math.floor(mins / 60), mins % 60)
      if (start.getTime() < earliest || booked.has(start.getTime())) continue
      times.push({ startsAt: start.toISOString(), label: fmtTime.format(start) })
    }
    if (times.length) days.push({ date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, times })
  }
  return days
}

export function formatMeetingDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: MEETING_TZ, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date(iso))
}

/** e.g. "10:30 a.m. EST" — the zone abbreviation follows daylight saving. */
export function formatMeetingTime(iso: string): string {
  const time = new Intl.DateTimeFormat('en-US', { timeZone: MEETING_TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: MEETING_TZ, timeZoneName: 'short' })
    .formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName')?.value ?? 'ET'
  return `${time} ${zone}`
}
