import { LoaderCircle, Search, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { TextField } from '../components/forms/TextField'
import { AdminOnly } from '../components/staff/AdminOnly'
import { buttonClass } from '../components/ui/buttonStyles'
import { listManagedUsers, setAccountActive, type ManagedUser } from '../lib/admin'
import type { UserRole } from '../lib/auth'
import { formatDate, formatNumber } from '../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY } from '../lib/formErrors'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'

const ROLE_FILTERS = ['staff', 'District Admin', 'Municipality Staff', 'Registered User', 'Superadmin', 'all'] as const
type RoleFilter = (typeof ROLE_FILTERS)[number]

function matchesRole(role: UserRole, filter: RoleFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'staff') return role === 'District Admin' || role === 'Municipality Staff'
  return role === filter
}

/** Admins' list of the accounts they manage, where they suspend and reactivate them. */
export function StaffAccountsPage() {
  return (
    <AdminOnly>
      <AccountsView />
    </AdminOnly>
  )
}

function AccountsView() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const superadmin = user?.role === 'Superadmin'
  const accounts = useAsync((signal) => listManagedUsers(signal), [])
  // Changes made on this page, so the list updates without loading it again.
  const [changed, setChanged] = useState<Record<number, boolean>>({})
  const [role, setRole] = useState<RoleFilter>('staff')
  const [status, setStatus] = useState<'' | 'active' | 'suspended'>('')
  const [search, setSearch] = useState('')

  const isActive = (account: ManagedUser) => changed[account.id] ?? account.is_active
  const term = search.trim().toLowerCase()
  const shown = accounts.status === 'success'
    ? accounts.data.filter((account) =>
      (!superadmin || matchesRole(account.role_name, role))
      && (!status || isActive(account) === (status === 'active'))
      && (!term || [account.full_name, account.username, account.email].some((value) => value.toLowerCase().includes(term))))
    : []

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex max-w-2xl flex-col gap-gutter-sm">
          <h1 className="text-headline-lg text-balance text-teal">{t('accounts.title')}</h1>
          <p className="text-body-md text-pretty text-muted">{superadmin ? t('accounts.descriptionSuperadmin') : t('accounts.descriptionDistrict')}</p>
        </div>
        {superadmin && (
          <Link to="/staff/accounts/new" className={`${buttonClass()} self-start sm:self-auto`}>
            <UserPlus size={18} aria-hidden="true" />
            {t('accounts.create')}
          </Link>
        )}
      </div>

      <section aria-label={t('accounts.filtersLabel')} className={`grid grid-cols-1 gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg ${superadmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <TextField
          label={t('accounts.search')}
          name="search"
          type="search"
          autoComplete="off"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          trailing={<Search size={18} aria-hidden="true" className="mr-2 text-muted" />}
        />
        {superadmin && (
          <SelectField label={t('accounts.role')} name="role" value={role} onChange={(event) => setRole(event.target.value as RoleFilter)}>
            {ROLE_FILTERS.map((option) => (
              <option key={option} value={option}>{t(`accounts.roleFilters.${option}`)}</option>
            ))}
          </SelectField>
        )}
        <SelectField label={t('accounts.status')} name="status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          <option value="">{t('accounts.anyStatus')}</option>
          <option value="active">{t('accounts.active')}</option>
          <option value="suspended">{t('accounts.suspended')}</option>
        </SelectField>
      </section>

      <section aria-labelledby="accounts-results" aria-busy={accounts.status === 'loading'} className="flex flex-col gap-gutter-md">
        <h2 id="accounts-results" aria-live="polite" className="text-title-lg text-ink">
          {accounts.status === 'success'
            ? t('accounts.count', { count: shown.length, number: formatNumber(shown.length, language) })
            : <span className="text-muted">{t('home.finder.loading')}</span>}
        </h2>

        {accounts.status === 'error' && <ErrorMessage size="md">{t('accounts.error')}</ErrorMessage>}

        {accounts.status === 'success' && shown.length === 0 && (
          <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">
            {accounts.data.length === 0 ? t('accounts.none') : t('accounts.noMatch')}
          </p>
        )}

        {shown.length > 0 && (
          <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {shown.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                active={isActive(account)}
                own={account.id === user?.id}
                onChange={(active) => setChanged((current) => ({ ...current, [account.id]: active }))}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function AccountRow({ account, active, own, onChange }: {
  account: ManagedUser
  active: boolean
  /** The signed-in user's own account, which they cannot suspend. */
  own: boolean
  onChange: (active: boolean) => void
}) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const [mode, setMode] = useState<'view' | 'confirm' | 'saving'>('view')
  const [error, setError] = useState<string | null>(null)
  const place = [account.municipality_name, account.district_name].filter(Boolean).join(', ')

  async function confirm() {
    setMode('saving')
    setError(null)
    try {
      await setAccountActive(account.id, !active)
      onChange(!active)
      setMode('view')
    } catch (failure) {
      const found = errorsFromRequest(failure, t)
      setError(found[FORM_ERROR_KEY] ?? Object.values(found)[0])
      setMode('confirm')
    }
  }

  return (
    <li className="flex flex-col gap-gutter-sm border-b border-line px-gutter-md py-gutter-md last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:px-gutter-lg">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1">
          <span className="text-title-md text-ink">{account.full_name || account.username}</span>
          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-label-sm font-semibold text-ink">{t(`staff.roles.${account.role_name}`)}</span>
          {active
            ? <span className="rounded-full bg-leaf-tint px-2.5 py-0.5 text-label-sm font-semibold text-leaf">{t('accounts.active')}</span>
            : <span className="rounded-full bg-wine-tint px-2.5 py-0.5 text-label-sm font-semibold text-wine">{t('accounts.suspended')}</span>}
          {own && <span className="text-label-sm text-muted">{t('accounts.you')}</span>}
        </span>
        <span className="flex flex-wrap gap-x-gutter-lg gap-y-0.5 text-label-sm text-muted">
          <span>{account.username}</span>
          <span className="break-all">{account.email}</span>
          {place && <span>{place}</span>}
          <span>{t('accounts.joined', { date: formatDate(account.date_joined, { calendar, language }) })}</span>
        </span>
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </div>

      {!own && (
        <div className="flex shrink-0 flex-wrap items-center gap-gutter-sm">
          {mode === 'view' && (
            <button type="button" onClick={() => setMode('confirm')} className={buttonClass('secondary', 'sm')}>
              {active ? t('accounts.suspend') : t('accounts.reactivate')}
            </button>
          )}
          {mode !== 'view' && (
            <>
              <span className="text-label-sm text-ink">
                {active ? t('accounts.confirmSuspend', { name: account.full_name || account.username }) : t('accounts.confirmReactivate', { name: account.full_name || account.username })}
              </span>
              <button type="button" onClick={confirm} disabled={mode === 'saving'} className={buttonClass('primary', 'sm')}>
                {mode === 'saving' && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
                {active ? t('accounts.suspendYes') : t('accounts.reactivateYes')}
              </button>
              <button type="button" onClick={() => { setMode('view'); setError(null) }} disabled={mode === 'saving'} className={buttonClass('secondary', 'sm')}>
                {t('actions.comments.cancel')}
              </button>
            </>
          )}
        </div>
      )}
    </li>
  )
}
