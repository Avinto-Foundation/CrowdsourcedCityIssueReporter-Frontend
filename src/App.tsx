import { lazy } from 'react'
import { Route, Routes } from 'react-router'

import { Layout } from './components/layout/Layout'
import { StaffGuard } from './components/staff/StaffGuard'
import { PreferencesProvider } from './lib/preferences'
import { SessionProvider } from './lib/session'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { HomePage } from './pages/HomePage'
import { IssuesPage } from './pages/IssuesPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'

// Larger pages load when first opened, keeping the first download small.
const IssueDetailPage = lazy(() => import('./pages/IssueDetailPage').then((module) => ({ default: module.IssueDetailPage })))
const MapPage = lazy(() => import('./pages/MapPage').then((module) => ({ default: module.MapPage })))
const StaffIssuePage = lazy(() => import('./pages/StaffIssuePage').then((module) => ({ default: module.StaffIssuePage })))
const StaffPage = lazy(() => import('./pages/StaffPage').then((module) => ({ default: module.StaffPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const StaffAccountsPage = lazy(() => import('./pages/StaffAccountsPage').then((module) => ({ default: module.StaffAccountsPage })))
const CreateStaffAccountPage = lazy(() => import('./pages/CreateStaffAccountPage').then((module) => ({ default: module.CreateStaffAccountPage })))
const FlagsPage = lazy(() => import('./pages/FlagsPage').then((module) => ({ default: module.FlagsPage })))
const ReopenRequestsPage = lazy(() => import('./pages/ReopenRequestsPage').then((module) => ({ default: module.ReopenRequestsPage })))
const ReportPage = lazy(() => import('./pages/ReportPage').then((module) => ({ default: module.ReportPage })))

export default function App() {
  return (
    <PreferencesProvider>
      <SessionProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="issues" element={<IssuesPage />} />
            <Route path="issues/:issueId" element={<IssueDetailPage />} />
            <Route path="report" element={<ReportPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="map" element={<MapPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="verify-email" element={<VerifyEmailPage />} />
            {/* One frame for every page, so staff keep the same sidebar everywhere. */}
            <Route path="staff" element={<StaffGuard />}>
              <Route index element={<DashboardPage />} />
              <Route path="reports" element={<StaffPage />} />
              <Route path="issues/:issueId" element={<StaffIssuePage />} />
              <Route path="flags" element={<FlagsPage />} />
              <Route path="reopen-requests" element={<ReopenRequestsPage />} />
              <Route path="accounts" element={<StaffAccountsPage />} />
              <Route path="accounts/new" element={<CreateStaffAccountPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </SessionProvider>
    </PreferencesProvider>
  )
}
