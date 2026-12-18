import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Globe, Loader2, Mic, Pause, Play, Square } from 'lucide-react'
import { useProfile } from '../data/store'
import { fmtTime, getRecipe, matchTurn, talkScript, webAnswer, type Rung, type ScriptedTurn } from '../data/mock'
import { useRecorder } from '../lib/recorder'
import { canListen, listen } from '../lib/speech'
import { Avatar, Button, Pill, RungBadge, cx } from '../components/ui'
import { LevelMeter, MicHelp } from '../components/media'
import NotFound from './NotFound'

interface Msg {
  from: 'you' | 'elder' | 'narrator'
  text: string
  sub?: string
  rung?: Rung
  source?: { recipeId: string; step: number }
  offerWeb?: boolean
  voice?: { url: string; secs: number } // your recorded question
}

const MAX_QUESTION_SECS = 30

// The mic is REAL: your question is recorded (MediaRecorder) and, where the browser can, written out live
// (Web Speech API). The replies are still the scripted demo from mock.ts, picked by keywords.
// Later: WebSocket → Transcribe streaming → persona agent over approved recipes → cloned voice.
export default function Talk() {
  const { id } = useParams()
  const p = useProfile(id)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [phase, setPhase] = useState<'idle' | 'listening' | 'thinking'>('idle')
  const [heard, setHeard] = useState('')
  const [turn, setTurn] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)
  // Stopped by itself (time limit, or the mic was cut off): treat it like tapping stop
  const rec = useRecorder('audio', { maxSecs: MAX_QUESTION_SECS, onAutoStop: () => void endTalkRef.current?.() })
  const endTalkRef = useRef<(() => Promise<void>) | null>(null)
  const said = useRef('')
  const stopListening = useRef<(() => void) | null>(null)
  const speechDone = useRef<Promise<void>>(Promise.resolve())
  const urls = useRef<string[]>([])

  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [msgs, phase])
  // Free the recorded questions when leaving the page
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const reply = useCallback((t: ScriptedTurn) => {
    setPhase('thinking')
    setTimeout(() => {
      setMsgs((m) => [...m, { from: 'elder', text: t.reply, sub: t.replyEn, rung: t.rung, source: t.source, offerWeb: t.offerWeb }])
      setPhase('idle')
    }, 700)
  }, [])

  const endTalk = useCallback(async () => {
    setPhase('thinking')
    stopListening.current?.()
    stopListening.current = null
    const [r] = await Promise.all([rec.stop(), Promise.race([speechDone.current, new Promise((ok) => setTimeout(ok, 1500))])])
    rec.close() // turn the mic (and the phone's red mic dot) off between questions
    const text = said.current.trim()
    let voice: Msg['voice']
    if (r) {
      const url = URL.createObjectURL(r.blob) // our own copy: the recorder frees its URL on the next question
      urls.current.push(url)
      voice = { url, secs: r.secs }
    }
    if (!text && !voice) return setPhase('idle')
    setMsgs((m) => [...m, { from: 'you', text, voice }])
    // No words (browser can't transcribe, or it missed them): carry on with the demo script in order
    if (text) reply(matchTurn(text))
    else {
      reply(talkScript[turn % talkScript.length])
      setTurn((x) => x + 1)
    }
  }, [rec, reply, turn])

  useEffect(() => {
    endTalkRef.current = endTalk
  }, [endTalk])

  if (!p) return <NotFound />

  const startTalk = async () => {
    const s = await rec.open()
    if (!s || !(await rec.start(s))) return
    said.current = ''
    setHeard('')
    setPhase('listening')
    if (canListen()) {
      speechDone.current = new Promise<void>((done) => {
        stopListening.current = listen({
          lang: 'en-IN',
          onText: (t) => {
            said.current = t
            setHeard(t)
          },
          onEnd: done,
          onError: () => done(),
        })
      })
    }
  }

  const toggleMic = () => {
    if (phase === 'idle') void startTalk()
    else if (phase === 'listening') void endTalk()
  }

  const ask = (i: number) => {
    if (phase !== 'idle') return
    const t = talkScript[i % talkScript.length]
    setMsgs((m) => [...m, { from: 'you', text: t.ask }])
    reply(t)
    setTurn(i + 1)
  }

  const acceptWeb = (idx: number) => {
    setMsgs((m) => [
      ...m.map((x, i) => (i === idx ? { ...x, offerWeb: false } : x)),
      { from: 'narrator', text: webAnswer.reply, rung: 'narrator' },
    ])
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-14rem)] lg:min-h-[calc(100dvh-5rem)]">
      <Link to={`/profile/${p.id}`} className="inline-flex items-center gap-2 text-link font-semibold min-h-12 self-start">
        <ArrowLeft className="size-5" /> {p.name}'s kitchen
      </Link>

      <div className="flex items-center gap-4 my-4">
        <Avatar profile={p} size="lg" />
        <div>
          <h1 className="text-3xl font-semibold">Talk to {p.name}</h1>
          <p className="text-muted">{p.name} answers only from what they taught. Speak in Hindi, English or both.</p>
        </div>
      </div>

      {p.voiceStatus !== 'ready' && (
        <p className="rounded-2xl bg-sunk px-4 py-3">
          {p.voiceStatus === 'none' ? (
            <>
              Answers are text only: {p.name} hasn't given permission to use their voice.{' '}
              <Link to={`/profile/${p.id}/voice`} className="text-link font-semibold underline">Ask {p.name}</Link>
            </>
          ) : (
            <>{p.name}'s voice is being prepared. Answers are text until it's ready.</>
          )}
        </p>
      )}

      <div aria-live="polite" className="flex-1 flex flex-col gap-4 py-4">
        {msgs.length === 0 && (
          <div className="text-center text-muted py-8">
            <p className="font-display text-2xl text-ink mb-2">"Haan beta, bolo…"</p>
            <p>Tap the big button and ask her anything about her recipes.</p>
          </div>
        )}

        {msgs.map((m, i) =>
          m.from === 'you' ? (
            <div key={i} className="self-end max-w-[85%] rounded-3xl rounded-br-md bg-primary text-on-primary px-5 py-3 text-lg">
              {m.text ? m.text : <span className="italic">Your question</span>}
              {m.voice && <VoiceNote {...m.voice} />}
            </div>
          ) : (
            <div
              key={i}
              className={cx(
                'self-start max-w-[90%] rounded-3xl rounded-bl-md px-5 py-4 border',
                m.from === 'narrator' ? 'bg-indigo-soft border-transparent' : 'bg-surface border-line shadow-card',
              )}
            >
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-semibold">{m.from === 'narrator' ? 'Narrator' : p.name}</span>
                {m.rung && <RungBadge rung={m.rung} />}
                {m.from === 'elder' && <Pill className="text-xs">{p.voiceStatus === 'ready' ? 'AI voice' : 'Text only'}</Pill>}
              </div>
              <p className={cx('text-lg', m.from === 'elder' && 'font-display')}>{m.text}</p>
              {m.sub && <p className="text-muted mt-1">{m.sub}</p>}
              {m.source && (
                <Link
                  to={`/recipe/${m.source.recipeId}`}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-sunk hover:bg-primary-soft hover:text-link px-4 min-h-11 font-semibold"
                >
                  <Play className="size-4" aria-hidden /> Play her original · {getRecipe(m.source.recipeId)?.title}, step {m.source.step}
                </Link>
              )}
              {m.offerWeb && (
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button onClick={() => acceptWeb(i)}>
                    <Globe className="size-5" /> Yes, look it up
                  </Button>
                  <Button variant="secondary" onClick={() => setMsgs((x) => x.map((y, j) => (j === i ? { ...y, offerWeb: false } : y)))}>
                    No, thanks
                  </Button>
                </div>
              )}
              {m.from === 'narrator' && <p className="text-sm text-indigo mt-2">Not {p.name}'s recipe. Save it only if a family member confirms.</p>}
            </div>
          ),
        )}
        {phase === 'thinking' && (
          <div className="self-start inline-flex items-center gap-2 rounded-3xl rounded-bl-md bg-surface border border-line px-5 py-3 text-muted" role="status">
            <Loader2 className="size-5 animate-spin" aria-hidden /> {p.name} is thinking…
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Big mic — the main control. Sits above the mobile nav. */}
      <div className={cx('flex flex-col items-center gap-3 pt-4 pb-2 bg-bg', msgs.length > 0 && 'sticky bottom-16 lg:bottom-0')}>
        {/* One scrollable row on phones so the chips never cover the chat */}
        <div className="flex gap-2 w-full overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible">
          {talkScript.map((t, i) => (
            <button key={i} onClick={() => ask(i)} disabled={phase !== 'idle'} className="shrink-0 disabled:opacity-50 rounded-full bg-surface border border-line px-4 min-h-11 text-sm font-semibold hover:border-link cursor-pointer">
              {t.ask}
            </button>
          ))}
        </div>
        <div className="w-full max-w-xl">
          <MicHelp state={rec.state} kind="audio" onRetry={() => void startTalk()}>
            <p className="text-sm self-center">You can still tap a question above.</p>
          </MicHelp>
        </div>

        {phase === 'listening' && (
          <div className="flex flex-col items-center gap-2 max-w-xl text-center" aria-live="polite">
            {rec.stream && <LevelMeter stream={rec.stream} bars={14} />}
            <p className={cx('text-lg', heard ? 'text-ink' : 'text-muted')}>
              {heard || (canListen() ? 'Speak now…' : 'Speak now. This browser can\'t show the words, but your voice is recorded.')}
            </p>
          </div>
        )}

        <button
          onClick={toggleMic}
          disabled={phase === 'thinking' || rec.state === 'asking'}
          aria-label={phase === 'listening' ? 'Stop. I have finished asking' : `Tap to ask ${p.name} a question`}
          className={cx(
            'size-24 rounded-full grid place-items-center bg-primary text-on-primary border-2 border-primary-edge shadow-card cursor-pointer disabled:opacity-60 disabled:cursor-wait',
            phase === 'listening' && 'listening',
          )}
        >
          {phase === 'listening' ? <Square className="size-9" /> : <Mic className="size-10" />}
        </button>
        <p className="text-muted font-semibold">
          {rec.state === 'asking'
            ? 'Tap "Allow" to let Heirloom hear you'
            : phase === 'listening'
              ? `Sun rahi hoon… tap when you're done (${fmtTime(rec.secs)})`
              : phase === 'thinking'
                ? 'Ek minute, beta…'
                : 'Tap and speak'}
        </p>
      </div>
    </div>
  )
}

/** Play back your own recorded question. */
function VoiceNote({ url, secs }: { url: string; secs: number }) {
  const [playing, setPlaying] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => audio.current?.pause(), [])
  const toggle = () => {
    audio.current ??= Object.assign(new Audio(url), { onended: () => setPlaying(false) })
    if (playing) {
      audio.current.pause()
      setPlaying(false)
    } else {
      audio.current.currentTime = 0
      void audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }
  }
  return (
    <button onClick={toggle} className="mt-2 flex items-center gap-2 rounded-full bg-surface/70 hover:bg-surface px-3 min-h-10 text-base font-semibold cursor-pointer">
      {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      {playing ? 'Stop' : 'Hear your question'} · {fmtTime(secs)}
    </button>
  )
}
