import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAccount } from '../data/store'

/** Routes behind sign-in. Sends you to /welcome and back here afterwards. */
export function RequireAuth() {
  const me = useAccount()
  const loc = useLocation()
  if (!me) return <Navigate to={`/welcome?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <Outlet />
}
