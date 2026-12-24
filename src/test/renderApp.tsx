import { render } from '@testing-library/react'
import { MemoryRouter, type InitialEntry } from 'react-router'

import App from '../App'

/** Render the whole app, with its providers, at the given address. */
export function renderApp(entry: InitialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>,
  )
}
