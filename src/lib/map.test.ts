import { describe, expect, it } from 'vitest'

import { busiestAreas, escapeHtml, groupByPlace, heatMax, heatPoints, type Heatmap, type MapIssue } from './map'

function issue(id: number, latitude: number, longitude: number, status: MapIssue['status'] = 'Submitted'): MapIssue {
  return {
    id, title: `Report ${id}`, status, priority: 'Medium', latitude, longitude, created_at: '2026-12-12T06:00:00Z',
    category: { id: 1, name_en: 'Roads', name_ne: 'सडक' },
  }
}

describe('groupByPlace', () => {
  it('puts reports at the same rounded location together, busiest first', () => {
    const places = groupByPlace([issue(1, 27.71, 85.32), issue(2, 27.68, 85.31), issue(3, 27.68, 85.31)])

    expect(places.map((place) => [place.latitude, place.longitude, place.issues.map((item) => item.id)])).toEqual([
      [27.68, 85.31, [2, 3]],
      [27.71, 85.32, [1]],
    ])
  })

  it('marks a place open unless every report there is resolved or closed', () => {
    const [mixed] = groupByPlace([issue(1, 27.71, 85.32, 'Resolved'), issue(2, 27.71, 85.32, 'In Progress')])
    const [done] = groupByPlace([issue(3, 27.7, 85.3, 'Resolved'), issue(4, 27.7, 85.3, 'Closed')])

    expect(mixed.open).toBe(true)
    expect(done.open).toBe(false)
  })
})

describe('heatmap areas', () => {
  const heatmap: Heatmap = {
    precision: 2,
    total_issues: 4,
    max_count: 3,
    points: [
      { latitude: 27.68, longitude: 85.31, count: 1 },
      { latitude: 27.71, longitude: 85.32, count: 3 },
    ],
  }

  it('weights each area by its number of reports', () => {
    expect(heatPoints(heatmap)).toEqual([[27.68, 85.31, 1], [27.71, 85.32, 3]])
  })

  it('saves the hottest colour for areas with several reports', () => {
    // One report per area must not look like a hotspot.
    expect(heatMax({ ...heatmap, max_count: 1 })).toBe(5)
    expect(heatMax({ ...heatmap, max_count: 12 })).toBe(12)
  })

  it('lists the busiest areas first, with the reports in each', () => {
    const issues = [issue(1, 27.71, 85.32), issue(2, 27.71, 85.32), issue(3, 27.708, 85.322), issue(4, 27.68, 85.31)]
    const [first, second] = busiestAreas(heatmap, issues)

    expect(first.count).toBe(3)
    expect(first.issues.map((item) => item.id)).toEqual([1, 2, 3])
    expect(second.issues.map((item) => item.id)).toEqual([4])
    expect(busiestAreas(heatmap, issues, 1)).toHaveLength(1)
  })
})

describe('escapeHtml', () => {
  it('stops report titles from becoming HTML', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)"> & \'more\'')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;more&#39;')
  })
})
