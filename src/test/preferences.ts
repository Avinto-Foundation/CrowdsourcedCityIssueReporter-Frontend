import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Open the language and dates control and pick one option, such as 'नेपाली' or 'Gregorian (AD)'. */
export async function choosePreference(option: string) {
  await userEvent.click(screen.getAllByRole('button', { name: /Language and dates|भाषा र मिति/ })[0])
  await userEvent.click(screen.getByRole('radio', { name: option }))
}
