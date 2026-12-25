import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

import i18n from '../i18n'

// Page tests render the whole app and wait for it to settle. With every test
// file running at once, a busy machine can take more than Testing Library's
// default 1 second for a page to appear, for example after a redirect to the
// login page. Waits still end as soon as the element appears.
configure({ asyncUtilTimeout: 3000 })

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
