import { supabase } from '../../services/supabase.service'
import { AppError } from '../../lib/errors'

export type TaxSettings = {
  enabled:            boolean
  ratePercent:        number
  registrationNumber: string
  /** Fraction to apply right now (0 while HST is switched off). */
  rate:               number
}

// Never blocks pricing: if the rows are missing (migration not run) tax is off.
export async function getTaxSettings(): Promise<TaxSettings> {
  const { data } = await supabase
    .from('pricing_settings')
    .select('key, value, text_value')
    .in('key', ['hst_enabled', 'hst_rate', 'hst_number'])
  const rows = new Map((data ?? []).map((r) => [r.key as string, r]))
  const enabled = Number(rows.get('hst_enabled')?.value ?? 0) === 1
  const ratePercent = Number(rows.get('hst_rate')?.value ?? 13)
  return {
    enabled,
    ratePercent,
    registrationNumber: (rows.get('hst_number')?.text_value as string | null) ?? '',
    rate: enabled ? ratePercent / 100 : 0,
  }
}

export async function updateTaxSettings(dto: { enabled: boolean; ratePercent: number; registrationNumber: string }) {
  const updates = [
    { key: 'hst_enabled', patch: { value: dto.enabled ? 1 : 0 } },
    { key: 'hst_rate',    patch: { value: dto.ratePercent } },
    { key: 'hst_number',  patch: { text_value: dto.registrationNumber.trim() } },
  ]
  for (const u of updates) {
    const { error } = await supabase.from('pricing_settings').update(u.patch).eq('key', u.key)
    if (error) throw AppError.internal('Failed to save tax settings', error)
  }
  return getTaxSettings()
}
