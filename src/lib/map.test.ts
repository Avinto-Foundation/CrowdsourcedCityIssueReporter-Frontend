import { describe, expect, it } from 'vitest'

import { cellBounds, cellOpacity, escapeHtml, groupByPlace, type MapIssue } from './map'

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

describe('heatmap cells', () => {
  it('covers the area that rounds to the cell centre', () => {
    const [[south, west], [north, east]] = cellBounds({ latitude: 27.72, longitude: 85.32, count: 1 }, 2)

    expect(south).toBeCloseTo(27.715)
    expect(north).toBeCloseTo(27.725)
    expect(west).toBeCloseTo(85.315)
    expect(east).toBeCloseTo(85.325)
  })

  it('shades busier cells more strongly', () => {
    expect(cellOpacity(1, 5)).toBeCloseTo(0.35)
    expect(cellOpacity(5, 5)).toBeCloseTo(0.85)
    expect(cellOpacity(3, 5)).toBeCloseTo(0.6)
    expect(cellOpacity(1, 1)).toBe(0.6)
  })
})

describe('escapeHtml', () => {
  it('stops report titles from becoming HTML', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)"> & \'more\'')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;more&#39;')
  })
})
