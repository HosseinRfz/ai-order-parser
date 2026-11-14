import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOrg } from '../context/OrgContext'
import { Spinner } from './ui'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const { loading: orgLoading } = useOrg()
  const location = useLocation()

  if (loading || (user && orgLoading)) return <Spinner />

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  return <Outlet />
}

export function GuestRoute() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  if (user) return <Navigate to="/" replace />
  return <Outlet />
}
