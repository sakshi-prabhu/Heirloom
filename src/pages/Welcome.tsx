import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, KeyRound, Phone, Sparkles } from 'lucide-react'
import { members as demoMembers, roleInfo } from '../data/mock'
import { findInvite, useFamily, useMe } from '../data/store'
import { api, errorText } from '../api'
import { Button, Card, Pill } from '../components/ui'
import { cx } from '../lib/cx'
import Logo from '../components/Logo'

// Sign in with a phone number and a one-time code (Cognito later; elders find SMS codes easier than passwords).
// MOCK (api/mock.ts): no SMS is sent; any 6 digits are accepted.
// New numbers then join with an invite code, or start a new family kitchen.
const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-14 text-xl text-ink focus:border-link focus:outline-none'
const fmtPhone = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`

type Step = 'phone' | 'code' | 'new'

export default function Welcome() {
  const [q] = useSearchParams()
  const nav = useNavigate()
  const me = useMe()
  const fam = useFamily()
  const next = q.get('next')?.startsWith('/') ? q.get('next')! : '/'
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [invite, setInvite] = useState(q.get('invite') ?? '')
  const [how, setHow] = useState<'join' | 'start'>('join')
  const [demoGone, setDemoGone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [familyName, setFamilyName] = useState('')
  const [error, setError] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const codeRef = useRef<HTMLInputElement>(null)

  // Arriving from "Sign out"
  const signingOut = q.has('signout')
  useEffect(() => {
    if (!signingOut) return
    void api.signOut().then(() => nav('/welcome', { replace: true }))
  }, [signingOut, nav])

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  if (me && !signingOut) return <Navigate to={next} replace />

  // Runs a server call with the button disabled and any error shown under the form
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }

  const sendCode = (e: FormEvent) => {
    e.preventDefault()
    if (!/^[6-9]\d{9}$/.test(phone)) return setError('Please enter a 10-digit mobile number.')
    void run(async () => {
      await api.sendCode(phone)
      setCode('')
      setStep('code')
      setResendIn(30)
      setTimeout(() => codeRef.current?.focus(), 50)
    })
  }

  const verify = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('The code has 6 digits.')
    void run(async () => {
      const { member } = await api.verifyCode(phone, code)
      if (member) nav(next, { replace: true })
      else setStep('new')
    })
  }

  const finish = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Please tell us what the family calls you.')
    if (how === 'start' && !familyName.trim()) return setError('Give your family kitchen a name.')
    void run(async () => {
      if (how === 'join') await api.joinFamily(invite, name, phone)
      else await api.startFamily(familyName, name, phone)
      nav(next, { replace: true })
    })
  }

  const pendingInvite = invite ? findInvite(invite) : undefined

  return (
    <div className="min-h-dvh bg-menu flex flex-col items-center px-4 py-8 sm:py-14">
      <Logo to="/welcome" />
      <p className="mt-3 mb-8 text-muted text-lg text-center">Your family's recipes, in the voices that taught them.</p>

      <Card className="w-full max-w-md p-6 sm:p-8">
        {pendingInvite && step !== 'new' && (
          <p className="mb-5 rounded-2xl bg-feature px-4 py-3">
            <span className="font-semibold">{pendingInvite.createdBy}</span> invited you to <span className="font-semibold">{fam.name}</span>. Sign in to join.
          </p>
        )}

        {step === 'phone' && (
          <form onSubmit={sendCode} noValidate>
            <h1 className="text-3xl font-semibold mb-1">Sign in</h1>
            <p className="text-muted mb-5">We'll send a code by SMS. No password to remember.</p>
            <label htmlFor="phone" className="block font-semibold mb-1.5">Mobile number</label>
            <div className="flex items-stretch gap-2">
              <span className="grid place-items-center rounded-2xl bg-sunk px-4 text-xl font-semibold" aria-hidden>+91</span>
              <input
                id="phone"
                className={input}
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(-10))}
                aria-describedby={error ? 'err' : undefined}
              />
            </div>
            {error && <p id="err" role="alert" className="mt-2 text-rose font-semibold">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full mt-5 min-h-14 text-lg">
              <Phone className="size-5" /> {busy ? 'Sending…' : 'Send code'}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={verify} noValidate>
            <button type="button" onClick={() => setStep('phone')} className="inline-flex items-center gap-2 text-link font-semibold min-h-12 mb-2 cursor-pointer">
              <ArrowLeft className="size-5" /> Change number
            </button>
            <h1 className="text-3xl font-semibold mb-1">Enter the code</h1>
            <p className="text-muted mb-5">Sent to {fmtPhone(phone)}</p>
            <label htmlFor="code" className="sr-only">6-digit code</label>
            <input
              id="code"
              ref={codeRef}
              className={cx(input, 'text-center tracking-[0.5em] font-semibold text-2xl')}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••••"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <p className="mt-2 text-sm text-muted">Demo: no SMS is sent. Any 6 digits work.</p>
            {error && <p role="alert" className="mt-2 text-rose font-semibold">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full mt-5 min-h-14 text-lg">
              <KeyRound className="size-5" /> {busy ? 'Checking…' : 'Continue'}
            </Button>
            <button
              type="button"
              disabled={resendIn > 0}
              onClick={() => void api.sendCode(phone).then(() => setResendIn(30))}
              className="w-full mt-3 min-h-12 text-link font-semibold disabled:text-muted cursor-pointer disabled:cursor-default"
            >
              {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send the code again'}
            </button>
          </form>
        )}

        {step === 'new' && (
          <form onSubmit={finish} noValidate>
            <h1 className="text-3xl font-semibold mb-1">Welcome!</h1>
            <p className="text-muted mb-5">This number is new to Heirloom.</p>
            <label htmlFor="name" className="block font-semibold mb-1.5">What does the family call you?</label>
            <input id="name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Riya, Chhotu, Papa…" autoComplete="given-name" />

            <fieldset className="mt-6">
              <legend className="font-semibold mb-2">Your family</legend>
              <div className="grid grid-cols-2 gap-2" role="radiogroup">
                {(['join', 'start'] as const).map((h) => (
                  <label key={h} className="cursor-pointer">
                    <input type="radio" name="how" className="peer sr-only" checked={how === h} onChange={() => setHow(h)} />
                    <span className="flex items-center justify-center text-center rounded-2xl border-2 border-line px-3 min-h-14 font-semibold peer-checked:border-link peer-checked:bg-primary-soft peer-checked:text-link peer-focus-visible:outline-3 peer-focus-visible:outline-link">
                      {h === 'join' ? 'I have an invite code' : 'Start a new family'}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {how === 'join' ? (
              <div className="mt-4">
                <label htmlFor="invite" className="block font-semibold mb-1.5">Invite code</label>
                <input
                  id="invite"
                  className={cx(input, 'uppercase tracking-widest')}
                  value={invite}
                  onChange={(e) => setInvite(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="K7Q2MX"
                  autoComplete="off"
                />
                <p className="text-sm text-muted mt-1">It's in the WhatsApp message from your family.</p>
              </div>
            ) : (
              <div className="mt-4">
                <label htmlFor="fam" className="block font-semibold mb-1.5">Name your family kitchen</label>
                <input id="fam" className={input} value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="The Sharma Kitchen" />
                <p className="text-sm text-muted mt-1">You'll be its admin. In this demo, this replaces the sample kitchen.</p>
              </div>
            )}
            {error && <p role="alert" className="mt-3 text-rose font-semibold">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full mt-6 min-h-14 text-lg">
              {how === 'join' ? 'Join the family' : 'Create our kitchen'}
            </Button>
          </form>
        )}
      </Card>

      {step === 'phone' && api.demo && (
        <Card className="w-full max-w-md p-6 mt-6 bg-feature border-transparent">
          <p className="font-semibold flex items-center gap-2 mb-1">
            <Sparkles className="size-5 text-link" aria-hidden /> Try the demo
          </p>
          <p className="text-muted mb-4">Sign in as someone in the Sharma family. Each role sees a little more or less.</p>
          <div className="flex flex-col gap-2">
            {demoMembers.map((m) => (
              <button
                key={m.id}
                onClick={async () => {
                  const live = await api.demo?.signInAs(m.phone)
                  if (!live) return setDemoGone(true)
                  nav(next, { replace: true })
                }}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface border-2 border-line hover:border-link px-4 min-h-14 text-left cursor-pointer"
              >
                <span className="font-semibold text-lg">{m.name}</span>
                <Pill tone={m.role === 'admin' ? 'primary' : m.role === 'contributor' ? 'leaf' : 'neutral'}>{roleInfo[m.role].label}</Pill>
              </button>
            ))}
          </div>
          {demoGone && (
            <div role="alert" className="mt-4 rounded-2xl bg-surface p-4">
              <p className="font-semibold">The sample family was replaced by a new kitchen on this device.</p>
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  if (!confirm('Bring back the sample Sharma kitchen? Recipes and people added on this device will be removed.')) return
                  void api.demo?.reset().then(() => setDemoGone(false))
                }}
              >
                Bring back the sample family
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
