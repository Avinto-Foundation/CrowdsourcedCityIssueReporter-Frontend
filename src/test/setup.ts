import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

import i18n from '../i18n'

beforeEach(() => {
  // jsdom does not implement scrolling.
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  window.localStorage.clear()
  await i18n.changeLanguage('en')
})
