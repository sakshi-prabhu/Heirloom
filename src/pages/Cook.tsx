import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RotateCcw, X, Play, Mic, MicOff } from 'lucide-react'
import { fmtTime, type Step } from '../data/mock'
import { useProfile, useRecipe } from '../data/store'
import { canListen, canSpeak, listen, speak, stopSpeaking } from '../lib/speech'
import { Button, cx } from '../components/ui'
import NotFound from './NotFound'

// Spoken commands, Hinglish and English. Matched on whole words in what the browser heard.
const COMMANDS: { cmd: 'next' | 'back' | 'repeat'; words: RegExp }[] = [
  { cmd: 'repeat', words: /\b(dobara|dubara|phir se|fir se|repeat|again)\b/ },
  { cmd: 'back', words: /\b(peeche|piche|pichhe|peechhe|back|previous|wapas|vapas)\b/ },
  { cmd: 'next', words: /\b(aage|aagey|aagay|age|agla|agle|next|aur batao)\b/ },
]
const LABEL = { next: 'Aage (next)', back: 'Peeche (back)', repeat: 'Dobara (repeat)' }

const stepAloud = (s: Step) => [s.text, s.cueEn && `Tip: ${s.cueEn}`].filter(Boolean).join('. ')

// Cooking mode: one step at a time, huge text, screen kept awake.
// Hands-free: say "aage" / "peeche" / "dobara" (browser speech recognition, where available).
// Repeat reads the step aloud in the phone's computer voice (not the elder's voice).
export default function Cook() {
  const { id } = useParams()
  const r = useRecipe(id)
  const p = useProfile(r?.profileId)
  const [i, setI] = useState(0)
  const [voiceOn, setVoiceOn] = useState(false)
  const [voiceMsg, setVoiceMsg] = useState('')
  const [lastCmd, setLastCmd] = useState('')
  const [reading, setReading] = useState(false)
  const stepRef = useRef<Step | undefined>(undefined)
  useEffect(() => {
    stepRef.current = r?.steps[i]
  }, [r, i])

  // Keep the screen awake while cooking (supported in most modern browsers)
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => void lock?.release()
  }, [])

  // Keyboard: arrows for tablets with keyboards / desktop demo
  useEffect(() => {
    if (!r) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, r.steps.length - 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [r])

  const readStep = () => {
    const s = stepRef.current
    if (!s) return
    setReading(true)
    speak(stepAloud(s), { onEnd: () => setReading(false) })
  }

  // Stop reading when the step changes or the page closes (cancelling fires onEnd, which clears `reading`)
  useEffect(() => void stopSpeaking(), [i])
  useEffect(() => () => void stopSpeaking(), [])

  // Listen for commands while voice is on
  const total = r?.steps.length ?? 0
  useEffect(() => {
    if (!voiceOn || !total) return
    const stop = listen({
      lang: 'en-IN',
      continuous: true,
      onPhrase: (phrase) => {
        const said = phrase.toLowerCase()
        const hit = COMMANDS.find((c) => c.words.test(said))
        if (!hit) return
        setLastCmd(`${LABEL[hit.cmd]} · ${Date.now()}`) // timestamp so the same command twice still flashes
        if (hit.cmd === 'next') setI((x) => Math.min(x + 1, total - 1))
        if (hit.cmd === 'back') setI((x) => Math.max(x - 1, 0))
        if (hit.cmd === 'repeat') readStep()
      },
      onError: (kind) => {
        if (kind === 'other') return
        setVoiceOn(false)
        setVoiceMsg(
          kind === 'not-allowed'
            ? 'Heirloom isn\'t allowed to use the microphone. Allow it from the lock icon next to the web address.'
            : 'Voice commands need the internet in this browser. Use the buttons for now.',
        )
      },
    })
    return stop
    // readStep reads the latest step through a ref, so it doesn't need to restart listening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceOn, total])

  // Clear the "heard: aage" flash after a moment
  useEffect(() => {
    if (!lastCmd) return
    const t = setTimeout(() => setLastCmd(''), 1800)
    return () => clearTimeout(t)
  }, [lastCmd])

  if (!r || !p) return <NotFound />
  const s = r.steps[i]
  const last = i === r.steps.length - 1

  return (
    <div className="fixed inset-0 z-30 bg-bg flex flex-col">
      <header className="flex items-center justify-between gap-4 px-4 sm:px-8 py-4 border-b border-line">
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold truncate">{r.title}</p>
          <p className="text-muted">Step {i + 1} of {r.steps.length}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canListen() && (
            <button
              onClick={() => {
                setVoiceMsg('')
                setVoiceOn((v) => !v)
              }}
              aria-pressed={voiceOn}
              className={cx(
                'inline-flex items-center gap-2 rounded-2xl px-4 min-h-12 font-semibold border-2 cursor-pointer',
                voiceOn ? 'bg-primary border-primary-edge text-on-primary listening' : 'bg-surface border-line hover:border-link',
              )}
            >
              {voiceOn ? <Mic className="size-5" aria-hidden /> : <MicOff className="size-5" aria-hidden />}
              <span className="hidden sm:inline">{voiceOn ? 'Listening' : 'Hands-free'}</span>
              <span className="sm:hidden">{voiceOn ? 'On' : 'Voice'}</span>
            </button>
          )}
          <Link to={`/recipe/${r.id}`} aria-label="Leave cooking mode" className="min-h-12 min-w-12 grid place-items-center rounded-2xl hover:bg-sunk">
            <X className="size-7" />
          </Link>
        </div>
      </header>

      {(voiceOn || voiceMsg) && (
        <div className={cx('px-4 sm:px-8 py-2 text-center font-semibold', voiceMsg ? 'bg-rose-soft text-rose' : 'bg-feature text-link')} aria-live="polite">
          {voiceMsg ||
            (lastCmd ? `Heard: ${lastCmd.split(' · ')[0]}` : 'Say "aage" for next, "peeche" to go back, "dobara" to hear it again')}
        </div>
      )}

      <div className="h-2 bg-sunk" aria-hidden>
        <div className="h-full bg-primary-edge transition-all" style={{ width: `${((i + 1) / r.steps.length) * 100}%` }} />
      </div>

      <main className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 flex flex-col justify-center max-w-4xl mx-auto w-full" aria-live="polite">
        <p className="text-3xl sm:text-5xl font-semibold leading-tight font-display">{s.text}</p>
        {s.cue && (
          <div className="mt-8 rounded-3xl bg-feature p-6">
            <p className="text-sm font-bold uppercase tracking-wide text-link mb-1">{p.name} says</p>
            <p className="font-display italic text-2xl sm:text-3xl">"{s.cue}"</p>
            <p className="text-muted text-lg mt-1">{s.cueEn}</p>
          </div>
        )}
        {s.clip && (
          <button className="mt-6 self-start inline-flex items-center gap-2 rounded-full bg-sunk hover:bg-primary-soft hover:text-link px-5 min-h-12 font-semibold cursor-pointer">
            <Play className="size-5" aria-hidden /> Hear {p.name} · {fmtTime(s.clip[0])}–{fmtTime(s.clip[1])}
          </button>
        )}
      </main>

      <footer className="grid grid-cols-[1fr_auto_1fr] gap-3 px-4 sm:px-8 py-4 border-t border-line pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button variant="secondary" className="min-h-16 text-lg" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ChevronLeft className="size-6" /> Back
        </Button>
        <Button
          variant="ghost"
          className={cx('min-h-16', reading && 'bg-primary-soft')}
          aria-label={reading ? 'Stop reading' : 'Read this step aloud (dobara bolo)'}
          title="Reads the step aloud in the phone's voice"
          disabled={!canSpeak()}
          onClick={() => (reading ? (stopSpeaking(), setReading(false)) : readStep())}
        >
          <RotateCcw className={cx('size-6', reading && 'animate-spin [animation-duration:2s]')} />
        </Button>
        {last ? (
          <Link to={`/recipe/${r.id}`} className="inline-flex items-center justify-center rounded-2xl bg-leaf text-surface font-semibold min-h-16 text-lg px-5">
            Done!
          </Link>
        ) : (
          <Button className="min-h-16 text-lg" onClick={() => setI(i + 1)}>
            Aage <ChevronRight className="size-6" />
          </Button>
        )}
      </footer>
    </div>
  )
}
