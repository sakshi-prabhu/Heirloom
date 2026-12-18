import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ChevronRight, LogOut, Pencil, RotateCcw, Ruler, X } from 'lucide-react'
import { voiceLabel } from '../data/mock'
import { useAccount, useProfiles } from '../data/store'
import { api, errorText } from '../api'
import { Avatar, Button, Card, PageHeader, Pill } from '../components/ui'
import { cx } from '../lib/cx'

const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none'
const fmtPhone = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`

// Your account: one person, one kitchen. Nobody else signs in to it; anyone else who wants Heirloom makes their own.
export default function Account() {
  const nav = useNavigate()
  const me = useAccount()!
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(me.kitchenName)
  const [error, setError] = useState('')

  const rename = async () => {
    try {
      await api.renameKitchen(name)
      setEditing(false)
      setError('')
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <>
      <PageHeader
        title={
          editing ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void rename()
              }}
            >
              <label htmlFor="kitchen" className="sr-only">Kitchen name</label>
              <input id="kitchen" autoFocus className={cx(input, 'text-2xl font-display min-h-14')} value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" aria-label="Save name"><Check className="size-5" /></Button>
              <Button type="button" variant="ghost" aria-label="Cancel" onClick={() => (setEditing(false), setName(me.kitchenName))}><X className="size-5" /></Button>
            </form>
          ) : (
            <span className="inline-flex items-center gap-3">
              {me.kitchenName}
              <button onClick={() => setEditing(true)} aria-label="Rename your kitchen" className="size-11 grid place-items-center rounded-xl text-link hover:bg-primary-soft cursor-pointer">
                <Pencil className="size-5" />
              </button>
            </span>
          )
        }
        sub="Your account and your kitchen."
      />
      {error && <p role="alert" className="mb-4 text-rose font-semibold">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6 flex flex-wrap items-center gap-4">
            <div aria-hidden className="size-16 rounded-full bg-primary-soft text-link grid place-items-center font-bold text-2xl shrink-0">
              {[...me.name][0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-40">
              <p className="font-display text-2xl font-semibold">{me.name}</p>
              <p className="text-muted">{fmtPhone(me.phone)}</p>
            </div>
            {/* The sign-in page signs out; doing it here would make the sign-in guard bring the next person back to this page */}
            <Button variant="secondary" onClick={() => nav('/welcome?signout=1', { replace: true })}>
              <LogOut className="size-5" /> Sign out
            </Button>
          </Card>

          <Card className="p-5 bg-feature border-transparent">
            <p className="font-semibold">This account is only yours</p>
            <p className="mt-1">Only you can add, change and approve recipes here. If someone else wants Heirloom, they sign up with their own phone number and get their own kitchen.</p>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Voices />

          <Link to="/kitchen" className="block group">
            <Card className="p-5 flex items-center gap-4 group-hover:border-link">
              <Ruler className="size-8 text-link shrink-0" aria-hidden />
              <div className="flex-1">
                <h2 className="text-xl font-semibold">Kitchen measures</h2>
                <p className="text-muted">How big is your katori, mutthi and chammach?</p>
              </div>
              <ChevronRight className="size-6 text-muted" aria-hidden />
            </Card>
          </Link>

          {api.demo && (
            <Card className="p-5">
              <h2 className="text-xl font-semibold mb-1">Demo data</h2>
              <p className="text-muted mb-3">Brings back the sample Sharma kitchen in the demo account on this device.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  if (!confirm('Reset the demo kitchen? Recipes and people added to the demo account on this device will be removed.')) return
                  void api.demo?.reset().then(() => nav('/'))
                }}
              >
                <RotateCcw className="size-5" /> Reset demo data
              </Button>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

function Voices() {
  const profiles = useProfiles()
  if (!profiles.length) return null
  return (
    <Card className="p-5">
      <h2 className="text-xl font-semibold mb-1">Voices</h2>
      <p className="text-muted mb-3">Nobody's voice is used without their permission.</p>
      <ul className="flex flex-col">
        {profiles.map((p) => (
          <li key={p.id}>
            <Link to={`/profile/${p.id}/voice`} className="flex items-center gap-3 min-h-14 rounded-2xl hover:bg-sunk px-2 -mx-2">
              <span className="[&>div]:size-10 [&>div]:text-base"><Avatar profile={p} /></span>
              <span className="font-semibold flex-1">{p.name}</span>
              <Pill tone={voiceLabel[p.voiceStatus].tone}>{voiceLabel[p.voiceStatus].text}</Pill>
              <ChevronRight className="size-5 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
