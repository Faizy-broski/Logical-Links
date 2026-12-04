export const PROSPECT_STATUSES = ["new_prospect", "email_sent", "follow_up", "meeting_scheduled", "not_interested"] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export const PROSPECT_STATUS_META: Record<ProspectStatus, { label: string; dot: string }> = {
  new_prospect:      { label: "New Prospect",      dot: "bg-slate-400" },
  email_sent:        { label: "Email Sent",        dot: "bg-blue-500" },
  follow_up:         { label: "Follow-up",         dot: "bg-amber-500" },
  meeting_scheduled: { label: "Meeting Scheduled", dot: "bg-emerald-500" },
  not_interested:    { label: "Not Interested",    dot: "bg-red-400" },
};

export const ACTIVITY_TYPES = ["intro_email", "follow_up_email", "phone_call", "response", "note"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  intro_email: "Introductory email sent",
  follow_up_email: "Follow-up email",
  phone_call: "Phone conversation",
  response: "Response received",
  note: "Internal note",
};

export const MEETING_STATUSES = ["scheduled", "completed", "cancelled", "rescheduled"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export type ProspectActivity = {
  id: string; prospect_id: string; type: ActivityType; body: string | null; occurred_at: string; created_at: string;
};

export type ProspectMeeting = {
  id: string; prospect_id: string; starts_at: string; duration_min: number; status: MeetingStatus;
  outcome: string | null; notes: string | null; source: "manual" | "intro_calendar";
};

export type AssignedEmployee = { id: string; full_name: string | null; avatar_url: string | null };

export type Prospect = {
  id: string;
  company_name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  position: string | null;
  website: string | null;
  industry: string | null;
  address: string | null;
  status: ProspectStatus;
  source: "manual" | "intro_meeting";
  services_of_interest: string[];
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  follow_up_reason: string | null;
  follow_up_status: "pending" | "done";
  follow_up_notes: string | null;
  assigned_employee_id: string | null;
  assigned_employee: AssignedEmployee | null;
  created_at: string;
  next_meeting_at?: string | null;
};

export type ProspectDetail = Prospect & { activities: ProspectActivity[]; meetings: ProspectMeeting[] };

export type ProspectStats = { total: number; contacted: number; awaitingResponse: number; meetingsBooked: number };

export type ProspectInput = Partial<{
  companyName: string; contactName: string | null; contactEmail: string | null; contactPhone: string | null;
  position: string | null; website: string | null; industry: string | null; address: string | null;
  status: ProspectStatus; lastContactedAt: string | null; nextFollowUpAt: string | null;
  assignedEmployeeId: string | null; followUpReason: string | null; followUpStatus: "pending" | "done";
  followUpNotes: string | null;
}>;
