import { renderEmail, type RenderedEmail } from './layout'

type MeetingEmail = {
  fullName:     string
  organization: string
  position:     string
  email:        string
  phone:        string
  services:     string[]
  date:         string
  time:         string
}

// To Logical Links when a prospect books through the Private Business Introduction.
export function prospectMeetingNotificationEmail(m: MeetingEmail): RenderedEmail {
  return renderEmail({
    subject: 'New Meeting Scheduled – Private Business Introduction',
    heading: 'New Meeting Scheduled – Private Business Introduction',
    paragraphs: ['A new meeting has been scheduled through the Logical Links website.'],
    details: [
      ['Name', m.fullName],
      ['Organization', m.organization],
      ['Position', m.position],
      ['Business Email', m.email],
      ['Telephone', m.phone],
      ['Services of interest', m.services.join(', ')],
      ['Meeting Date', m.date],
      ['Meeting Time', m.time],
    ],
    footnotes: ['Please review the meeting details and add the appointment to the company calendar.'],
    signOff: ['Logical Links Website'],
  })
}

// To the visitor.
export function prospectMeetingConfirmationEmail(m: Pick<MeetingEmail, 'fullName' | 'date' | 'time'>, contactEmail: string): RenderedEmail {
  return renderEmail({
    subject: 'Your Meeting with Logical Links is Confirmed.',
    heading: 'Your Meeting with Logical Links is Confirmed.',
    paragraphs: [
      `Hello ${m.fullName},`,
      'Thank you for scheduling a meeting with Logical Links Corp.',
      "Your meeting has been successfully booked. We look forward to learning more about your organization's logistics requirements and discussing how Logical Links may support your operations.",
    ],
    details: [
      ['Date', m.date],
      ['Time', m.time],
    ],
    footnotes: [
      `If you need to make any changes to your appointment, please contact us at ${contactEmail}.`,
      'Thank you for your interest in Logical Links Corp.',
    ],
    signOff: ['Logical Links Corp.', 'Logistics and Freight Brokerage Solutions'],
  })
}
