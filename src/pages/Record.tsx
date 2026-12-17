import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Circle, Square, Video, Mic } from 'lucide-react'
import { fmtTime } from '../data/mock'
import { useProfile } from '../data/store'
import { Button, Card, PageHeader } from '../components/ui'
import NotFound from './NotFound'

// Flow 1, step 2: record her. SIMULATED for now (no camera/mic yet); the timer just counts.
// Later: MediaRecorder, then upload to S3 with a presigned URL.
export default function Record() {
  const [q] = useSearchParams()
  const nav = useNavigate()
  const p = useProfile(q.get('elder') ?? undefined)
  const mode = q.get('mode') === 'voice' ? 'voice' : 'video'
  const [recording, setRecording] = useState(false)
  const [secs, setSecs] = useState(0)

  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [recording])

  if (!p) return <NotFound />
  const Icon = mode === 'video' ? Video : Mic
  const tips =
    mode === 'video'
      ? ['Prop the phone up so the kadhai is in view.', 'Ask her to say amounts out loud: "ek katori", "do mutthi".', 'Let her explain how she knows it is ready.']
      : ['Sit close to her, away from the pressure cooker.', 'Ask her to say amounts out loud: "ek katori", "do mutthi".', 'Ask: "Kaise pata chalta hai ki ban gaya?"']

  return (
    <>
      <Link to="/capture" className="inline-flex items-center gap-2 text-link font-semibold mb-4 min-h-12">
        <ArrowLeft className="size-5" /> Back
      </Link>
      <PageHeader title={mode === 'video' ? `Film ${p.name} cooking` : `Record ${p.name}'s voice`} sub="Speak in any language. Hindi and Hinglish are fine." />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card className="p-6 sm:p-10 flex flex-col items-center gap-6 text-center">
          <div className="w-full aspect-video max-w-xl rounded-3xl bg-sunk grid place-items-center" aria-hidden>
            <Icon className={`size-16 ${recording ? 'text-rose' : 'text-muted'}`} />
          </div>
          <p className="font-display text-5xl font-semibold tabular-nums" aria-live="off">
            {fmtTime(secs)}
          </p>
          <p className="text-muted" aria-live="polite">
            {recording ? 'Recording… take your time.' : secs ? 'Paused.' : 'Ready when she is.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => setRecording((r) => !r)} className="min-h-16 px-8 text-lg">
              {recording ? <Square className="size-6" /> : <Circle className="size-6 fill-rose text-rose" />}
              {recording ? 'Pause' : secs ? 'Continue' : 'Start recording'}
            </Button>
            {secs > 0 && (
              <Button variant="secondary" className="min-h-16 px-8 text-lg" onClick={() => nav(`/capture/processing?elder=${p.id}&mode=${mode}`)}>
                Finish and send
              </Button>
            )}
          </div>
          <p className="text-sm text-muted">Demo: nothing is really recorded yet.</p>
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
