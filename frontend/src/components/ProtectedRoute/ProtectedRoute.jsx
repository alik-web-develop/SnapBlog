import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'

function ProtectedRoute({ children }) {
  const { isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) return null

  if (!isAuthenticated) {
    const requestedRoute = location.pathname + location.search
    window.sessionStorage.setItem('snapblog.requested-route', requestedRoute)
    return <Navigate to="/login" replace state={{ from: requestedRoute }} />
  }

  return children
}

export default ProtectedRoute
