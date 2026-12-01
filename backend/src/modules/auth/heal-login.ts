import { supabase } from '../../services/supabase.service'
import { logger } from '../../lib/logger'

// Pipeline stages that grant portal access (mirrors PORTAL_ACCESS_STATUSES).
const ACCESS_STAGES = ['onboarding', 'active']

/**
 * Called when a correct password belongs to a "deactivated" login. The admin
 * dashboard may nevertheless show this customer as Onboarding / Active:
 *   1. the login's own account is live, but the login was left switched off, or
 *   2. the admin re-created the company with the same contact email, and the
 *      new account has no login of its own — the email still belongs to the old one.
 * In both cases the login is switched back on and attached to the live account.
 * Returns true when it was repaired. Staff logins are never touched.
 */
export async function healCorporateLogin(userId: string, email: string): Promise<boolean> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, company_role, account_id')
    .eq('id', userId)
    .maybeSingle()
  if (!profile || profile.role === 'admin') return false

  const live = () => supabase
    .from('accounts')
    .select('account_id')
    .is('deleted_at', null)
    .is('rejected_at', null)
    .in('pipeline_status', ACCESS_STAGES)

  let accountId: string | null = null

  // Case 1 — the company's own primary login. Team members are not re-enabled.
  if (profile.account_id && profile.company_role === 'company_admin') {
    const { data } = await live().eq('account_id', profile.account_id).maybeSingle()
    accountId = (data?.account_id as string | undefined) ?? null
  }

  // Case 2 — a live account lists this email as its contact and has no login yet.
  if (!accountId) {
    const pattern = email.trim().replace(/[\\%_]/g, '\\$&')
    const { data: candidates } = await live().ilike('contact_email', pattern)
    for (const c of candidates ?? []) {
      const { data: other } = await supabase
        .from('profiles')
        .select('id')
        .eq('account_id', c.account_id as string)
        .eq('company_role', 'company_admin')
        .neq('id', userId)
        .limit(1)
        .maybeSingle()
      if (!other) { accountId = c.account_id as string; break }
    }
  }
  if (!accountId) return false

  const { error } = await supabase
    .from('profiles')
    .update({
      role: 'corporate',
      company_role: 'company_admin',
      account_id: accountId,
      is_active: true,
      is_approved: true,
      deleted_at: null,
      signup_completed: true,
    })
    .eq('id', userId)
  if (error) {
    logger.error('Failed to repair deactivated corporate login', { userId, error: error.message })
    return false
  }
  logger.info('Repaired deactivated login for a live corporate account', { userId, accountId })
  return true
}
