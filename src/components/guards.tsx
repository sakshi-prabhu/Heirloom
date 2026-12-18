import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useMe } from '../data/store'
import { roleInfo } from '../data/mock'
import { useCan, type Action } from '../data/roles'
import { ButtonLink, Card } from './ui'

/** Routes behind sign-in. Sends you to /welcome and back here afterwards. */
export function RequireAuth() {
  const me = useMe()
  const loc = useLocation()
  if (!me) return <Navigate to={`/welcome?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <Outlet />
}

const why: Record<Action, string> = {
  add: 'add recipes',
  approve: 'check and approve recipes',
  invite: 'invite people',
  consent: 'record voice consent',
  calibrate: 'change the kitchen measures',
  note: 'add notes',
}

/** Shows the page only if your role allows it; otherwise a plain explanation. */
export function RequireRole({ action, children }: { action: Action; children: ReactNode }) {
  const me = useMe()
  const ok = useCan(action)
  if (ok) return <>{children}</>
  return (
    <Card className="p-8 max-w-xl flex flex-col items-start gap-4">
      <Lock className="size-10 text-link" aria-hidden />
      <h1 className="text-3xl font-semibold">Ask an admin</h1>
      <p className="text-lg">
        You're a <span className="font-semibold">{me ? roleInfo[me.role].label.toLowerCase() : 'guest'}</span> in this family, so you can't {why[action]}.
        An admin can change your role on the Family page.
      </p>
      <ButtonLink to="/">Go home</ButtonLink>
    </Card>
  )
}
