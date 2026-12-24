import type { FieldErrors } from './formErrors'

/**
 * Move keyboard focus to the first field, in form order, that has an error,
 * so screen reader and keyboard users land on what needs fixing.
 */
export function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors, fieldOrder: readonly string[]): boolean {
  const name = fieldOrder.find((field) => errors[field])
  const element = name ? form?.elements.namedItem(name) : null

  if (element instanceof HTMLElement) {
    element.focus()
    return true
  }

  return false
}
