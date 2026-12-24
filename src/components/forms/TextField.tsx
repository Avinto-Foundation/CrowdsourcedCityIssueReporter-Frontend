import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  name: string
  /** Shown below the input and announced with it. */
  hint?: string
  /** Shown in place of the hint; marks the input as invalid. */
  error?: string
  /** Adds "(optional)" to the label. Fields are required otherwise. */
  optional?: boolean
  /** Content placed inside the input, on the right (for example a button). */
  trailing?: ReactNode
  ref?: Ref<HTMLInputElement>
}

export const inputClass =
  'w-full rounded-base border bg-white px-3.5 py-3 text-body-md text-main-text placeholder:text-warm-taupe/70 transition-colors duration-150 focus:border-terracotta-deep focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-terracotta-deep'

/**
 * Labelled text input. Errors and hints are linked with aria-describedby,
 * and an error sets aria-invalid so screen readers announce it.
 */
export function TextField({ label, name, hint, error, optional = false, trailing, id, ref, ...inputProps }: TextFieldProps) {
  const { t } = useTranslation()
  const generatedId = useId()
  const inputId = id ?? `${name}-${generatedId}`
  const messageId = `${inputId}-message`
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-label-lg text-main-text">
        {label}
        {optional && <span className="font-normal text-warm-taupe"> {t('form.optional')}</span>}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          name={name}
          required={!optional}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`${inputClass} ${error ? 'border-terracotta-deep' : 'border-neutral-border'} ${trailing ? 'pr-12' : ''}`}
          {...inputProps}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {message && (
        <p id={messageId} className={`text-label-sm ${error ? 'text-terracotta-deep' : 'text-warm-taupe'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
