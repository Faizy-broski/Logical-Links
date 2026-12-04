"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { usePermission } from "@/hooks/use-permission";
import { useAssignableEmployees } from "@/hooks/use-deliveries";
import {
  useProspect, useUpdateProspect, useDeleteProspect, useAddActivity, useDeleteActivity,
  useAddMeeting, useUpdateMeeting, useDeleteMeeting,
} from "@/hooks/use-prospects";
import { ProspectFormSheet } from "@/components/prospects/prospect-form-sheet";
import {
  ActionButton, Fields, MoreActions, Monogram, Panel, ProfileHeader, Section, SectionAction, StatusDot,
} from "@/components/profile/profile-kit";
import {
  dateInputValue, dateInputToIso, fmtProspectDate, fmtMeeting, etInputToIso, etInputValue,
} from "@/lib/prospect-dates";
import {
  ACTIVITY_LABELS, ACTIVITY_TYPES, MEETING_STATUSES, PROSPECT_STATUSES, PROSPECT_STATUS_META,
  type ActivityType, type MeetingStatus, type ProspectDetail, type ProspectMeeting, type ProspectStatus,
} from "@/types/prospects.types";

const selectCls =
  "h-9 w-full rounded-lg border border-card-border bg-background px-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/10";

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}

/* ─── Activity & communication ────────────────────────────────────────────── */

function ActivitySection({ prospect, canEdit }: { prospect: ProspectDetail; canEdit: boolean }) {
  const addMut = useAddActivity(prospect.id);
  const delMut = useDeleteActivity(prospect.id);
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<ActivityType>("follow_up_email");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState("");

  async function save() {
    try {
      await addMut.mutateAsync({ type, body: body.trim() || undefined, occurredAt: when ? etInputToIso(when) : undefined });
      toast.success("Activity recorded");
      setAdding(false); setBody(""); setWhen("");
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <Section
      title="Activity & communication"
      description="The history of your interactions with this company"
      action={canEdit && !adding && <SectionAction icon={Plus} onClick={() => { setWhen(etInputValue(new Date().toISOString())); setAdding(true); }}>Add activity</SectionAction>}
    >
      {adding && (
        <div className="mb-4 space-y-3 rounded-xl border border-card-border bg-background p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-muted">Type</span>
              <select className={`${selectCls} mt-1`} value={type} onChange={(e) => setType(e.target.value as ActivityType)}>
                {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{ACTIVITY_LABELS[t]}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted">Date and time (Eastern)</span>
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="mt-1 h-9 rounded-lg" />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-muted">Details</span>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className="mt-1 rounded-lg" maxLength={4000} />
          </label>
          <div className="flex justify-end gap-2">
            <ActionButton onClick={() => setAdding(false)}>Cancel</ActionButton>
            <ActionButton variant="primary" onClick={save} disabled={addMut.isPending}>Save</ActionButton>
          </div>
        </div>
      )}

      {prospect.activities.length === 0 ? (
        <p className="text-sm text-muted">No activity recorded yet.</p>
      ) : (
        <ol className="space-y-4">
          {prospect.activities.map((a) => (
            <li key={a.id} className="group flex gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{ACTIVITY_LABELS[a.type]}</p>
                {a.body && <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted">{a.body}</p>}
                <p className="mt-0.5 text-xs text-muted-light">{fmtMeeting(a.occurred_at)}</p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => delMut.mutate(a.id, { onError: (e) => toast.error((e as Error).message) })}
                  aria-label="Delete activity"
                  className="self-start rounded p-1 text-muted opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

/* ─── Meetings ────────────────────────────────────────────────────────────── */

function MeetingRow({ prospectId, meeting, canEdit }: { prospectId: string; meeting: ProspectMeeting; canEdit: boolean }) {
  const updateMut = useUpdateMeeting(prospectId);
  const deleteMut = useDeleteMeeting(prospectId);
  const [editing, setEditing] = useState(false);
  const [startsAt, setStartsAt] = useState(etInputValue(meeting.starts_at));
  const [status, setStatus] = useState<MeetingStatus>(meeting.status);
  const [outcome, setOutcome] = useState(meeting.outcome ?? "");
  const [notes, setNotes] = useState(meeting.notes ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    try {
      await updateMut.mutateAsync({ meetingId: meeting.id, startsAt: etInputToIso(startsAt), status, outcome: outcome.trim() || null, notes: notes.trim() || null });
      toast.success("Meeting updated");
      setEditing(false);
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <li className="rounded-xl border border-card-border bg-background p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{fmtMeeting(meeting.starts_at)}</p>
          <p className="mt-0.5 text-xs capitalize text-muted">
            {meeting.status}{meeting.source === "intro_calendar" ? " · booked through the Private Business Introduction" : ""}
          </p>
        </div>
        {canEdit && !editing && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setEditing(true)} aria-label="Edit meeting" className="rounded p-1.5 text-muted hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete meeting" className="rounded p-1.5 text-muted hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </div>

      {!editing && (meeting.outcome || meeting.notes) && (
        <dl className="mt-3 space-y-2 text-sm">
          {meeting.outcome && <div><dt className="text-xs text-muted">Outcome</dt><dd className="whitespace-pre-wrap text-foreground">{meeting.outcome}</dd></div>}
          {meeting.notes && <div><dt className="text-xs text-muted">Notes</dt><dd className="whitespace-pre-wrap text-foreground">{meeting.notes}</dd></div>}
        </dl>
      )}

      {editing && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-muted">Date and time (Eastern)</span>
              <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="mt-1 h-9 rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">Status</span>
              <select className={`${selectCls} mt-1 capitalize`} value={status} onChange={(e) => setStatus(e.target.value as MeetingStatus)}>
                {MEETING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-muted">Outcome</span>
            <Input value={outcome} onChange={(e) => setOutcome(e.target.value)} className="mt-1 h-9 rounded-lg" maxLength={2000} />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Meeting notes</span>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 rounded-lg" maxLength={4000} />
          </label>
          <div className="flex justify-end gap-2">
            <ActionButton onClick={() => setEditing(false)}>Cancel</ActionButton>
            <ActionButton variant="primary" onClick={save} disabled={updateMut.isPending}>Save</ActionButton>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          try { await deleteMut.mutateAsync(meeting.id); toast.success("Meeting deleted"); setConfirmDelete(false); }
          catch (err) { toast.error((err as Error).message); }
        }}
        loading={deleteMut.isPending}
        title="Delete meeting"
        description="This meeting will be removed and its time slot will open up on the booking calendar again."
        confirmLabel="Delete"
      />
    </li>
  );
}

function MeetingsSection({ prospect, canEdit }: { prospect: ProspectDetail; canEdit: boolean }) {
  const addMut = useAddMeeting(prospect.id);
  const [adding, setAdding] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [notes, setNotes] = useState("");

  async function save() {
    if (!startsAt) return toast.error("Choose a date and time");
    try {
      await addMut.mutateAsync({ startsAt: etInputToIso(startsAt), notes: notes.trim() || undefined });
      toast.success("Meeting scheduled");
      setAdding(false); setStartsAt(""); setNotes("");
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <Section
      title="Meetings"
      description="Meetings booked through the Private Business Introduction appear here automatically"
      action={canEdit && !adding && <SectionAction icon={CalendarClock} onClick={() => setAdding(true)}>Schedule</SectionAction>}
    >
      {adding && (
        <div className="mb-4 space-y-3 rounded-xl border border-card-border bg-background p-4">
          <label className="block">
            <span className="text-xs text-muted">Date and time (Eastern)</span>
            <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="mt-1 h-9 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Notes</span>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 rounded-lg" maxLength={4000} />
          </label>
          <div className="flex justify-end gap-2">
            <ActionButton onClick={() => setAdding(false)}>Cancel</ActionButton>
            <ActionButton variant="primary" onClick={save} disabled={addMut.isPending}>Schedule meeting</ActionButton>
          </div>
        </div>
      )}
      {prospect.meetings.length === 0 ? (
        <p className="text-sm text-muted">No meetings yet.</p>
      ) : (
        <ul className="space-y-3">
          {prospect.meetings.map((m) => <MeetingRow key={m.id} prospectId={prospect.id} meeting={m} canEdit={canEdit} />)}
        </ul>
      )}
    </Section>
  );
}

/* ─── Follow-ups & next steps ─────────────────────────────────────────────── */

function FollowUpSection({ prospect, canEdit }: { prospect: ProspectDetail; canEdit: boolean }) {
  const updateMut = useUpdateProspect(prospect.id);
  const [editing, setEditing] = useState(false);
  const [next, setNext] = useState("");
  const [reason, setReason] = useState("");
  const [fStatus, setFStatus] = useState<"pending" | "done">("pending");
  const [notes, setNotes] = useState("");
  const [assigned, setAssigned] = useState("");

  const { data: employeesRes, isLoading: employeesLoading } = useAssignableEmployees({ enabled: editing });
  const employeeOptions = (employeesRes?.data ?? []).map((e) => ({
    value: e.id,
    label: e.full_name ?? "Unnamed employee",
    description: e.admin_role ? e.admin_role.replace(/_/g, " ") : undefined,
    icon: <UserAvatar name={e.full_name} avatarUrl={e.avatar_url} size="xs" rounded="lg" />,
  }));

  function start() {
    setNext(dateInputValue(prospect.next_follow_up_at));
    setReason(prospect.follow_up_reason ?? "");
    setFStatus(prospect.follow_up_status);
    setNotes(prospect.follow_up_notes ?? "");
    setAssigned(prospect.assigned_employee_id ?? "");
    setEditing(true);
  }

  async function save() {
    try {
      await updateMut.mutateAsync({
        nextFollowUpAt: dateInputToIso(next), followUpReason: reason.trim() || null, followUpStatus: fStatus,
        followUpNotes: notes.trim() || null, assignedEmployeeId: assigned || null,
      });
      toast.success("Follow-up updated");
      setEditing(false);
    } catch (err) { toast.error((err as Error).message); }
  }

  const overdue = !!prospect.next_follow_up_at && new Date(prospect.next_follow_up_at).getTime() < Date.now() && prospect.follow_up_status !== "done";
  const emp = prospect.assigned_employee;

  return (
    <Section
      title="Follow-ups & next steps"
      description="Internal only"
      action={canEdit && !editing && <SectionAction icon={Pencil} onClick={start}>Edit</SectionAction>}
    >
      {editing ? (
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs text-muted">Next follow-up date</span>
            <Input type="date" value={next} onChange={(e) => setNext(e.target.value)} className="mt-1 h-9 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Follow-up reason</span>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-9 rounded-lg" maxLength={300} />
          </label>
          <div>
            <span className="text-xs text-muted">Assigned team member</span>
            <div className="mt-1">
              <SearchableSelect
                value={assigned}
                onValueChange={setAssigned}
                options={employeeOptions}
                placeholder="Unassigned"
                searchPlaceholder="Search employees…"
                emptyText={employeesLoading ? "Loading employees…" : "No active employees"}
              />
            </div>
          </div>
          <label className="block">
            <span className="text-xs text-muted">Follow-up status</span>
            <select className={`${selectCls} mt-1`} value={fStatus} onChange={(e) => setFStatus(e.target.value as "pending" | "done")}>
              <option value="pending">Pending</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-muted">Notes on the next action</span>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 rounded-lg" maxLength={2000} />
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton onClick={() => setEditing(false)}>Cancel</ActionButton>
            <ActionButton variant="primary" onClick={save} disabled={updateMut.isPending}>Save</ActionButton>
          </div>
        </div>
      ) : (
        <Fields
          columns={1}
          items={[
            {
              label: "Next follow-up date",
              value: prospect.next_follow_up_at
                ? <span className={overdue ? "font-medium text-red-600" : undefined}>{fmtProspectDate(prospect.next_follow_up_at)}{overdue ? " · overdue" : ""}</span>
                : null,
            },
            { label: "Follow-up reason", value: prospect.follow_up_reason },
            {
              label: "Assigned team member",
              value: emp ? (
                <span className="inline-flex items-center gap-2">
                  <UserAvatar name={emp.full_name} avatarUrl={emp.avatar_url} size="xs" rounded="full" />
                  {emp.full_name ?? "No name"}
                </span>
              ) : null,
            },
            { label: "Follow-up status", value: <span className="capitalize">{prospect.follow_up_status}</span> },
            { label: "Notes on the next action", value: prospect.follow_up_notes },
          ]}
        />
      )}
    </Section>
  );
}

/* ─── Page ────────────────────────────────────────────────────────────────── */

export default function ProspectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const canEdit = usePermission("customers.edit");
  const canDelete = usePermission("customers.delete");
  const { data: res, isLoading, isError } = useProspect(id);
  const statusMut = useUpdateProspect(id);
  const deleteMut = useDeleteProspect();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) return <div className="mx-auto h-64 w-full max-w-6xl animate-pulse rounded-2xl bg-card-border" />;
  if (isError || !res?.data) {
    return (
      <div className="mx-auto max-w-6xl py-16 text-center text-sm text-muted">
        This prospect could not be found. It may have been deleted.{" "}
        <button className="text-primary underline" onClick={() => router.push("/admin/prospects")}>Back to prospects</button>
      </div>
    );
  }
  const p = res.data;
  const meta = PROSPECT_STATUS_META[p.status];

  async function setStatus(next: ProspectStatus) {
    try { await statusMut.mutateAsync({ status: next }); toast.success(`Status: ${PROSPECT_STATUS_META[next].label}`); }
    catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-12">
      <ProfileHeader
        backHref="/admin/prospects"
        backLabel="Business prospects"
        media={<Monogram name={p.company_name} />}
        title={p.company_name}
        meta={[
          <StatusDot key="s" label={meta.label} dotClass={meta.dot} />,
          p.industry,
          p.source === "intro_meeting" ? "Booked via introduction" : null,
          `Added ${fmtProspectDate(p.created_at)}`,
        ]}
        actions={
          <>
            {canEdit && (
              <select
                aria-label="Status"
                value={p.status}
                onChange={(e) => setStatus(e.target.value as ProspectStatus)}
                disabled={statusMut.isPending}
                className="h-8 rounded-md border border-card-border bg-card px-2 text-[13px] font-medium text-foreground"
              >
                {PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{PROSPECT_STATUS_META[s].label}</option>)}
              </select>
            )}
            {canEdit && <ActionButton icon={Pencil} variant="primary" onClick={() => setEditOpen(true)}>Edit profile</ActionButton>}
            {canDelete && <MoreActions actions={[{ label: "Delete prospect", icon: Trash2, onClick: () => setDeleteOpen(true), danger: true }]} />}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <Section title="Primary contact" action={canEdit && <SectionAction icon={Pencil} onClick={() => setEditOpen(true)}>Edit</SectionAction>}>
            <Fields items={[
              { label: "Contact name", value: p.contact_name },
              { label: "Position", value: p.position },
              { label: "Email", value: p.contact_email, href: p.contact_email ? `mailto:${p.contact_email}` : undefined },
              { label: "Phone", value: p.contact_phone, href: p.contact_phone ? `tel:${p.contact_phone.replace(/\s+/g, "")}` : undefined },
            ]} />
          </Section>
          <Section title="Company details" action={canEdit && <SectionAction icon={Pencil} onClick={() => setEditOpen(true)}>Edit</SectionAction>}>
            <Fields items={[
              { label: "Company name", value: p.company_name },
              { label: "Industry", value: p.industry },
              { label: "Website", value: p.website, href: p.website ? (p.website.startsWith("http") ? p.website : `https://${p.website}`) : undefined },
              { label: "Services of interest", value: p.services_of_interest.length ? p.services_of_interest.join(", ") : null },
              { label: "Address", value: p.address, wide: true },
            ]} />
          </Section>
          <ActivitySection prospect={p} canEdit={canEdit} />
          <MeetingsSection prospect={p} canEdit={canEdit} />
        </Panel>

        <Panel>
          <Section title="Contact summary">
            <Fields columns={1} items={[
              { label: "Last contacted", value: p.last_contacted_at ? fmtProspectDate(p.last_contacted_at) : null },
              { label: "Next meeting", value: p.meetings.find((m) => m.status === "scheduled" && new Date(m.starts_at) > new Date())?.starts_at ? fmtMeeting(p.meetings.filter((m) => m.status === "scheduled" && new Date(m.starts_at) > new Date()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0].starts_at) : "Not booked" },
            ]} />
          </Section>
          <FollowUpSection prospect={p} canEdit={canEdit} />
        </Panel>
      </div>

      <ProspectFormSheet open={editOpen} onClose={() => setEditOpen(false)} prospect={p} />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try { await deleteMut.mutateAsync(p.id); toast.success(`${p.company_name} deleted`); router.push("/admin/prospects"); }
          catch (err) { toast.error((err as Error).message); }
        }}
        loading={deleteMut.isPending}
        title="Delete prospect"
        description={<>{p.company_name} and its activity history and meetings will be permanently removed. You can add the same company or contact again at any time.</>}
        confirmLabel="Delete"
      />
    </div>
  );
}
