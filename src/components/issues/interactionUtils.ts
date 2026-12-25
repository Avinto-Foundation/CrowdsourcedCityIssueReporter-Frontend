import type { TFunction } from 'i18next'

import { errorsFromRequest } from '../../lib/formErrors'
import { useSession } from '../../lib/session'

/** A short message for a failed action, in the user's language. */
export function actionError(error: unknown, t: TFunction): string {
  return Object.values(errorsFromRequest(error, t))[0] ?? t('actions.failed')
}

/** Can this visitor support, follow, comment on and flag reports? Only residents can. */
export function useCanInteract(): boolean {
  const { user } = useSession()
  return user?.role === 'Registered User'
}
