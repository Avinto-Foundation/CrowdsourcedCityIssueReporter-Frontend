import { Route, Routes } from 'react-router'

import { PreferencesProvider } from './lib/preferences'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

export default function App() {
  return (
    <PreferencesProvider>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PreferencesProvider>
  )
}
