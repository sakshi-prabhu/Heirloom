import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Circle, Mic, Pause, RotateCcw, Send, Square, Video, Keyboard } from 'lucide-react'
import { fmtTime, type Profile } from '../data/mock'
import { createDraft, useProfile } from '../data/store'
import { saveRecording } from '../lib/media'
import { useRecorder, useWakeLock } from '../lib/recorder'
import { Button, ButtonLink, Card, PageHeader, cx } from '../components/ui'
import { LevelMeter, LivePreview, MicHelp, Playback } from '../components/media'
import NotFound from './NotFound'

// Flow 1, step 2: record them cooking (video) or talking (voice), for real, with MediaRecorder.
// The recording is kept on this device (IndexedDB) and attached to the draft.
// Later: upload to S3 with a presigned URL instead.
export default function Record() {
  const [q] = useSearchParams()
  const p = useProfile(q.get('elder') ?? undefined)
  const mode = q.get('mode') === 'voice' ? 'voice' : 'video'
  if (!p) return <NotFound />
  // key: switching video ↔ voice starts a fresh recorder
  return <Recorder key={mode} p={p} mode={mode} />
}

function Recorder({ p, mode }: { p: Profile; mode: 'video' | 'voice' }) {
  const { id: elderId, name } = p
  const nav = useNavigate()
  const kind = mode === 'video' ? 'video' : 'audio'
  const rec = useRecorder(kind)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(false)
  const live = rec.state === 'recording' || rec.state === 'paused'
  useWakeLock(rec.stream !== null) // a phone that goes to sleep stops the camera

  const Icon = mode === 'video' ? Video : Mic
  const tips =
    mode === 'video'
      ? ['Prop the phone up so the kadhai is in view.', 'Ask them to say amounts out loud: "ek katori", "do mutthi".', 'Let them explain how they know it is ready.', 'Keep Heirloom open. Switching apps can stop the recording.']
      : ['Sit close, away from the pressure cooker and the TV.', 'Ask them to say amounts out loud: "ek katori", "do mutthi".', 'Ask: "Kaise pata chalta hai ki ban gaya?"', 'Keep Heirloom open. Switching apps can stop the recording.']

  const send = async () => {
    if (!rec.result) return
    setSending(true)
    setSendError(false)
    try {
      const { blob, mime, secs } = rec.result
      const id = await saveRecording({ blob, mime, secs, kind })
      rec.close()
      nav(`/capture/processing?elder=${elderId}&mode=${mode}&rec=${id}`)
    } catch {
      // Phone storage full, or private browsing that blocks storage
      setSending(false)
      setSendError(true)
    }
  }

  const skipStorage = () => {
    // Still make the (mock) draft so the flow isn't a dead end, just without the recording
    rec.close()
    nav(`/review/${createDraft(p, mode).id}`)
  }

  const status =
    rec.state === 'idle' ? `Turn on the ${mode === 'video' ? 'camera' : 'microphone'} when ${name} is ready.`
    : rec.state === 'asking' ? 'Your phone is asking for permission. Tap "Allow".'
    : rec.state === 'ready' ? (mode === 'video' ? 'Camera is on. Check the kadhai is in the picture.' : 'Microphone is on. Say something to see the bars move.')
    : rec.state === 'recording' ? 'Recording… take your time.'
    : rec.state === 'paused' ? 'Paused. Tap Continue when ready.'
    : rec.state === 'done' ? 'Listen back. If it sounds right, send it.'
    : ''

  return (
    <>
      <Link to={`/capture?elder=${elderId}`} className="inline-flex items-center gap-2 text-link font-semibold mb-4 min-h-12">
        <ArrowLeft className="size-5" /> Back
      </Link>
      <PageHeader title={mode === 'video' ? `Film ${name} cooking` : `Record ${name}'s voice`} sub="Speak in any language. Hindi and Hinglish are fine." />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card className="p-6 sm:p-10 flex flex-col items-center gap-6 text-center">
          {/* Screen: live camera, sound bars, or the playback */}
          <div className="relative w-full aspect-video max-w-xl rounded-3xl bg-sunk overflow-hidden grid place-items-center">
            {rec.state === 'done' && rec.result ? (
              <Playback src={rec.result.url} kind={kind} className={kind === 'video' ? 'size-full object-contain bg-ink' : 'px-6'} />
            ) : rec.stream && kind === 'video' ? (
              <LivePreview stream={rec.stream} className="size-full object-cover" />
            ) : rec.stream ? (
              <div className="flex flex-col items-center gap-4">
                <Mic className={cx('size-16', live ? 'text-rose' : 'text-link')} aria-hidden />
                <LevelMeter stream={rec.stream} bars={16} />
              </div>
            ) : (
              <Icon className="size-16 text-muted" aria-hidden />
            )}
            {live && (
              <span className={cx('absolute top-3 left-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold', rec.state === 'recording' ? 'bg-rose-soft text-rose' : 'bg-surface text-muted')}>
                <span className={cx('size-2.5 rounded-full', rec.state === 'recording' ? 'bg-rose animate-pulse' : 'bg-muted')} />
                {rec.state === 'recording' ? 'REC' : 'PAUSED'}
              </span>
            )}
            {rec.stream && kind === 'video' && live && (
              <div className="absolute bottom-3 right-3 rounded-full bg-surface/90 px-3 py-1">
                <LevelMeter stream={rec.stream} bars={8} className="h-5" />
              </div>
            )}
          </div>

          {(live || rec.state === 'done') && (
            <p className="font-display text-5xl font-semibold tabular-nums" aria-live="off">
              {fmtTime(rec.secs)}
            </p>
          )}
          {status && <p className="text-muted text-lg" aria-live="polite">{status}</p>}

          {rec.interrupted && (
            <p className="rounded-2xl bg-gold-soft text-gold px-4 py-3 font-semibold">
              The recording stopped because the {mode === 'video' ? 'camera' : 'microphone'} was switched off (a call or another app). What was recorded is kept below.
            </p>
          )}

          <MicHelp state={rec.state} kind={kind} onRetry={rec.open}>
            <ButtonLink to={`/capture?elder=${elderId}`} variant="secondary" className="bg-surface">
              <Keyboard className="size-5" /> Type it instead
            </ButtonLink>
          </MicHelp>

          {/* Controls */}
          <div className="flex flex-wrap justify-center gap-3">
            {(rec.state === 'idle' || rec.state === 'asking') && (
              <Button onClick={rec.open} disabled={rec.state === 'asking'} className="min-h-16 px-8 text-lg">
                <Icon className="size-6" /> Turn on {mode === 'video' ? 'camera' : 'microphone'}
              </Button>
            )}
            {rec.state === 'ready' && (
              <Button onClick={() => rec.start()} className="min-h-16 px-8 text-lg">
                <Circle className="size-6 fill-rose text-rose" /> Start recording
              </Button>
            )}
            {rec.state === 'recording' && rec.canPause && (
              <Button variant="secondary" onClick={rec.pause} className="min-h-16 px-8 text-lg">
                <Pause className="size-6" /> Pause
              </Button>
            )}
            {rec.state === 'paused' && (
              <Button variant="secondary" onClick={rec.resume} className="min-h-16 px-8 text-lg">
                <Circle className="size-6 fill-rose text-rose" /> Continue
              </Button>
            )}
            {live && (
              <Button onClick={() => void rec.stop()} className="min-h-16 px-8 text-lg">
                <Square className="size-6" /> Finish
              </Button>
            )}
            {rec.state === 'done' && (
              <>
                <Button variant="secondary" onClick={rec.discard} disabled={sending} className="min-h-16 px-8 text-lg">
                  <RotateCcw className="size-6" /> Record again
                </Button>
                <Button onClick={send} disabled={sending} className="min-h-16 px-8 text-lg">
                  <Send className="size-6" /> {sending ? 'Saving…' : 'Send this recording'}
                </Button>
              </>
            )}
          </div>

          {sendError && (
            <div role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 text-left">
              <p className="font-semibold">Couldn't save the recording on this phone.</p>
              <p>The phone may be full, or this is a private window. Free some space and try again, or carry on without it.</p>
              <Button variant="secondary" onClick={skipStorage} className="mt-2 bg-surface">Carry on without the recording</Button>
            </div>
          )}
          <p className="text-sm text-muted">The recording stays on this device for now. Nothing is uploaded yet.</p>
        </Card>

        <Card className="p-6 bg-feature border-transparent h-fit">
          <h2 className="text-xl font-semibold mb-3">Tips</h2>
          <ul className="flex flex-col gap-3 list-disc pl-5">
            {tips.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </Card>
      </div>
    </>
  )
}
