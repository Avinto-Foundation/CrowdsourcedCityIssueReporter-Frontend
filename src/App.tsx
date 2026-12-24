import { Route, Routes } from 'react-router'

import { Layout } from './components/layout/Layout'
import { PreferencesProvider } from './lib/preferences'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

export default function App() {
  return (
    <PreferencesProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          {/* Pages still to be built; each is replaced as it is added. */}
          <Route path="issues" element={<ComingSoonPage />} />
          <Route path="issues/:issueId" element={<ComingSoonPage />} />
          <Route path="map" element={<ComingSoonPage />} />
          <Route path="report" element={<ComingSoonPage />} />
          <Route path="login" element={<ComingSoonPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </PreferencesProvider>
  )
}
