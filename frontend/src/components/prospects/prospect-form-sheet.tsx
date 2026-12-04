"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Briefcase } from "lucide-react";

import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAssignableEmployees } from "@/hooks/use-deliveries";
import { useCreateProspect, useUpdateProspect } from "@/hooks/use-prospects";
import { PROSPECT_STATUSES, PROSPECT_STATUS_META, type Prospect, type ProspectStatus } from "@/types/prospects.types";
import { dateInputValue, dateInputToIso } from "@/lib/prospect-dates";

const EMPTY = {
  companyName: "", contactName: "", contactEmail: "", contactPhone: "", position: "", website: "",
  industry: "", address: "", lastContactedAt: "", nextFollowUpAt: "", assignedEmployeeId: "",
};

type Props = {
  open: boolean;
  onClose: () => void;
  /** When set, the sheet edits this prospect; otherwise it adds a new one. */
  prospect?: Prospect | null;
  onSaved?: (id: string) => void;
};

export function ProspectFormSheet({ open, onClose, prospect, onSaved }: Props) {
  const editing = !!prospect;
  const createMut = useCreateProspect();
  const updateMut = useUpdateProspect(prospect?.id ?? "");
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState<ProspectStatus>("new_prospect");

  const { data: employeesRes, isLoading: employeesLoading } = useAssignableEmployees({ enabled: open });
  const employeeOptions = (employeesRes?.data ?? []).map((e) => ({
    value: e.id,
    label: e.full_name ?? "Unnamed employee",
    description: e.admin_role ? e.admin_role.replace(/_/g, " ") : undefined,
    icon: <UserAvatar name={e.full_name} avatarUrl={e.avatar_url} size="xs" rounded="lg" />,
  }));

  useEffect(() => {
    if (!open) return;
    if (prospect) {
      setForm({
        companyName: prospect.company_name, contactName: prospect.contact_name ?? "", contactEmail: prospect.contact_email ?? "",
        contactPhone: prospect.contact_phone ?? "", position: prospect.position ?? "", website: prospect.website ?? "",
        industry: prospect.industry ?? "", address: prospect.address ?? "",
        lastContactedAt: dateInputValue(prospect.last_contacted_at), nextFollowUpAt: dateInputValue(prospect.next_follow_up_at),
        assignedEmployeeId: prospect.assigned_employee_id ?? "",
      });
      setStatus(prospect.status);
    } else {
      setForm(EMPTY);
      setStatus("new_prospect");
    }
  }, [open, prospect]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pending = createMut.isPending || updateMut.isPending;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.companyName.trim()) return toast.error("Company name is required");
    const dto = {
      companyName: form.companyName.trim(),
      contactName: form.contactName.trim() || null,
      contactEmail: form.contactEmail.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      position: form.position.trim() || null,
      website: form.website.trim() || null,
      industry: form.industry.trim() || null,
      address: form.address.trim() || null,
      status,
      lastContactedAt: dateInputToIso(form.lastContactedAt),
      nextFollowUpAt: dateInputToIso(form.nextFollowUpAt),
      assignedEmployeeId: form.assignedEmployeeId || null,
    };
    try {
      const res = editing ? await updateMut.mutateAsync(dto) : await createMut.mutateAsync(dto);
      toast.success(editing ? "Prospect updated" : `${dto.companyName} added`);
      onSaved?.(res.data.id);
      onClose();
    } catch (err) {
      toast.error((err as Error).message ?? "Could not save the prospect");
    }
  }

  return (
    <Sheet open={open} onClose={onClose} size="lg">
      <form onSubmit={submit} className="flex h-full flex-col">
        <div className="shrink-0 border-b border-card-border px-6 py-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
            <Briefcase className="h-4 w-4 text-muted" />
            {editing ? "Edit prospect" : "Add business prospect"}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Prospects stay separate from Corporate Customers. The same company or contact can be added again at any time.
          </p>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="space-y-1.5">
            <Label htmlFor="pr-company">Company name *</Label>
            <Input id="pr-company" value={form.companyName} onChange={set("companyName")} className="rounded-lg" autoFocus required maxLength={200} />
          </div>

          <div className="space-y-1.5">
            <Label>Status</Label>
            <div className="flex flex-wrap gap-2">
              {PROSPECT_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    s === status ? "border-primary/40 bg-primary/10 text-foreground" : "border-card-border bg-card text-muted hover:text-foreground"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${PROSPECT_STATUS_META[s].dot}`} />
                  {PROSPECT_STATUS_META[s].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pr-contact">Contact name</Label>
              <Input id="pr-contact" value={form.contactName} onChange={set("contactName")} className="rounded-lg" maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-position">Position</Label>
              <Input id="pr-position" value={form.position} onChange={set("position")} className="rounded-lg" maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-email">Email</Label>
              <Input id="pr-email" type="email" value={form.contactEmail} onChange={set("contactEmail")} className="rounded-lg" maxLength={320} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-phone">Phone</Label>
              <Input id="pr-phone" value={form.contactPhone} onChange={set("contactPhone")} className="rounded-lg" maxLength={50} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-industry">Industry / organization type</Label>
              <Input id="pr-industry" value={form.industry} onChange={set("industry")} className="rounded-lg" placeholder="e.g. Healthcare" maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-website">Website</Label>
              <Input id="pr-website" value={form.website} onChange={set("website")} className="rounded-lg" placeholder="https://" maxLength={300} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pr-address">Address</Label>
            <Input id="pr-address" value={form.address} onChange={set("address")} className="rounded-lg" maxLength={400} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pr-last">Last contacted</Label>
              <Input id="pr-last" type="date" value={form.lastContactedAt} onChange={set("lastContactedAt")} className="rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-next">Next follow-up</Label>
              <Input id="pr-next" type="date" value={form.nextFollowUpAt} onChange={set("nextFollowUpAt")} className="rounded-lg" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Assigned to</Label>
            <SearchableSelect
              value={form.assignedEmployeeId}
              onValueChange={(v) => setForm((f) => ({ ...f, assignedEmployeeId: v }))}
              options={employeeOptions}
              placeholder="Unassigned"
              searchPlaceholder="Search employees…"
              emptyText={employeesLoading ? "Loading employees…" : "No active employees"}
            />
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-card-border px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} className="rounded-lg">Cancel</Button>
          <Button type="submit" disabled={pending} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">
            {pending ? "Saving…" : editing ? "Save changes" : "Add prospect"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
