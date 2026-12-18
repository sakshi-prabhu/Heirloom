import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ChevronRight, Copy, LogOut, MessageCircle, Pencil, RotateCcw, Ruler, Share2, Trash2, UserPlus, X } from 'lucide-react'
import { roleInfo, voiceLabel, type Invite, type Member, type Role } from '../data/mock'
import { useFamily, useInvites, useMe, useMembers, useProfiles } from '../data/store'
import { api, errorText } from '../api'
import { useCan } from '../data/roles'
import { Avatar, Button, Card, PageHeader, Pill } from '../components/ui'
import { cx } from '../lib/cx'

const roles: Role[] = ['admin', 'contributor', 'listener']
const roleTone = { admin: 'primary', contributor: 'leaf', listener: 'neutral' } as const
const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none'
const maskPhone = (p: string) => `+91 ${p.slice(0, 2)}••• ••${p.slice(7)}`

// The family: who is in it, what each person can do, invites, and sign out.
export default function Family() {
  const nav = useNavigate()
  const fam = useFamily()
  const me = useMe()!
  const members = useMembers()
  const isAdmin = useCan('invite')
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(fam.name)

  return (
    <>
      <PageHeader
        title={
          editing ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void api.renameFamily(name).then(() => setEditing(false))
              }}
            >
              <label htmlFor="famname" className="sr-only">Family name</label>
              <input id="famname" autoFocus className={cx(input, 'text-2xl font-display min-h-14')} value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" aria-label="Save name"><Check className="size-5" /></Button>
              <Button type="button" variant="ghost" aria-label="Cancel" onClick={() => (setEditing(false), setName(fam.name))}><X className="size-5" /></Button>
            </form>
          ) : (
            <span className="inline-flex items-center gap-3">
              {fam.name}
              {isAdmin && (
                <button onClick={() => setEditing(true)} aria-label="Rename the family" className="size-11 grid place-items-center rounded-xl text-link hover:bg-primary-soft cursor-pointer">
                  <Pencil className="size-5" />
                </button>
              )}
            </span>
          )
        }
        sub={members.length === 1 ? 'Just you so far. Invite the family to share these recipes.' : `${members.length} people share these recipes.`}
      />

      {/* You */}
      <Card className="p-5 sm:p-6 mb-6 flex flex-wrap items-center gap-4">
        <Initial name={me.name} />
        <div className="flex-1 min-w-40">
          <p className="font-display text-2xl font-semibold">{me.name} <span className="text-muted text-lg font-sans">(you)</span></p>
          <p className="text-muted">{roleInfo[me.role].can}</p>
        </div>
        <Button
          variant="secondary"
          // The sign-in page signs out. Doing it here would make the sign-in guard send the next person back to this page.
          onClick={() => nav('/welcome?signout=1', { replace: true })}
        >
          <LogOut className="size-5" /> Sign out
        </Button>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] items-start">
        <section aria-labelledby="who">
          <h2 id="who" className="text-2xl font-semibold mb-4">Everyone in the family</h2>
          <Card className="divide-y divide-line">
            {members.map((m) => (
              <MemberRow key={m.id} m={m} isMe={m.id === me.id} canManage={isAdmin} />
            ))}
          </Card>

          <h2 className="text-2xl font-semibold mt-8 mb-4">What each role can do</h2>
          <Card className="p-5 sm:p-6">
            <dl className="flex flex-col gap-4">
              {roles.map((r) => (
                <div key={r}>
                  <dt><Pill tone={roleTone[r]}>{roleInfo[r].label}</Pill></dt>
                  <dd className="mt-1">{roleInfo[r].can}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>

        <aside className="flex flex-col gap-6">
          {isAdmin ? <InviteCard familyName={fam.name} /> : (
            <Card className="p-5 bg-feature border-transparent">
              <p className="font-semibold">Want to bring someone in?</p>
              <p className="mt-1">Ask an admin to send them an invite.</p>
            </Card>
          )}

          <Voices />

          <Link to="/kitchen" className="block group">
            <Card className="p-5 flex items-center gap-4 group-hover:border-link">
              <Ruler className="size-8 text-link shrink-0" aria-hidden />
              <div className="flex-1">
                <h2 className="text-xl font-semibold">Kitchen measures</h2>
                <p className="text-muted">How big is our katori, mutthi and chammach?</p>
              </div>
              <ChevronRight className="size-6 text-muted" aria-hidden />
            </Card>
          </Link>

          {api.demo && <Card className="p-5">
            <h2 className="text-xl font-semibold mb-1">Demo data</h2>
            <p className="text-muted mb-3">Brings back the sample Sharma family and its recipes on this device.</p>
            <Button
              variant="secondary"
              onClick={() => {
                if (!confirm('Reset the demo? Recipes, people and invites added on this device will be removed.')) return
                void api.demo?.reset().then(() => nav('/'))
              }}
            >
              <RotateCcw className="size-5" /> Reset demo data
            </Button>
          </Card>}
        </aside>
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

function Initial({ name }: { name: string }) {
  return (
    <div aria-hidden className="size-14 rounded-full bg-primary-soft text-link grid place-items-center font-bold text-xl shrink-0">
      {[...name][0]?.toUpperCase()}
    </div>
  )
}

function MemberRow({ m, isMe, canManage }: { m: Member; isMe: boolean; canManage: boolean }) {
  const [msg, setMsg] = useState('')
  const id = `role-${m.id}`
  return (
    <div className="p-4 sm:px-6 flex flex-wrap items-center gap-4">
      <Initial name={m.name} />
      <div className="flex-1 min-w-36">
        <p className="font-semibold text-lg">{m.name}{isMe && <span className="text-muted font-normal"> (you)</span>}</p>
        <p className="text-muted text-sm">{maskPhone(m.phone)} · joined {new Date(m.joinedOn + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
        {msg && <p role="alert" className="text-rose text-sm font-semibold mt-1">{msg}</p>}
      </div>
      {canManage ? (
        <div className="flex items-center gap-2">
          <label htmlFor={id} className="sr-only">{m.name}'s role</label>
          <select
            id={id}
            value={m.role}
            onChange={(e) => api.setRole(m.id, e.target.value as Role).then(() => setMsg(''), (err) => setMsg(errorText(err)))}
            className="rounded-2xl border-2 border-line bg-surface px-3 min-h-12 font-semibold"
          >
            {roles.map((r) => <option key={r} value={r}>{roleInfo[r].label}</option>)}
          </select>
          {!isMe && (
            <Button
              variant="ghost"
              aria-label={`Remove ${m.name} from the family`}
              onClick={() => {
                if (!confirm(`Remove ${m.name} from the family? They won't see the recipes any more.`)) return
                api.removeMember(m.id).catch((err) => setMsg(errorText(err)))
              }}
            >
              <Trash2 className="size-5" />
            </Button>
          )}
        </div>
      ) : (
        <Pill tone={roleTone[m.role]}>{roleInfo[m.role].label}</Pill>
      )}
    </div>
  )
}

function InviteCard({ familyName }: { familyName: string }) {
  const invites = useInvites()
  const [role, setRoleChoice] = useState<Role>('contributor')
  const [fresh, setFresh] = useState<Invite>()

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-2xl font-semibold mb-1">Invite someone</h2>
      <p className="text-muted mb-4">They'll get a link and a code to join.</p>
      <fieldset>
        <legend className="font-semibold mb-2">They can…</legend>
        <div className="flex flex-col gap-2">
          {roles.map((r) => (
            <label key={r} className="cursor-pointer">
              <input type="radio" name="invite-role" className="peer sr-only" checked={role === r} onChange={() => setRoleChoice(r)} />
              <span className="block rounded-2xl border-2 border-line px-4 py-3 peer-checked:border-link peer-checked:bg-primary-soft peer-focus-visible:outline-3 peer-focus-visible:outline-link">
                <span className="font-semibold">{roleInfo[r].label}</span>
                <span className="block text-sm text-muted">{roleInfo[r].can}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button className="w-full mt-4 min-h-14 text-lg" onClick={() => void api.createInvite(role).then(setFresh)}>
        <UserPlus className="size-5" /> Create invite
      </Button>

      {fresh && invites.some((i) => i.code === fresh.code) && <ShareInvite inv={fresh} familyName={familyName} />}

      {invites.length > 0 && (
        <>
          <h3 className="font-semibold mt-6 mb-2">Waiting to join</h3>
          <ul className="flex flex-col gap-2">
            {invites.map((i) => (
              <li key={i.code} className="flex items-center gap-3 rounded-2xl bg-sunk px-4 min-h-12">
                <span className="font-mono font-semibold tracking-widest">{i.code}</span>
                <Pill tone={roleTone[i.role]}>{roleInfo[i.role].label}</Pill>
                <button onClick={() => void api.cancelInvite(i.code)} className="ml-auto text-link font-semibold min-h-11 px-2 cursor-pointer">
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

function ShareInvite({ inv, familyName }: { inv: Invite; familyName: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${location.origin}/join/${inv.code}`
  const text = `${inv.createdBy} invited you to ${familyName} on Heirloom, where our family recipes live in the voices that taught them. Open ${link} or use code ${inv.code}.`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      prompt('Copy this link:', link)
    }
  }
  return (
    <div className="mt-5 rounded-2xl bg-feature p-4" role="status">
      <p className="text-sm font-semibold text-link uppercase tracking-wide">Invite code</p>
      <p className="font-mono text-3xl font-semibold tracking-[0.3em] my-1">{inv.code}</p>
      <p className="text-sm text-muted break-all mb-3">{link}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-2xl bg-surface border-2 border-line hover:border-link px-4 min-h-12 font-semibold"
        >
          <MessageCircle className="size-5" /> WhatsApp
        </a>
        {'share' in navigator && (
          <Button variant="secondary" onClick={() => navigator.share({ title: 'Join our family on Heirloom', text, url: link }).catch(() => {})}>
            <Share2 className="size-5" /> Share
          </Button>
        )}
        <Button variant="secondary" onClick={copy}>
          {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
    </div>
  )
}
