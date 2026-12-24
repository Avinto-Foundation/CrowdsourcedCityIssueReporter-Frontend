import { CircleAlert, CircleCheck } from 'lucide-react'
import type { ReactNode, Ref } from 'react'

interface FormAlertProps {
  tone: 'error' | 'success'
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * Message box for a whole form. Errors use role="alert" so they are read out
 * as soon as they appear; success messages use the politer role="status".
 */
export function FormAlert({ tone, children, ref }: FormAlertProps) {
  const isError = tone === 'error'
  const Icon = isError ? CircleAlert : CircleCheck

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={isError ? 'alert' : 'status'}
      className={`flex gap-gutter-sm rounded-sm border px-gutter-md py-3 text-body-md focus:outline-none ${
        isError ? 'border-wine/40 bg-wine-tint text-ink' : 'border-leaf/30 bg-leaf-tint text-leaf'
      }`}
    >
      <Icon size={20} aria-hidden="true" className={`mt-0.5 shrink-0 ${isError ? 'text-wine' : 'text-leaf'}`} />
      <div className="flex flex-col gap-gutter-sm">{children}</div>
    </div>
  )
}
