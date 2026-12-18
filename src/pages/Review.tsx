import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Check, Play, Plus, Trash2 } from 'lucide-react'
import { fmtTime, type Ingredient, type Recipe, type Step } from '../data/mock'
import { useAccount, useCalibrations, useProfiles, useRecipe } from '../data/store'
import { api, errorText } from '../api'
import PersonPicker from '../components/PersonPicker'
import { Button, Card, Pill } from '../components/ui'
import { cx } from '../lib/cx'
import { SavedRecording } from '../components/media'
import NotFound from './NotFound'

// Flow 1, step 4: you check the AI's draft, fixes it, and approves it.
// "Nothing reaches her memory unapproved." Only approved recipes are used by Talk.
export default function Review() {
  const { id } = useParams()
  const r = useRecipe(id)
  if (!r) return <NotFound />
  return <ReviewForm key={r.id} initial={r} />
}

const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none'
const sourceText = { video: 'from a video', voice: 'from a voice recording', typed: 'typed in' }

function Label({ children, htmlFor }: { children: ReactNode; htmlFor: string }) {
  return <label htmlFor={htmlFor} className="block font-semibold mb-1.5">{children}</label>
}

function Unsure({ why, onOk }: { why: string; onOk: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gold-soft text-gold px-4 py-3">
      <AlertTriangle className="size-5 shrink-0" aria-hidden />
      <p className="flex-1 min-w-48 font-semibold">AI wasn't sure: {why}</p>
      <Button variant="secondary" onClick={onOk} className="min-h-11 bg-surface">
        <Check className="size-5" /> Looks right
      </Button>
    </div>
  )
}

function ReviewForm({ initial }: { initial: Recipe }) {
  const nav = useNavigate()
  const [r, setR] = useState(initial)
  const profiles = useProfiles()
  const me = useAccount()
  const calibrations = useCalibrations()
  // Whose recipe it is can still be changed here; fall back to a placeholder if that person is gone
  const p = profiles.find((x) => x.id === r.profileId) ?? { ...profiles[0], name: 'them' }
  const [saved, setSaved] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const update = (patch: Partial<Recipe>) => {
    setR((x) => ({ ...x, ...patch }))
    setSaved(false)
  }
  const setIng = (i: number, patch: Partial<Ingredient>) => update({ ingredients: r.ingredients.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const setStep = (i: number, patch: Partial<Step>) => update({ steps: r.steps.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  // Editing a flagged line counts as checking it
  const editIng = (i: number, patch: Partial<Ingredient>) => setIng(i, { ...patch, unsure: undefined })
  const editStep = (i: number, patch: Partial<Step>) => setStep(i, { ...patch, unsure: undefined })
  const renumber = (steps: Step[]) => steps.map((s, i) => ({ ...s, n: i + 1 }))

  // What still blocks approval
  const unsure = r.ingredients.filter((x) => x.unsure).length + r.steps.filter((x) => x.unsure).length
  const problems = [
    !r.title.trim() && 'Give the recipe a name.',
    !r.ingredients.some((x) => x.name.trim()) && 'Add at least one ingredient.',
    !r.steps.some((x) => x.text.trim()) && 'Add at least one step.',
    unsure > 0 && `Check the ${unsure} ${unsure === 1 ? 'line' : 'lines'} marked "AI wasn't sure".`,
  ].filter(Boolean) as string[]

  const clean = (): Recipe => ({
    ...r,
    title: r.title.trim(),
    titleEn: r.titleEn.trim(),
    ingredients: r.ingredients.filter((x) => x.name.trim()),
    steps: renumber(r.steps.filter((x) => x.text.trim())),
  })

  // Every button waits for the server and shows its error in the "Ready?" card
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }
  const save = () =>
    run(async () => {
      await api.saveRecipe(r)
      setSaved(true)
    })
  const approve = () => {
    setTried(true)
    if (problems.length) return
    void run(async () => {
      await api.approveRecipe(clean())
      nav(`/recipe/${r.id}`, { state: { justApproved: true } })
    })
  }
  const discard = () => {
    if (!confirm(`Throw away this draft of ${r.title || 'the recipe'}? This can't be undone.`)) return
    void run(async () => {
      await api.deleteRecipe(r.id)
      nav(`/profile/${p.id}`)
    })
  }

  return (
    <>
      <Link to={`/profile/${p.id}`} className="inline-flex items-center gap-2 text-link font-semibold mb-4 min-h-12">
        <ArrowLeft className="size-5" /> {p.name}'s kitchen
      </Link>

      <header className="mb-6">
        <Pill tone="gold" className="mb-3">Draft · {sourceText[r.source]} · added by {r.addedBy}</Pill>
        <h1 className="text-3xl sm:text-4xl font-semibold">Check {p.name}'s recipe</h1>
        <p className="mt-2 text-muted text-lg max-w-2xl">
          {r.source === 'typed'
            ? 'Type it in the way they say it. You can use katori, mutthi and chammach.'
            : 'The AI wrote this from the recording. Fix anything that is wrong, then approve it. The original recording is never changed.'}
        </p>
      </header>

      {r.recordingId && (
        <Card className="p-6 mb-6 max-w-3xl">
          <h2 className="text-2xl font-semibold mb-1">The recording</h2>
          <p className="text-muted mb-4">Play it while you check the lines below.</p>
          <SavedRecording id={r.recordingId} />
        </Card>
      )}

      <Card className="p-6 mb-6 max-w-3xl">
        <h2 className="text-2xl font-semibold mb-1">Whose recipe is this?</h2>
        <p className="text-muted mb-4">It will be saved in their kitchen.</p>
        <PersonPicker value={r.profileId} onChange={(id) => update({ profileId: id })} />
      </Card>

      {unsure > 0 && (
        <Card className="p-5 mb-6 bg-gold-soft border-transparent flex items-center gap-4">
          <AlertTriangle className="size-8 text-gold shrink-0" aria-hidden />
          <p className="text-gold font-semibold">
            The AI wasn't sure about {unsure} {unsure === 1 ? 'thing' : 'things'}. {unsure === 1 ? 'It is' : 'They are'} marked below. Listen to the recording and fix or confirm each one.
          </p>
        </Card>
      )}

      <div className="flex flex-col gap-6 max-w-3xl">
        {/* Basics */}
        <Card className="p-6">
          <h2 className="text-2xl font-semibold mb-4">Name</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="title">What they call it</Label>
              <input id="title" className={input} value={r.title} onChange={(e) => update({ title: e.target.value })} placeholder="Gajar ka Halwa" />
            </div>
            <div>
              <Label htmlFor="titleEn">In English</Label>
              <input id="titleEn" className={input} value={r.titleEn} onChange={(e) => update({ titleEn: e.target.value })} placeholder="Carrot halwa" />
            </div>
            <div>
              <Label htmlFor="minutes">Time (minutes)</Label>
              <input id="minutes" type="number" inputMode="numeric" min={1} className={input} value={r.minutes} onChange={(e) => update({ minutes: Math.max(0, Number(e.target.value)) })} />
            </div>
            <div>
              <Label htmlFor="serves">Makes</Label>
              <input id="serves" className={input} value={r.serves} onChange={(e) => update({ serves: e.target.value })} placeholder="4 people" />
            </div>
          </div>
        </Card>

        {/* Ingredients */}
        <Card className="p-6">
          <h2 className="text-2xl font-semibold mb-4">Ingredients</h2>
          <ul className="flex flex-col gap-4">
            {r.ingredients.map((x, i) => (
              <li key={i} className={cx('flex flex-col gap-3 rounded-2xl', x.unsure && 'p-3 -mx-3 border-2 border-gold-soft')}>
                <div className="grid gap-2 grid-cols-[1fr_5rem] sm:grid-cols-[1fr_6rem_9rem_auto] items-end">
                  <div className="col-span-2 sm:col-span-1">
                    <Label htmlFor={`ing-${i}`}>Ingredient {i + 1}</Label>
                    <input id={`ing-${i}`} className={input} value={x.name} onChange={(e) => editIng(i, { name: e.target.value })} placeholder="Besan" />
                  </div>
                  <div>
                    <Label htmlFor={`qty-${i}`}>How much</Label>
                    <input id={`qty-${i}`} className={input} value={x.qty} onChange={(e) => editIng(i, { qty: e.target.value })} placeholder="2" />
                  </div>
                  <div className="flex gap-2 items-end col-span-2 sm:col-span-2">
                    <div className="flex-1 sm:w-36">
                      <Label htmlFor={`unit-${i}`}>Measure</Label>
                      <select id={`unit-${i}`} className={input} value={x.unit ?? ''} onChange={(e) => editIng(i, { unit: e.target.value || undefined })}>
                        <option value="">(none)</option>
                        {calibrations.map((c) => <option key={c.unit} value={c.unit}>{c.unit}</option>)}
                        {x.unit && !calibrations.some((c) => c.unit === x.unit) && <option value={x.unit}>{x.unit}</option>}
                      </select>
                    </div>
                    <Button variant="ghost" aria-label={`Remove ingredient ${i + 1}`} onClick={() => update({ ingredients: r.ingredients.filter((_, j) => j !== i) })} className="px-3">
                      <Trash2 className="size-5" />
                    </Button>
                  </div>
                </div>
                {x.unsure && <Unsure why={x.unsure} onOk={() => setIng(i, { unsure: undefined })} />}
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="mt-4" onClick={() => update({ ingredients: [...r.ingredients, { name: '', qty: '' }] })}>
            <Plus className="size-5" /> Add ingredient
          </Button>
        </Card>

        {/* Steps */}
        <Card className="p-6">
          <h2 className="text-2xl font-semibold mb-4">Steps</h2>
          <ol className="flex flex-col gap-5">
            {r.steps.map((s, i) => (
              <li key={i} className={cx('flex gap-4 rounded-2xl', s.unsure && 'p-3 -mx-3 border-2 border-gold-soft')}>
                <span className="size-10 shrink-0 rounded-full bg-primary text-on-primary border-2 border-primary-edge grid place-items-center font-bold text-lg" aria-hidden>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0 flex flex-col gap-3">
                  <div>
                    <Label htmlFor={`step-${i}`}>Step {i + 1}</Label>
                    <textarea id={`step-${i}`} rows={2} className={cx(input, 'py-3')} value={s.text} onChange={(e) => editStep(i, { text: e.target.value })} placeholder="Heat the ghee in a kadhai." />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`cue-${i}`}>How they know it is ready (their words)</Label>
                      <input id={`cue-${i}`} className={cx(input, 'font-display italic')} value={s.cue ?? ''} onChange={(e) => editStep(i, { cue: e.target.value || undefined })} placeholder="Jab ghee chhodne lage" />
                    </div>
                    <div>
                      <Label htmlFor={`cueEn-${i}`}>In English</Label>
                      <input id={`cueEn-${i}`} className={input} value={s.cueEn ?? ''} onChange={(e) => editStep(i, { cueEn: e.target.value || undefined })} placeholder="When the ghee separates" />
                    </div>
                  </div>
                  {s.unsure && <Unsure why={s.unsure} onOk={() => setStep(i, { unsure: undefined })} />}
                  <div className="flex flex-wrap items-center gap-2">
                    {s.clip && (
                      <button className="inline-flex items-center gap-2 rounded-full bg-sunk hover:bg-primary-soft hover:text-link px-4 min-h-11 font-semibold cursor-pointer">
                        <Play className="size-4" aria-hidden /> Hear {p.name} · {fmtTime(s.clip[0])}–{fmtTime(s.clip[1])}
                      </button>
                    )}
                    <Button variant="ghost" className="ml-auto px-3" aria-label={`Remove step ${i + 1}`} onClick={() => update({ steps: renumber(r.steps.filter((_, j) => j !== i)) })}>
                      <Trash2 className="size-5" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <Button variant="secondary" className="mt-4" onClick={() => update({ steps: [...r.steps, { n: r.steps.length + 1, text: '' }] })}>
            <Plus className="size-5" /> Add step
          </Button>
        </Card>

        {/* Decide */}
        <Card className="p-6 bg-feature border-transparent">
          <h2 className="text-2xl font-semibold mb-2">Ready?</h2>
          <p className="mb-4">
            Approving adds this recipe to {p.name}'s memory, so they can answer questions about it. It will show "Approved by {me?.name}".
          </p>
          {tried && problems.length > 0 && (
            <ul role="alert" className="mb-4 rounded-2xl bg-surface p-4 flex flex-col gap-1 list-disc pl-9 text-rose font-semibold">
              {problems.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
          {error && <p role="alert" className="mb-4 text-rose font-semibold">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button onClick={approve} disabled={busy} className="min-h-14 px-7 text-lg">
              <Check className="size-6" /> Approve, add to {p.name}'s memory
            </Button>
            <Button variant="secondary" onClick={() => void save()} disabled={busy} className="min-h-14">
              {saved ? 'Saved' : 'Save draft for later'}
            </Button>
            <Button variant="ghost" onClick={discard} disabled={busy} className="min-h-14 text-rose hover:bg-rose-soft">
              Throw away draft
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
