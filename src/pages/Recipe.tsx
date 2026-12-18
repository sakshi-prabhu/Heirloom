import { Link, useLocation, useParams } from 'react-router-dom'
import { ChefHat, Play, Clock, Users, ArrowLeft, Mic, ClipboardCheck, BadgeCheck } from 'lucide-react'
import { calibrations, fmtTime } from '../data/mock'
import { useProfile, useRecipe } from '../data/store'
import { useCan } from '../data/roles'
import { ButtonLink, Card, Pill } from '../components/ui'
import { SavedRecording } from '../components/media'
import NotFound from './NotFound'

export default function Recipe() {
  const { id } = useParams()
  const r = useRecipe(id)
  const justApproved = (useLocation().state as { justApproved?: boolean } | null)?.justApproved
  const p = useProfile(r?.profileId)
  const canApprove = useCan('approve')
  if (!r || !p) return <NotFound />

  return (
    <>
      <Link to={`/profile/${p.id}`} className="inline-flex items-center gap-2 text-link font-semibold mb-4 min-h-12">
        <ArrowLeft className="size-5" /> {p.name}'s kitchen
      </Link>

      <header className="mb-8">
        {justApproved && (
          <Card className="p-5 mb-5 bg-leaf-soft border-transparent text-leaf font-semibold flex items-center gap-3" >
            <BadgeCheck className="size-6 shrink-0" aria-hidden />
            <p role="status">Approved. {p.name} can now answer questions about this recipe.</p>
          </Card>
        )}
        {r.status === 'in-review' ? (
          <Pill tone="gold" className="mb-3">Draft · waiting for family review</Pill>
        ) : (
          r.approvedBy && (
            <Pill tone="leaf" className="mb-3">
              <BadgeCheck className="size-4" aria-hidden /> Approved by {r.approvedBy}
              {r.approvedOn && ` · ${new Date(r.approvedOn + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
            </Pill>
          )
        )}
        <h1 className="text-4xl sm:text-5xl font-semibold">{r.title}</h1>
        <p className="text-muted text-xl mt-1">{r.titleEn} · as taught by {p.name}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <Pill><Clock className="size-4" aria-hidden /> {r.minutes} min</Pill>
          <Pill><Users className="size-4" aria-hidden /> {r.serves}</Pill>
          {r.tags.map((t) => <Pill key={t} tone="primary">{t}</Pill>)}
        </div>
        <div className="flex flex-wrap gap-3 mt-6">
          {r.status === 'in-review' && canApprove && (
            <ButtonLink to={`/review/${r.id}`} className="text-lg min-h-14 px-7">
              <ClipboardCheck className="size-6" /> Review now
            </ButtonLink>
          )}
          <ButtonLink to={`/cook/${r.id}`} variant={r.status === 'in-review' ? 'secondary' : 'primary'} className="text-lg min-h-14 px-7">
            <ChefHat className="size-6" /> Start cooking
          </ButtonLink>
          {r.status === 'approved' && (
            <ButtonLink to={`/talk/${p.id}`} variant="secondary" className="min-h-14">
              <Mic className="size-5" /> Ask {p.name}
            </ButtonLink>
          )}
        </div>
      </header>

      {r.recordingId && (
        <Card className="p-6 mb-8 max-w-3xl">
          <h2 className="text-2xl font-semibold mb-3">{p.name}'s original recording</h2>
          <SavedRecording id={r.recordingId} />
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <section aria-labelledby="ing">
          <Card className="p-6 lg:sticky lg:top-8">
            <h2 id="ing" className="text-2xl font-semibold mb-4">Ingredients</h2>
            <ul className="flex flex-col gap-3">
              {r.ingredients.map((i) => {
                const cal = calibrations.find((c) => c.unit === i.unit)
                return (
                  <li key={i.name} className="flex flex-col">
                    <span className="font-semibold">{i.name}</span>
                    <span className="text-muted">
                      {i.qty} {i.unit}
                      {cal && <span className="text-sm"> ≈ {Math.round(Number(i.qty) * cal.ml)} ml</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-muted mt-5 pt-4 border-t border-line">
              Family measures: 1 katori = 180 ml (the steel bowl with the dented rim).
            </p>
          </Card>
        </section>

        <section aria-labelledby="steps">
          <h2 id="steps" className="text-2xl font-semibold mb-4">Steps</h2>
          <ol className="flex flex-col gap-4">
            {r.steps.map((s) => (
              <li key={s.n}>
                <Card className="p-5 sm:p-6 flex gap-4">
                  <span className="size-10 shrink-0 rounded-full bg-primary text-on-primary border-2 border-primary-edge grid place-items-center font-bold text-lg" aria-hidden>
                    {s.n}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-lg">{s.text}</p>
                    {s.cue && (
                      <blockquote className="mt-3 border-l-4 border-primary-edge pl-4">
                        <p className="font-display italic text-lg">"{s.cue}"</p>
                        <p className="text-muted text-base">{s.cueEn}</p>
                      </blockquote>
                    )}
                    {s.clip && (
                      <button className="mt-4 inline-flex items-center gap-2 rounded-full bg-sunk hover:bg-primary-soft hover:text-link px-4 min-h-11 font-semibold cursor-pointer">
                        <Play className="size-4" aria-hidden /> Hear {p.name} · {fmtTime(s.clip[0])}–{fmtTime(s.clip[1])}
                      </button>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ol>

          <h2 className="text-2xl font-semibold mt-10 mb-4">Family touches</h2>
          <p className="text-muted mb-3">Your changes stay under your name and never change {p.name}'s original.</p>
          {r.notes.length ? (
            <ul className="flex flex-col gap-3">
              {r.notes.map((n, i) => (
                <li key={i}>
                  <Card className="p-4 bg-sunk border-transparent shadow-none">
                    <span className="font-semibold">{n.by}:</span> {n.text}
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">No notes yet.</p>
          )}
        </section>
      </div>
    </>
  )
}
