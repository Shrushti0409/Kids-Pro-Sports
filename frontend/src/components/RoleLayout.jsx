import { Outlet } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import AppLayout from './AppLayout'
import CrmLayout from './CrmLayout'
import PortalLayout from './PortalLayout'

export default function RoleLayout() {
  const { user } = useAuth()
  const Layout = ['super_admin', 'admin'].includes(user.role)
    ? AppLayout
    : user.role === 'enquiry_executive'
      ? CrmLayout
      : PortalLayout

  return <Layout><Outlet /></Layout>
}
