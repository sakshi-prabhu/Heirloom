import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Circle, Flower2, Mic, RotateCcw, ShieldCheck, Square } from 'lucide-react'
import { fmtTime, voiceLabel, type Profile } from '../data/mock'
import { useProfile } from '../data/store'
import { api, errorText } from '../api'
import { useCan } from '../data/roles'
import { useRecorder } from '../lib/recorder'
import { Avatar, Button, Card, Pill } from '../components/ui'
import { cx } from '../lib/cx'
import { LevelMeter, MicHelp, Playback, SavedRecording } from '../components/media'
import NotFound from './NotFound'

// Consent before cloning (product principle 2). No voice model is made until the elder says yes in their own words,
// or, for an elder who has passed away, an admin confirms the family's right to use the recordings (Remembrance mode).
// Revocable at any time.

const PROMISES = [
  'Every answer in their voice is marked "AI voice".',
  'It only says what they recorded. Anything else is read by a different, neutral voice.',
  'The voice can never be downloaded or shared outside the family.',
  'It is never used to train anyone\'s AI.',
  'You can switch it off at any time, and the voice is deleted.',
]

export default function Voice() {
  const { id } = useParams()
  const p = useProfile(id)
  if (!p) return <NotFound />
  return <VoicePage key={p.id} p={p} />
}

function VoicePage({ p }: { p: Profile }) {
  const isAdmin = useCan('consent')
  const v = voiceLabel[p.voiceStatus]

  return (
    <>
      <Link to={`/profile/${p.id}`} className="inline-flex items-center gap-2 text-link font-semibold mb-4 min-h-12">
        <ArrowLeft className="size-5" /> {p.name}'s kitchen
      </Link>
      <header className="flex flex-wrap items-center gap-4 mb-6">
        <Avatar profile={p} size="lg" />
        <div className="flex-1 min-w-48">
          <h1 className="text-3xl sm:text-4xl font-semibold">{p.name}'s voice</h1>
          <Pill tone={v.tone} className="mt-2">{v.text}</Pill>
        </div>
      </header>

      {p.consent ? <ConsentOnFile p={p} isAdmin={isAdmin} /> : isAdmin ? <GetConsent p={p} /> : (
        <Card className="p-6 max-w-2xl">
          <p className="text-lg">{p.name}'s answers are text only for now. A family admin can ask {p.name} for permission to use their voice.</p>
        </Card>
      )}
    </>
  )
}

function ConsentOnFile({ p, isAdmin }: { p: Profile; isAdmin: boolean }) {
  const c = p.consent!
  const date = new Date(c.recordedOn + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <Card className="p-6 bg-leaf-soft border-transparent">
        <p className="flex items-center gap-2 font-semibold text-leaf text-lg">
          <BadgeCheck className="size-6" aria-hidden />
          {c.mode === 'spoken' ? `${p.name} gave permission on ${date}` : `Remembrance mode, confirmed on ${date}`}
        </p>
        <p className="mt-2">
          {c.mode === 'spoken'
            ? <>{c.confirmedBy} was there and heard {p.name} say it freely.</>
            : <>{c.confirmedBy}, a family admin, confirmed the family has the right to use {p.name}'s recordings.</>}
        </p>
        {c.line && <blockquote className="mt-4 border-l-4 border-leaf pl-4 font-display italic text-lg">"{c.line}"</blockquote>}
        {c.recordingId && (
          <div className="mt-4">
            <p className="font-semibold mb-2">Their words</p>
            <SavedRecording id={c.recordingId} />
          </div>
        )}
      </Card>

      {p.voiceStatus === 'consent-recorded' && (
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-1">What happens next</h2>
          <p>Heirloom learns {p.name}'s voice from their recordings. Until it's ready, answers are shown as text. (In this demo nothing is sent anywhere yet.)</p>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-3">Our promises</h2>
        <Promises />
      </Card>

      {isAdmin && (
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-1">Switch the voice off</h2>
          <p className="text-muted mb-4">Deletes {p.name}'s voice and this permission. Their recipes stay. Answers go back to text only.</p>
          <Button
            variant="secondary"
            onClick={() => confirm(`Switch off ${p.name}'s voice and delete it? You can ask again later.`) && void api.withdrawConsent(p.id)}
          >
            Switch off and delete the voice
          </Button>
        </Card>
      )}
    </div>
  )
}

function Promises() {
  return (
    <ul className="flex flex-col gap-3">
      {PROMISES.map((t) => (
        <li key={t} className="flex gap-3">
          <ShieldCheck className="size-6 text-link shrink-0" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

type Lang = 'hi' | 'en'

function consentLine(p: Profile, lang: Lang, verb: 'f' | 'm') {
  const who = p.relation && p.relation !== p.name ? p.relation : p.name
  if (lang === 'en') return `I, ${who}, agree that Heirloom may use my voice to tell my recipes to my family. I know I can take this back at any time.`
  const [deti, sakti] = verb === 'f' ? ['deti', 'sakti'] : ['deta', 'sakta']
  return `Main, ${who}, apni marzi se Heirloom ko ijazat ${deti} hoon ki meri awaaz mein mere parivaar ko meri recipes sunayi jaayein. Main jab chahoon, yeh ijazat wapas le ${sakti} hoon.`
}

function GetConsent({ p }: { p: Profile }) {
  const [mode, setMode] = useState<'spoken' | 'remembrance'>('spoken')
  const choice = (m: typeof mode, title: string, text: string, Icon: typeof Mic) => (
    <label className="cursor-pointer">
      <input type="radio" name="mode" className="peer sr-only" checked={mode === m} onChange={() => setMode(m)} />
      <span className="flex gap-3 h-full rounded-2xl border-2 border-line p-4 peer-checked:border-link peer-checked:bg-primary-soft peer-focus-visible:outline-3 peer-focus-visible:outline-link">
        <Icon className="size-6 text-link shrink-0" aria-hidden />
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-muted text-sm">{text}</span>
        </span>
      </span>
    </label>
  )

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <Card className="p-6">
        <p className="text-lg">
          Heirloom can learn {p.name}'s voice, so answers sound like {p.name}. Before that, {p.name} has to say yes, in their own words.
        </p>
        <h2 className="text-xl font-semibold mt-5 mb-3">Our promises</h2>
        <Promises />
      </Card>

      <fieldset>
        <legend className="text-xl font-semibold mb-3">Who is giving permission?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {choice('spoken', `${p.name} will say it`, 'Record them reading or repeating one short line.', Mic)}
          {choice('remembrance', `${p.name} has passed away`, 'Remembrance mode: an admin confirms the family may use their recordings.', Flower2)}
        </div>
      </fieldset>

      {mode === 'spoken' ? <SpokenConsent p={p} /> : <RemembranceConsent p={p} />}
    </div>
  )
}

function SpokenConsent({ p }: { p: Profile }) {
  const rec = useRecorder('audio', { maxSecs: 90 })
  const [lang, setLang] = useState<Lang>('hi')
  const [verb, setVerb] = useState<'f' | 'm'>('f')
  const [heard, setHeard] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const line = consentLine(p, lang, verb)
  const live = rec.state === 'recording' || rec.state === 'paused'
  const pill = (on: boolean) =>
    cx('rounded-full border-2 px-4 min-h-11 font-semibold cursor-pointer', on ? 'border-link bg-primary-soft text-link' : 'border-line bg-surface hover:border-link')

  const save = async () => {
    if (!rec.result) return
    if (!heard) return setError(`Please tick the box to confirm you heard ${p.name} say it.`)
    setSaving(true)
    try {
      const { blob, mime, secs } = rec.result
      const recordingId = await api.uploadMedia(blob, { mime, secs, kind: 'audio' })
      await api.recordConsent(p.id, { mode: 'spoken', recordingId, line })
      rec.close()
    } catch (e) {
      setSaving(false)
      setError(errorText(e))
    }
  }

  return (
    <Card className="p-6 flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-semibold mb-2">1. The line to say</h2>
        <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Language">
          <button type="button" className={pill(lang === 'hi')} aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>Hindi</button>
          <button type="button" className={pill(lang === 'en')} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
          {lang === 'hi' && (
            <>
              <span className="w-px bg-line mx-1" aria-hidden />
              <button type="button" className={pill(verb === 'f')} aria-pressed={verb === 'f'} onClick={() => setVerb('f')}>"deti hoon"</button>
              <button type="button" className={pill(verb === 'm')} aria-pressed={verb === 'm'} onClick={() => setVerb('m')}>"deta hoon"</button>
            </>
          )}
        </div>
        <blockquote className="rounded-2xl bg-feature p-5 font-display text-2xl leading-snug">"{line}"</blockquote>
        <p className="text-muted mt-2">They can read it, or repeat it after you. Their own words are fine too, as long as the meaning is the same.</p>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-3">2. Record {p.name} saying it</h2>
        <MicHelp state={rec.state} kind="audio" onRetry={rec.open} />
        {rec.state === 'done' && rec.result ? (
          <div className="flex flex-col gap-3">
            <Playback src={rec.result.url} kind="audio" />
            <Button variant="secondary" className="self-start" onClick={rec.discard}><RotateCcw className="size-5" /> Record again</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {live ? (
              <Button onClick={() => void rec.stop()} className="min-h-14 px-6 text-lg"><Square className="size-5" /> Stop · {fmtTime(rec.secs)}</Button>
            ) : (
              <Button onClick={() => void rec.start()} disabled={rec.state === 'asking'} className="min-h-14 px-6 text-lg">
                <Circle className="size-5 fill-rose text-rose" /> Start recording
              </Button>
            )}
            {rec.stream && <LevelMeter stream={rec.stream} bars={14} />}
          </div>
        )}
      </div>

      {rec.result && (
        <div>
          <h2 className="text-xl font-semibold mb-3">3. Confirm</h2>
          <label className="flex gap-3 items-start cursor-pointer">
            <input type="checkbox" checked={heard} onChange={(e) => (setHeard(e.target.checked), setError(''))} className="size-6 mt-0.5 accent-[var(--link)] shrink-0" />
            <span>I was with {p.name}. They understood what this means and said it freely.</span>
          </label>
          {error && <p role="alert" className="mt-3 text-rose font-semibold">{error}</p>}
          <Button onClick={save} disabled={saving} className="mt-4 min-h-14 px-8 text-lg">{saving ? 'Saving…' : 'Save permission'}</Button>
        </div>
      )}
    </Card>
  )
}

function RemembranceConsent({ p }: { p: Profile }) {
  const [right, setRight] = useState(false)
  const [family, setFamily] = useState(false)
  const [sign, setSign] = useState('')
  const [error, setError] = useState('')
  const save = () => {
    if (!right || !family) return setError('Please tick both boxes.')
    if (sign.trim().length < 2) return setError('Type your full name to sign.')
    api
      .recordConsent(p.id, { mode: 'remembrance', line: `Confirmed by ${sign.trim()}, for the family, in memory of ${p.relation || p.name}.` })
      .catch((e) => setError(errorText(e)))
  }
  const box = (checked: boolean, set: (v: boolean) => void, text: string) => (
    <label className="flex gap-3 items-start cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => (set(e.target.checked), setError(''))} className="size-6 mt-0.5 accent-[var(--link)] shrink-0" />
      <span>{text}</span>
    </label>
  )
  return (
    <Card className="p-6 flex flex-col gap-4">
      <p className="text-lg">We're sorry. Heirloom can keep {p.name}'s voice for the family, from the recordings you already have.</p>
      {box(right, setRight, `Our family has the right to use ${p.name}'s recordings, and nobody close to ${p.name} objects.`)}
      {box(family, setFamily, `I understand ${p.name}'s voice will only say what ${p.name} recorded, and it can be switched off at any time.`)}
      <div>
        <label htmlFor="sign" className="block font-semibold mb-1.5">Your full name</label>
        <input id="sign" value={sign} onChange={(e) => setSign(e.target.value)} autoComplete="name" className="w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none" />
      </div>
      {error && <p role="alert" className="text-rose font-semibold">{error}</p>}
      <Button onClick={save} className="self-start min-h-14 px-8 text-lg">Turn on Remembrance mode</Button>
    </Card>
  )
}
