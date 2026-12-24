import { Route, Routes } from 'react-router'

import { Layout } from './components/layout/Layout'
import { PreferencesProvider } from './lib/preferences'
import { SessionProvider } from './lib/session'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'

export default function App() {
  return (
    <PreferencesProvider>
      <SessionProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            {/* Pages still to be built; each is replaced as it is added. */}
            <Route path="issues" element={<ComingSoonPage />} />
            <Route path="issues/:issueId" element={<ComingSoonPage />} />
            <Route path="map" element={<ComingSoonPage />} />
            <Route path="report" element={<ComingSoonPage />} />
            <Route path="forgot-password" element={<ComingSoonPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="verify-email" element={<VerifyEmailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </SessionProvider>
    </PreferencesProvider>
  )
}
