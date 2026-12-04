"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Briefcase, MoreVertical, Pencil, Plus, QrCode, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { KpiCard } from "@/components/deliveries/kpi-card";
import { DashboardIcons } from "@/components/ui/dashboard-icons";
import { DataTable } from "@/components/deliveries/deliveries-table";
import { TableFilters, type FilterDef } from "@/components/ui/table-filters";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useTableFilters } from "@/hooks/use-table-filters";
import { usePermission } from "@/hooks/use-permission";
import { useProspects, useProspectStats, useUpdateProspect, useDeleteProspect } from "@/hooks/use-prospects";
import { ProspectFormSheet } from "@/components/prospects/prospect-form-sheet";
import { IntroQrDialog } from "@/components/prospects/intro-qr-dialog";
import { fmtProspectDate, fmtMeeting } from "@/lib/prospect-dates";
import {
  PROSPECT_STATUSES, PROSPECT_STATUS_META, type Prospect, type ProspectStatus,
} from "@/types/prospects.types";

function StatusCell({ status }: { status: ProspectStatus }) {
  const m = PROSPECT_STATUS_META[status];
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
      <span className={`h-2 w-2 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

function ActionsCell({ prospect, onEdit }: { prospect: Prospect; onEdit: (p: Prospect) => void }) {
  const canEdit = usePermission("customers.edit");
  const canDelete = usePermission("customers.delete");
  const statusMut = useUpdateProspect(prospect.id);
  const deleteMut = useDeleteProspect();
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function setStatus(next: ProspectStatus) {
    try {
      await statusMut.mutateAsync({ status: next });
      toast.success(`${prospect.company_name} → ${PROSPECT_STATUS_META[next].label}`);
    } catch (err) { toast.error((err as Error).message); }
  }
  async function remove() {
    try {
      await deleteMut.mutateAsync(prospect.id);
      toast.success(`${prospect.company_name} deleted`);
      setDeleteOpen(false);
    } catch (err) { toast.error((err as Error).message); }
  }

  if (!canEdit && !canDelete) return null;
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="outline" className="h-8 w-8 border-card-border bg-transparent hover:border-primary/30 hover:bg-primary/5">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-xl border border-card-border bg-card shadow-lg">
          {canEdit && (
            <DropdownMenuItem className="cursor-pointer gap-2 rounded-lg" onClick={() => onEdit(prospect)}>
              <Pencil className="h-4 w-4" /> Edit
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="cursor-pointer gap-2 rounded-lg">Set status</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="rounded-xl border border-card-border bg-card shadow-lg">
                {PROSPECT_STATUSES.map((s) => (
                  <DropdownMenuItem key={s} className="cursor-pointer gap-2 rounded-lg" disabled={s === prospect.status || statusMut.isPending} onClick={() => setStatus(s)}>
                    <span className={`h-1.5 w-1.5 rounded-full ${PROSPECT_STATUS_META[s].dot}`} />
                    {PROSPECT_STATUS_META[s].label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {canDelete && (
            <DropdownMenuItem className="cursor-pointer gap-2 rounded-lg text-danger focus:text-danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        loading={deleteMut.isPending}
        title="Delete prospect"
        description={<>{prospect.company_name} and its activity history and meetings will be permanently removed. You can add the same company or contact again at any time.</>}
        confirmLabel="Delete"
      />
    </div>
  );
}

const FILTER_DEFAULTS = { search: "", status: "", page: "1" };
const FILTER_DEFS: FilterDef[] = [
  { type: "select", key: "status", label: "Status", options: PROSPECT_STATUSES.map((s) => ({ value: s, label: PROSPECT_STATUS_META[s].label })) },
];

export default function BusinessProspectsPage() {
  const router = useRouter();
  const canCreate = usePermission("customers.create");
  const { filters, setFilter, clearAll, activeCount } = useTableFilters(FILTER_DEFAULTS);
  const page = parseInt(filters.page || "1", 10);

  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebouncedSearch(filters.search), 300);
    return () => clearTimeout(timer.current);
  }, [filters.search]);

  const { data: res, isLoading } = useProspects({
    page, limit: 20, search: debouncedSearch || undefined, status: (filters.status as ProspectStatus) || "",
  });
  const { data: statsRes, isLoading: statsLoading } = useProspectStats();
  const stats = statsRes?.data;
  const rows = res?.data ?? [];
  const total = res?.meta?.total ?? 0;

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Prospect | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const filterChips = useMemo(() => {
    const chips = [];
    if (filters.status) chips.push({
      key: "status", label: "Status",
      value: PROSPECT_STATUS_META[filters.status as ProspectStatus]?.label ?? filters.status,
      onRemove: () => setFilter("status", ""),
    });
    return chips;
  }, [filters.status, setFilter]);

  const columns: ColumnDef<Prospect>[] = useMemo(() => [
    {
      id: "company",
      header: "Company",
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-semibold text-foreground">{row.original.company_name}</p>
          {(row.original.contact_name || row.original.contact_email) && (
            <p className="text-xs text-muted">{[row.original.contact_name, row.original.contact_email].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      ),
    },
    { id: "status", header: "Status", cell: ({ row }) => <StatusCell status={row.original.status} /> },
    {
      id: "meeting",
      header: "Meeting",
      cell: ({ row }) => row.original.next_meeting_at
        ? <span className="text-xs font-medium text-foreground">{fmtMeeting(row.original.next_meeting_at)}</span>
        : <span className="text-xs text-muted">Not booked</span>,
    },
    { id: "last", header: "Last Contacted", cell: ({ row }) => <span className="text-xs text-muted">{fmtProspectDate(row.original.last_contacted_at)}</span> },
    {
      id: "next",
      header: "Next Follow-Up",
      cell: ({ row }) => {
        const d = row.original.next_follow_up_at;
        if (!d) return <span className="text-xs text-muted">—</span>;
        const overdue = new Date(d).getTime() < Date.now() && row.original.follow_up_status !== "done";
        return <span className={`text-xs font-medium ${overdue ? "text-red-600" : "text-muted"}`}>{fmtProspectDate(d)}{overdue && " (overdue)"}</span>;
      },
    },
    {
      id: "assigned",
      header: "Assigned To",
      cell: ({ row }) => {
        const emp = row.original.assigned_employee;
        if (!emp) return <span className="text-xs italic text-muted-light">Unassigned</span>;
        return (
          <div className="flex items-center gap-2">
            <UserAvatar name={emp.full_name} avatarUrl={emp.avatar_url} size="sm" rounded="xl" />
            <span className="text-sm font-medium text-foreground">{emp.full_name ?? "No name"}</span>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => <ActionsCell prospect={row.original} onEdit={(p) => { setEditing(p); setFormOpen(true); }} />,
    },
  ], []);

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Administration</p>
            <h1 className="mt-2 text-4xl font-bold text-foreground">Business Prospects</h1>
            <p className="mt-2 text-sm text-muted">
              Companies you approach before they become registered customers. Kept separate from Corporate Customers.
            </p>
          </div>
          <Button variant="outline" onClick={() => setQrOpen(true)} className="rounded-lg border-card-border">
            <QrCode className="h-4 w-4" /> Introduction QR code
          </Button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard title="Business Prospects" value={stats?.total ?? 0} icon={DashboardIcons.corporateCustomers} chartColor="#C89B3C" isLoading={statsLoading} />
          <KpiCard title="Contacted" value={stats?.contacted ?? 0} icon={DashboardIcons.customerActive} chartColor="#22C55E" isLoading={statsLoading} />
          <KpiCard title="Awaiting Response" value={stats?.awaitingResponse ?? 0} icon={DashboardIcons.pipeline} chartColor="#8B5CF6" isLoading={statsLoading} />
          <KpiCard title="Meetings Booked" value={stats?.meetingsBooked ?? 0} icon={DashboardIcons.quotationAccepted} chartColor="#3B82F6" isLoading={statsLoading} />
        </div>

        <DataTable<Prospect>
          title="Business Prospects List"
          columns={columns}
          data={rows}
          isLoading={isLoading}
          searchValue={filters.search}
          onSearchChange={(v) => setFilter("search", v)}
          onRowClick={(p) => router.push(`/admin/prospects/${p.id}`)}
          searchPlaceholder="Search by company, contact, email…"
          pageSize={20}
          totalCount={total}
          page={page}
          onPageChange={(pg) => setFilter("page", String(pg))}
          filterChips={filterChips}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-4">
              <Briefcase className="h-8 w-8 text-muted-light" />
              <p className="text-sm text-muted">No business prospects yet.</p>
            </div>
          }
          headerActions={
            <div className="flex items-center gap-2">
              {canCreate && (
                <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="rounded-lg bg-primary text-sidebar hover:bg-primary/85">
                  <Plus className="h-4 w-4" /> Add Prospect
                </Button>
              )}
              <TableFilters
                defs={FILTER_DEFS}
                getValue={(key) => filters[key as keyof typeof FILTER_DEFAULTS] ?? ""}
                onChange={(key, val) => setFilter(key as keyof typeof FILTER_DEFAULTS, val)}
                onClearAll={clearAll}
                activeCount={activeCount}
                chips={filterChips}
              />
            </div>
          }
        />
      </div>

      <ProspectFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        prospect={editing}
        onSaved={(id) => { if (!editing) router.push(`/admin/prospects/${id}`); }}
      />
      <IntroQrDialog open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
