import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "@/lib/api";
import type { CalculatePriceDto, PriceBreakdown, WeightRate } from "@/types/api.types";

const KEYS = { weightRate: ["pricing", "weight-rate"] as const };

export function useCalculatePrice() {
  return useMutation({
    mutationFn: (dto: CalculatePriceDto) =>
      api.post<ApiResponse<PriceBreakdown>>("/api/v1/pricing/calculate", dto),
  });
}

export function useWeightRate(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: KEYS.weightRate,
    queryFn:  () => api.get<ApiResponse<WeightRate>>("/api/v1/pricing/weight-rate"),
    enabled:  options?.enabled ?? true,
    staleTime: 60_000,
  });
}

export function useUpdateWeightRate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value: number) =>
      api.patch<ApiResponse<WeightRate>>("/api/v1/pricing/weight-rate", { value }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.weightRate }),
  });
}

export type TaxSettings = { enabled: boolean; ratePercent: number; registrationNumber: string; rate: number };

export function useTaxSettings() {
  return useQuery({
    queryKey: ["pricing", "tax"],
    queryFn:  () => api.get<ApiResponse<TaxSettings>>("/api/v1/pricing/tax"),
    staleTime: 60_000,
  });
}

export function useUpdateTaxSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: { enabled: boolean; ratePercent: number; registrationNumber: string }) =>
      api.patch<ApiResponse<TaxSettings>>("/api/v1/pricing/tax", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pricing", "tax"] }),
  });
}

type Point = { lat: number; lng: number } | null;

// Driving distance from the server - the same figure the price and charge use.
export function useDrivingDistance(origin: Point, destination: Point): number | null {
  const { data } = useQuery({
    queryKey: ["pricing", "distance", origin?.lat, origin?.lng, destination?.lat, destination?.lng],
    queryFn:  () => api.post<ApiResponse<{ distanceKm: number }>>("/api/v1/pricing/distance", {
      originLat: origin!.lat, originLng: origin!.lng,
      destinationLat: destination!.lat, destinationLng: destination!.lng,
    }),
    enabled:  !!origin && !!destination,
    staleTime: 5 * 60_000,
  });
  return origin && destination ? data?.data.distanceKm ?? null : null;
}

