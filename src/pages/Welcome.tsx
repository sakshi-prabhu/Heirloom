import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, KeyRound, Phone, Sparkles } from 'lucide-react'
import { useAccount } from '../data/store'
import { api, errorText } from '../api'
import { Button, Card } from '../components/ui'
import Logo from '../components/Logo'
import { cx } from '../lib/cx'

// Sign in with a phone number and a one-time code (Cognito later; elders find SMS codes easier than passwords).
// Every account is one person with their own kitchen. A new number makes a new account.
// MOCK (api/mock.ts): no SMS is sent; any 6 digits are accepted.
const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-14 text-xl text-ink focus:border-link focus:outline-none'
const fmtPhone = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`

type Step = 'phone' | 'code' | 'new'

export default function Welcome() {
  const [q] = useSearchParams()
  const nav = useNavigate()
  const me = useAccount()
  const next = q.get('next')?.startsWith('/') ? q.get('next')! : '/'
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [kitchen, setKitchen] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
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
      const { account } = await api.verifyCode(phone, code)
      if (account) nav(next, { replace: true })
      else setStep('new')
    })
  }

  const create = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Please tell us your name.')
    void run(async () => {
      await api.createAccount(name, kitchen, phone)
      nav(next, { replace: true })
    })
  }

  return (
    <div className="min-h-dvh bg-menu flex flex-col items-center px-4 py-8 sm:py-14">
      <Logo to="/welcome" />
      <p className="mt-3 mb-8 text-muted text-lg text-center">Your family's recipes, in the voices that taught them.</p>

      <Card className="w-full max-w-md p-6 sm:p-8">
        {step === 'phone' && (
          <form onSubmit={sendCode} noValidate>
            <h1 className="text-3xl font-semibold mb-1">Sign in</h1>
            <p className="text-muted mb-5">New here? Same steps: we'll make your account. No password to remember.</p>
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
            <p className="text-muted mb-5">Sent by SMS to {fmtPhone(phone)}</p>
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
          <form onSubmit={create} noValidate>
            <h1 className="text-3xl font-semibold mb-1">Welcome!</h1>
            <p className="text-muted mb-5">Let's make your own Heirloom kitchen.</p>
            <label htmlFor="name" className="block font-semibold mb-1.5">Your name</label>
            <input id="name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Riya" autoComplete="given-name" />
            <label htmlFor="kitchen" className="block font-semibold mb-1.5 mt-5">
              Name your kitchen <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="kitchen" className={input} value={kitchen} onChange={(e) => setKitchen(e.target.value)} placeholder={name.trim() ? `${name.trim()}'s Kitchen` : 'The Sharma Kitchen'} />
            {error && <p role="alert" className="mt-3 text-rose font-semibold">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full mt-6 min-h-14 text-lg">
              {busy ? 'Making it…' : 'Create my kitchen'}
            </Button>
          </form>
        )}
      </Card>

      {step === 'phone' && api.demo && (
        <Card className="w-full max-w-md p-6 mt-6 bg-feature border-transparent">
          <p className="font-semibold flex items-center gap-2 mb-1">
            <Sparkles className="size-5 text-link" aria-hidden /> Try the demo
          </p>
          <p className="text-muted mb-4">Open Riya's sample kitchen, with Dadi's and Nani's recipes already in it.</p>
          <Button
            variant="secondary"
            className="w-full min-h-14 text-lg bg-surface"
            onClick={() => void api.demo?.signIn().then(() => nav(next, { replace: true }))}
          >
            Open the demo as Riya
          </Button>
        </Card>
      )}
    </div>
  )
}
