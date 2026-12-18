import { useParams } from 'react-router-dom'
import { Users } from 'lucide-react'
import { roleInfo } from '../data/mock'
import { findInvite, useFamily, useInvites, useMe } from '../data/store'
import { ButtonLink, Card } from '../components/ui'
import Logo from '../components/Logo'

// Where an invite link (/join/K7Q2MX) lands.
// MOCK: invites live on the device that made them, so a link opened on another phone shows "not valid".
// The backend makes them work everywhere.
export default function Join() {
  const { code = '' } = useParams()
  useInvites() // re-render if the invite is used or cancelled
  const inv = findInvite(code)
  const fam = useFamily()
  const me = useMe()

  return (
    <div className="min-h-dvh bg-menu flex flex-col items-center px-4 py-8 sm:py-14">
      <Logo to="/welcome" />
      <Card className="w-full max-w-md p-6 sm:p-8 mt-8 flex flex-col items-start gap-4">
        <Users className="size-10 text-link" aria-hidden />
        {!inv ? (
          <>
            <h1 className="text-3xl font-semibold">This invite isn't valid any more</h1>
            <p className="text-lg">It may have been used already or cancelled. Ask whoever sent it for a new one.</p>
            <ButtonLink to="/">Open Heirloom</ButtonLink>
          </>
        ) : me ? (
          <>
            <h1 className="text-3xl font-semibold">You're already in</h1>
            <p className="text-lg">
              You're signed in as {me.name} in {fam.name}. To use this invite on this phone, sign out first.
            </p>
            <ButtonLink to="/">Go home</ButtonLink>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold">Join {fam.name}</h1>
            <p className="text-lg">
              <span className="font-semibold">{inv.createdBy}</span> invited you as a <span className="font-semibold">{roleInfo[inv.role].label.toLowerCase()}</span>.
            </p>
            <p className="text-muted">{roleInfo[inv.role].can}</p>
            <ButtonLink to={`/welcome?invite=${inv.code}`} className="w-full min-h-14 text-lg">Join the family</ButtonLink>
          </>
        )}
      </Card>
    </div>
  )
}
