import { useSearchParams } from 'react-router'

/** Read the page number from the address. */
export function usePageNumber(): number {
  const [params] = useSearchParams()
  const page = Number(params.get('page'))
  return Number.isInteger(page) && page > 1 ? page : 1
}
