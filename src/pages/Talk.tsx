import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Globe, Mic, Play, Square } from 'lucide-react'
import { useProfile } from '../data/store'
import { getRecipe, talkScript, webAnswer, type Rung } from '../data/mock'
import { Avatar, Button, Pill, RungBadge, cx } from '../components/ui'
import NotFound from './NotFound'

interface Msg {
  from: 'you' | 'elder' | 'narrator'
  text: string
  sub?: string
  rung?: Rung
  source?: { recipeId: string; step: number }
  offerWeb?: boolean
}

// FRONTEND-ONLY DEMO: the mic and replies are scripted from mock.ts.
// Later: WebSocket → Transcribe streaming → Dadi persona agent → voice clone.
export default function Talk() {
  const { id } = useParams()
  const p = useProfile(id)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [listening, setListening] = useState(false)
  const [turn, setTurn] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [msgs])

  if (!p) return <NotFound />

  const ask = (i: number) => {
    const t = talkScript[i % talkScript.length]
    setMsgs((m) => [
      ...m,
      { from: 'you', text: t.ask },
      { from: 'elder', text: t.reply, sub: t.replyEn, rung: t.rung, source: t.source, offerWeb: t.offerWeb },
    ])
    setTurn(i + 1)
  }

  const toggleMic = () => {
    if (listening) return
    setListening(true)
    setTimeout(() => {
      setListening(false)
      ask(turn)
    }, 1600)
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
          <p className="text-muted">She answers only from what she taught. Speak in Hindi, English or both.</p>
        </div>
      </div>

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
              {m.text}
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
                {m.from === 'elder' && <Pill className="text-xs">AI voice</Pill>}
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
        <div ref={endRef} />
      </div>

      {/* Big mic — the main control. Sits above the mobile nav. */}
      <div className={cx('flex flex-col items-center gap-3 pt-4 pb-2 bg-bg', msgs.length > 0 && 'sticky bottom-16 lg:bottom-0')}>
        {/* One scrollable row on phones so the chips never cover the chat */}
        <div className="flex gap-2 w-full overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible">
          {talkScript.map((t, i) => (
            <button key={i} onClick={() => ask(i)} className="shrink-0 rounded-full bg-surface border border-line px-4 min-h-11 text-sm font-semibold hover:border-link cursor-pointer">
              {t.ask}
            </button>
          ))}
        </div>
        <button
          onClick={toggleMic}
          aria-label={listening ? 'Listening' : `Hold to talk to ${p.name}`}
          className={cx(
            'size-24 rounded-full grid place-items-center bg-primary text-on-primary border-2 border-primary-edge shadow-card cursor-pointer',
            listening && 'listening',
          )}
        >
          {listening ? <Square className="size-9" /> : <Mic className="size-10" />}
        </button>
        <p className="text-muted font-semibold">{listening ? 'Sun rahi hoon… (listening)' : 'Tap and speak'}</p>
      </div>
    </div>
  )
}
