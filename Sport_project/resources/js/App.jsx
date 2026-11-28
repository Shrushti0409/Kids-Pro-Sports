import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import { GuestRoute, ProtectedRoute } from './components/AuthRoutes'
import { roleHome } from './components/roleHome'
import RoleLayout from './components/RoleLayout'
import { ToastProvider } from './components/ToastProvider'
import LandingPage from './pages/LandingPage'
import AttendancePage from './pages/AttendancePage'
import BatchAssignmentsPage from './pages/BatchAssignmentsPage'
import BatchesPage from './pages/BatchesPage'
import BranchesPage from './pages/BranchesPage'
import CoursesPage from './pages/CoursesPage'
import EnquiriesPage from './pages/EnquiriesPage'
import FeesPage from './pages/FeesPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import SetupPage from './pages/SetupPage'
import SportsPage from './pages/SportsPage'
import StudentDetailsPage from './pages/StudentDetailsPage'
import StudentsPage from './pages/StudentsPage'
import UsersPage from './pages/UsersPage'
import PortalDashboardPage from './pages/PortalDashboardPage'
import CrmDashboardPage from './pages/CrmDashboardPage'
import CrmEnquiriesPage from './pages/CrmEnquiriesPage'
import CoachAttendancePage from './pages/CoachAttendancePage'
import { useAuth } from './context/useAuth'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))

function RolePage({ roles, children }) {
  const { user } = useAuth()
  if (!roles.includes(user.role)) {
    return <Navigate to={roleHome[user.role] || '/login'} replace />
  }
  return children
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
            <Route path="/setup" element={<GuestRoute><SetupPage /></GuestRoute>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleLayout />}>
                <Route path="/dashboard" element={<RolePage roles={['super_admin', 'admin']}><Suspense fallback={<div className="min-h-64 animate-pulse rounded-2xl bg-white" />}><DashboardPage /></Suspense></RolePage>} />
                <Route path="/sports" element={<RolePage roles={['super_admin', 'admin']}><SportsPage /></RolePage>} />
                <Route path="/branches" element={<RolePage roles={['super_admin', 'admin']}><BranchesPage /></RolePage>} />
                <Route path="/students" element={<RolePage roles={['super_admin', 'admin']}><StudentsPage /></RolePage>} />
                <Route path="/students/:studentId" element={<RolePage roles={['super_admin', 'admin']}><StudentDetailsPage /></RolePage>} />
                <Route path="/enquiries" element={<RolePage roles={['super_admin', 'admin']}><EnquiriesPage /></RolePage>} />
                <Route path="/courses" element={<RolePage roles={['super_admin', 'admin']}><CoursesPage /></RolePage>} />
                <Route path="/batches" element={<RolePage roles={['super_admin', 'admin']}><BatchesPage /></RolePage>} />
                <Route path="/batches/:batchId/students" element={<RolePage roles={['super_admin', 'admin']}><BatchAssignmentsPage /></RolePage>} />
                <Route path="/fees" element={<RolePage roles={['super_admin', 'admin']}><FeesPage /></RolePage>} />
                <Route path="/attendance" element={<RolePage roles={['super_admin', 'admin']}><AttendancePage /></RolePage>} />
                <Route path="/users" element={<RolePage roles={['super_admin']}><UsersPage /></RolePage>} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/crm" element={<RolePage roles={['super_admin', 'admin', 'enquiry_executive']}><CrmDashboardPage /></RolePage>} />
                <Route path="/crm/enquiries" element={<RolePage roles={['super_admin', 'admin', 'enquiry_executive']}><CrmEnquiriesPage /></RolePage>} />
                <Route path="/parent" element={<RolePage roles={['parent']}><PortalDashboardPage /></RolePage>} />
                <Route path="/parent/children/:studentId" element={<RolePage roles={['parent']}><PortalDashboardPage /></RolePage>} />
                <Route path="/student" element={<RolePage roles={['student']}><PortalDashboardPage /></RolePage>} />
                <Route path="/coach" element={<RolePage roles={['coach']}><PortalDashboardPage /></RolePage>} />
                <Route path="/coach/attendance" element={<RolePage roles={['coach']}><CoachAttendancePage /></RolePage>} />
              </Route>
            </Route>
            <Route path="/" element={<LandingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  )
}
