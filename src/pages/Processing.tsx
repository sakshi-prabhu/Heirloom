import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Loader2 } from 'lucide-react'
import { type Recipe } from '../data/mock'
import { useProfile } from '../data/store'
import { api, errorText } from '../api'
import { ButtonLink, Card, PageHeader } from '../components/ui'
import NotFound from './NotFound'

// Flow 1, step 3: what the backend pipeline is doing (mirrors the Step Functions workflow in the PDF).
// Progress comes from api.processRecording (mocked with timers today); ends with a draft that needs family review.
export default function Processing() {
  const [q] = useSearchParams()
  const p = useProfile(q.get('elder') ?? undefined)
  const mode = q.get('mode') === 'voice' ? 'voice' : 'video'
  const recId = q.get('rec') ?? undefined // the real recording, saved on this device by the Record page
  const [done, setDone] = useState(0)
  const [draft, setDraft] = useState<Recipe>()
  const [error, setError] = useState('')
  const started = useRef(false)

  const stages = [
    'Uploading the recording',
    'Listening (Hindi and Hinglish)',
    'Writing down ingredients, steps and their cues',
    ...(mode === 'video' ? ['Picking a picture for each step'] : []),
  ]

  // Start once (React's dev mode runs effects twice; the ref stops a second draft)
  const profileId = p?.id
  useEffect(() => {
    if (!profileId || started.current) return
    started.current = true
    api.processRecording(profileId, mode, recId, setDone).then(setDraft, (e) => setError(errorText(e)))
  }, [profileId, mode, recId])

  if (!p) return <NotFound />

  return (
    <>
      <PageHeader title={draft ? 'Draft ready' : `Working on ${p.name}'s recipe`} sub={draft ? `Please check it before it goes into ${p.name}'s memory.` : 'This usually takes a few minutes. You can leave this page.'} />
      <Card className="p-6 sm:p-8 max-w-2xl">
        <ol className="flex flex-col gap-5" aria-live="polite">
          {stages.map((s, i) => {
            const state = i < done ? 'done' : i === done ? 'now' : 'later'
            return (
              <li key={s} className="flex items-center gap-4">
                <span
                  className={`size-10 shrink-0 rounded-full grid place-items-center border-2 ${
                    state === 'done' ? 'bg-leaf-soft border-transparent text-leaf' : state === 'now' ? 'bg-primary-soft border-primary-edge text-link' : 'border-line text-muted'
                  }`}
                  aria-hidden
                >
                  {state === 'done' ? <Check className="size-5" /> : state === 'now' ? <Loader2 className="size-5 animate-spin" /> : i + 1}
                </span>
                <span className={`text-lg ${state === 'later' ? 'text-muted' : 'font-semibold'}`}>
                  {s}
                  <span className="sr-only">{state === 'done' ? ' (done)' : state === 'now' ? ' (in progress)' : ''}</span>
                </span>
              </li>
            )
          })}
        </ol>
        {error && <p role="alert" className="mt-6 text-rose font-semibold">{error}</p>}
        {draft && (
          <div className="mt-8 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center gap-4">
            <p className="flex-1">
              <span className="font-semibold">{draft.title}</span> is waiting for review.
            </p>
            <ButtonLink to={`/review/${draft.id}`} className="min-h-14 px-7 text-lg">Review now</ButtonLink>
          </div>
        )}
      </Card>
    </>
  )
}
