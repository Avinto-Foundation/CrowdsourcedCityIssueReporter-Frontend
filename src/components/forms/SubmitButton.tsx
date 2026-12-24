import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

interface SubmitButtonProps {
  busy: boolean
  /** Label shown while the form is being sent. */
  busyLabel: string
  children: ReactNode
}

/** Full-width primary button that shows progress while the form is sent. */
export function SubmitButton({ busy, busyLabel, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex w-full items-center justify-center gap-gutter-sm rounded-base bg-terracotta-deep px-gutter-lg py-3.5 text-label-lg text-white transition-colors duration-150 hover:bg-main-text disabled:cursor-wait disabled:opacity-80"
    >
      {busy && <LoaderCircle size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
      {busy ? busyLabel : children}
    </button>
  )
}
