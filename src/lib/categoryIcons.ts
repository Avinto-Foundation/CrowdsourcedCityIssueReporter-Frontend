import { Car, Construction, Droplet, Landmark, Lightbulb, Tag, Trash2, Trees, Volume2, Waves, type LucideIcon } from 'lucide-react'

const CATEGORY_ICONS: [RegExp, LucideIcon][] = [
  [/road|footpath|pothole|pavement/i, Construction],
  [/waste|garbage|rubbish|litter/i, Trash2],
  [/drain|sewage|sewer|flood/i, Waves],
  [/water/i, Droplet],
  [/light|lamp/i, Lightbulb],
  [/park|tree|green/i, Trees],
  [/traffic|parking|vehicle/i, Car],
  [/noise/i, Volume2],
  [/infrastructure|building|public/i, Landmark],
]

/**
 * Pick an icon from a category's English name. Categories are managed by
 * administrators, so unknown names get a generic tag icon.
 */
export function categoryIcon(name: string): LucideIcon {
  return CATEGORY_ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? Tag
}
