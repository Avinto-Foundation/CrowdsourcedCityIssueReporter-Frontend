import type { District } from './types'

/** The three Kathmandu Valley districts, in the order they are shown. */
export const VALLEY_DISTRICTS = [
  { key: 'kathmandu', name: 'Kathmandu' },
  { key: 'lalitpur', name: 'Lalitpur' },
  { key: 'bhaktapur', name: 'Bhaktapur' },
] as const

export type DistrictKey = (typeof VALLEY_DISTRICTS)[number]['key']

/** Find the backend id of a district by its English name. */
export function districtId(districts: District[] | undefined, name: string): number | undefined {
  return districts?.find((district) => district.district_name === name)?.id
}
