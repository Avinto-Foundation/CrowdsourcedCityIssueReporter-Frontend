import type { ReactNode } from 'react'

export interface BarDatum {
  key: string | number
  label: ReactNode
  value: number
  /** The value as shown at the bar's end, in the reader's digits. */
  display: string
  /** Extra detail under the label, such as how many are still open. */
  note?: ReactNode
}

/**
 * A horizontal bar chart for one measure. It is built as a table, so the
 * names and numbers are read out as text; the bars only show the sizes.
 * Every bar carries its number, so nothing depends on hover.
 */
export function BarChart({ caption, labelHeading, valueHeading, data }: {
  caption: string
  labelHeading: string
  valueHeading: string
  data: BarDatum[]
}) {
  const max = Math.max(1, ...data.map((item) => item.value))

  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{labelHeading}</th>
          <th scope="col">{valueHeading}</th>
        </tr>
      </thead>
      <tbody>
        {data.map((item) => (
          <tr key={item.key} className="align-middle">
            <th scope="row" className="w-1/2 py-1.5 pr-gutter-md text-label-sm font-normal text-body">
              <span className="block">{item.label}</span>
              {item.note && <span className="block text-muted">{item.note}</span>}
            </th>
            <td className="py-1.5">
              <div className="flex items-center gap-gutter-sm">
                {item.value > 0 && (
                  <span
                    aria-hidden="true"
                    // Square at the baseline, rounded at the end, as thin as a label.
                    className="block h-3 rounded-r-[4px] bg-teal"
                    style={{ width: `${(item.value / max) * 80}%` }}
                  />
                )}
                <span className="text-label-sm font-semibold text-ink tabular-nums">{item.display}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
