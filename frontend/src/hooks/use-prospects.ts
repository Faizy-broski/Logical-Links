import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse, type PaginatedResponse } from "@/lib/api";
import type {
  Prospect, ProspectDetail, ProspectStats, ProspectInput, ProspectStatus, ActivityType, MeetingStatus,
} from "@/types/prospects.types";

const KEYS = {
  all:    ["prospects"] as const,
  list:   (q: object) => ["prospects", "list", q] as const,
  stats:  ["prospects", "stats"] as const,
  detail: (id: string) => ["prospects", "detail", id] as const,
};

export function useProspects(query: { page?: number; limit?: number; search?: string; status?: ProspectStatus | "" }) {
  const params = new URLSearchParams();
  if (query.page)   params.set("page", String(query.page));
  if (query.limit)  params.set("limit", String(query.limit));
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  return useQuery({
    queryKey: KEYS.list(query),
    queryFn: () => api.get<PaginatedResponse<Prospect>>(`/api/v1/prospects?${params}`),
    staleTime: 30_000,
  });
}

export function useProspectStats() {
  return useQuery({
    queryKey: KEYS.stats,
    queryFn: () => api.get<ApiResponse<ProspectStats>>("/api/v1/prospects/stats"),
    staleTime: 30_000,
  });
}

export function useProspect(id: string) {
  return useQuery({
    queryKey: KEYS.detail(id),
    queryFn: () => api.get<ApiResponse<ProspectDetail>>(`/api/v1/prospects/${id}`),
    enabled: !!id,
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEYS.all });
}

export function useCreateProspect() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (dto: ProspectInput) => api.post<ApiResponse<ProspectDetail>>("/api/v1/prospects", dto),
    onSuccess: invalidate,
  });
}

export function useUpdateProspect(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (dto: ProspectInput) => api.patch<ApiResponse<ProspectDetail>>(`/api/v1/prospects/${id}`, dto),
    onSuccess: invalidate,
  });
}

export function useDeleteProspect() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/prospects/${id}`),
    onSuccess: invalidate,
  });
}

export function useAddActivity(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (dto: { type: ActivityType; body?: string; occurredAt?: string }) =>
      api.post(`/api/v1/prospects/${id}/activities`, dto),
    onSuccess: invalidate,
  });
}

export function useDeleteActivity(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (activityId: string) => api.delete(`/api/v1/prospects/${id}/activities/${activityId}`),
    onSuccess: invalidate,
  });
}

export function useAddMeeting(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (dto: { startsAt: string; notes?: string }) => api.post(`/api/v1/prospects/${id}/meetings`, dto),
    onSuccess: invalidate,
  });
}

export function useUpdateMeeting(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ meetingId, ...dto }: { meetingId: string; startsAt?: string; status?: MeetingStatus; outcome?: string | null; notes?: string | null }) =>
      api.patch(`/api/v1/prospects/${id}/meetings/${meetingId}`, dto),
    onSuccess: invalidate,
  });
}

export function useDeleteMeeting(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (meetingId: string) => api.delete(`/api/v1/prospects/${id}/meetings/${meetingId}`),
    onSuccess: invalidate,
  });
}
