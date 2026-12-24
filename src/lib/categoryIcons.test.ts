import { Construction, Droplet, Tag, Trash2, Waves } from 'lucide-react'
import { describe, expect, it } from 'vitest'

import { categoryIcon } from './categoryIcons'

describe('categoryIcon', () => {
  it('matches common category names', () => {
    expect(categoryIcon('Road Damage')).toBe(Construction)
    expect(categoryIcon('Waste Management')).toBe(Trash2)
    expect(categoryIcon('Drainage and Sewage')).toBe(Waves)
    expect(categoryIcon('Water Supply')).toBe(Droplet)
  })

  it('falls back to a tag for other names', () => {
    expect(categoryIcon('Stray Animals')).toBe(Tag)
  })
})
