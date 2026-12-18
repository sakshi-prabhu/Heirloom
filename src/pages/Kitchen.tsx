import { useEffect, useState, type FormEvent } from 'react'
import { Camera, ImagePlus, Minus, Plus, Ruler, Soup, Trash2, X } from 'lucide-react'
import type { Calibration } from '../data/mock'
import { useCalibrations } from '../data/store'
import { api, errorText } from '../api'
import { useCan } from '../data/roles'
import { shrinkImage } from '../lib/image'
import { convert, fmtMl } from '../lib/units'
import { Button, Card, PageHeader } from '../components/ui'
import { cx } from '../lib/cx'
import { SavedRecording } from '../components/media'

// Kitchen calibration: "ek katori" means THIS bowl. Measured once, used by every recipe and cooking mode.
const BUILT_IN = ['katori', 'mutthi', 'chammach']
// Rough sizes when there's no jug or bottle handy
const PRESETS: Record<string, [string, number][]> = {
  katori: [['Small', 120], ['Medium', 180], ['Large', 250]],
  mutthi: [['Small hand', 30], ['Medium hand', 40], ['Big hand', 60]],
  chammach: [['Teaspoon', 5], ['Dessert spoon', 10], ['Serving spoon', 15]],
  gilaas: [['Small', 150], ['Medium', 200], ['Large', 300]],
}
const SUGGEST = ['gilaas', 'kadchhi', 'dibba', 'cup']
const input = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none'

export default function Kitchen() {
  const cals = useCalibrations()
  const canEdit = useCan('calibrate')
  const [editing, setEditing] = useState<Calibration | 'new' | null>(null)

  if (editing) return <MeasureEditor initial={editing === 'new' ? undefined : editing} taken={cals.map((c) => c.unit)} onDone={() => setEditing(null)} />

  return (
    <>
      <PageHeader
        title="Kitchen measures"
        sub={`When Dadi says "ek katori", which katori? Measure your real bowls once, and every recipe shows ml and cups too.`}
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cals.map((c) => {
          const cup = convert('1', c.unit, cals)
          return (
            <li key={c.unit}>
              <Card className="overflow-hidden h-full flex flex-col">
                <div className="aspect-[4/3] bg-sunk grid place-items-center">
                  {c.photoId ? (
                    <SavedRecording id={c.photoId} alt={`Our ${c.unit}`} className="size-full object-cover" />
                  ) : (
                    <Soup className="size-16 text-muted" aria-hidden />
                  )}
                </div>
                <div className="p-5 flex flex-col gap-2 flex-1">
                  <p className="font-display text-2xl font-semibold">1 {c.unit} = {fmtMl(c.ml)}</p>
                  {cup?.text.includes('cup') && <p className="-mt-1 text-muted">about {cup.text.split(' · ')[1]}</p>}
                  {c.hint && <p className="text-muted">{c.hint}</p>}
                  <p className="text-sm text-muted">
                    {c.setBy ? `Measured by ${c.setBy}${c.setOn ? ` · ${new Date(c.setOn + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}` : 'Usual size, not measured yet'}
                  </p>
                  {canEdit && (
                    <Button variant="secondary" className="mt-auto self-start" onClick={() => setEditing(c)}>
                      <Ruler className="size-5" /> {c.setBy ? 'Measure again' : 'Measure ours'}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
        {canEdit && (
          <li>
            <button onClick={() => setEditing('new')} className="w-full h-full min-h-48 rounded-3xl border-2 border-dashed border-primary-edge text-link font-semibold text-lg grid place-items-center hover:bg-primary-soft cursor-pointer">
              <span className="flex flex-col items-center gap-2">
                <Plus className="size-8" aria-hidden /> Add another measure
                <span className="text-muted font-normal text-base">gilaas, kadchhi, dibba…</span>
              </span>
            </button>
          </li>
        )}
      </ul>
      {!canEdit && <p className="text-muted mt-6">Only contributors and admins can change the measures.</p>}
    </>
  )
}

type Method = 'bottle' | 'jug' | 'rough'

function MeasureEditor({ initial, taken, onDone }: { initial?: Calibration; taken: string[]; onDone: () => void }) {
  const isNew = !initial
  const [unit, setUnit] = useState(initial?.unit ?? '')
  const [ml, setMl] = useState(initial?.ml ?? 200)
  const [hint, setHint] = useState(initial?.hint ?? '')
  const [method, setMethod] = useState<Method>('bottle')
  const [fills, setFills] = useState(() => Math.round((1000 / (initial?.ml ?? 200)) * 2) / 2)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [keepOldPhoto, setKeepOldPhoto] = useState(!!initial?.photoId)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const name = unit.trim().toLowerCase() || 'one'
  const presets = PRESETS[name] ?? [['Small', Math.round(ml * 0.6)], ['Medium', ml], ['Large', Math.round(ml * 1.4)]]

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo])

  const pickPhoto = async (f?: File) => {
    if (!f) return
    const blob = await shrinkImage(f)
    setPhoto({ blob, url: URL.createObjectURL(blob) })
    setKeepOldPhoto(false)
  }

  const fromBottle = (n: number) => {
    const v = Math.max(0.5, Math.min(100, n))
    setFills(v)
    setMl(Math.round(1000 / v))
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const u = unit.trim().toLowerCase()
    if (!u) return setError('Give this measure a name, the way the family says it.')
    if (isNew && taken.includes(u)) return setError(`"${u}" is already on the list. Measure that one again instead.`)
    if (!(ml >= 1 && ml <= 3000)) return setError('That size looks wrong. It should be between 1 ml and 3 litres.')
    setSaving(true)
    setError('')
    let photoId = keepOldPhoto ? initial?.photoId : undefined
    try {
      if (photo) photoId = await api.uploadMedia(photo.blob, { mime: photo.blob.type || 'image/jpeg', secs: 0, kind: 'image' })
    } catch {
      setSaving(false)
      setPhoto(null)
      return setError("Couldn't keep the photo on this phone (storage full?). Remove it or try another, then save again.")
    }
    try {
      await api.saveCalibration({ unit: u, ml, hint: hint.trim(), photoId }, initial?.unit ?? u)
      onDone()
    } catch (err) {
      setSaving(false)
      setError(errorText(err))
    }
  }

  const result = convert('1', name, [{ unit: name, ml, hint: '' }])?.text.replace('≈', '=') ?? `= ${fmtMl(ml)}`
  const methodBtn = (m: Method, label: string) => (
    <label className="cursor-pointer flex-1">
      <input type="radio" name="method" className="peer sr-only" checked={method === m} onChange={() => setMethod(m)} />
      <span className="flex items-center justify-center text-center rounded-2xl border-2 border-line px-3 min-h-12 font-semibold peer-checked:border-link peer-checked:bg-primary-soft peer-checked:text-link peer-focus-visible:outline-3 peer-focus-visible:outline-link">
        {label}
      </span>
    </label>
  )

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="max-w-2xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold">{isNew ? 'Add a measure' : `Measure your ${initial.unit}`}</h1>
          <p className="text-muted text-lg mt-1">Use the actual one {isNew ? 'the family cooks with' : 'Dadi uses'}.</p>
        </div>
        <Button type="button" variant="ghost" aria-label="Close without saving" onClick={onDone}><X className="size-6" /></Button>
      </div>

      <div className="flex flex-col gap-6">
        {isNew && (
          <Card className="p-6">
            <label htmlFor="unit" className="block text-xl font-semibold mb-2">What does the family call it?</label>
            <input id="unit" className={input} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="gilaas" autoComplete="off" />
            <div className="flex flex-wrap gap-2 mt-3">
              {SUGGEST.filter((s) => !taken.includes(s)).map((s) => (
                <button key={s} type="button" onClick={() => setUnit(s)} className="rounded-full bg-sunk hover:bg-primary-soft px-4 min-h-11 font-semibold cursor-pointer">{s}</button>
              ))}
            </div>
          </Card>
        )}

        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-1">1. A photo of it</h2>
          <p className="text-muted mb-4">So everyone knows which {name} this is. Optional.</p>
          {(photo || (keepOldPhoto && initial?.photoId)) && (
            <div className="relative mb-4 rounded-2xl overflow-hidden bg-sunk aspect-[4/3] max-w-sm">
              {photo ? <img src={photo.url} alt={`New photo of the ${name}`} className="size-full object-cover" /> : <SavedRecording id={initial!.photoId!} alt={`Our ${name}`} className="size-full object-cover" />}
              <button type="button" onClick={() => (setPhoto(null), setKeepOldPhoto(false))} aria-label="Remove photo" className="absolute top-2 right-2 size-11 rounded-full bg-surface/90 grid place-items-center cursor-pointer">
                <Trash2 className="size-5" />
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 rounded-2xl bg-primary border-2 border-primary-edge text-on-primary px-5 min-h-12 font-semibold cursor-pointer focus-within:outline-3 focus-within:outline-link">
              <Camera className="size-5" aria-hidden /> Take a photo
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
            </label>
            <label className="inline-flex items-center gap-2 rounded-2xl bg-surface border-2 border-line hover:border-link px-5 min-h-12 font-semibold cursor-pointer focus-within:outline-3 focus-within:outline-link">
              <ImagePlus className="size-5" aria-hidden /> From gallery
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
            </label>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-3">2. How much does it hold?</h2>
          <div className="flex gap-2 mb-5" role="radiogroup" aria-label="How to measure">
            {methodBtn('bottle', 'Bottle trick')}
            {methodBtn('jug', 'Measuring jug')}
            {methodBtn('rough', 'Rough size')}
          </div>

          {method === 'bottle' && (
            <>
              <p className="mb-4">
                Fill the {name} with water the way it's filled when cooking, and pour it into an empty <span className="font-semibold">1-litre bottle</span>. How many {name}s fill the bottle?
              </p>
              <Stepper label={`${name}s to fill 1 litre`} value={fills} step={0.5} onChange={fromBottle} />
            </>
          )}
          {method === 'jug' && (
            <>
              <p className="mb-4">Fill the {name} with water and pour it into a measuring jug. What does the jug say?</p>
              <Stepper label="millilitres" value={ml} step={ml < 50 ? 1 : 10} onChange={(v) => setMl(Math.max(1, Math.min(3000, Math.round(v))))} suffix="ml" />
            </>
          )}
          {method === 'rough' && (
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Rough size">
              {presets.map(([label, v]) => (
                <label key={label} className="cursor-pointer">
                  <input type="radio" name="rough" className="peer sr-only" checked={ml === v} onChange={() => setMl(v)} />
                  <span className="flex flex-col items-center justify-center text-center rounded-2xl border-2 border-line p-3 min-h-20 peer-checked:border-link peer-checked:bg-primary-soft peer-focus-visible:outline-3 peer-focus-visible:outline-link">
                    <span className="font-semibold">{label}</span>
                    <span className="text-muted text-sm">about {v} ml</span>
                  </span>
                </label>
              ))}
            </div>
          )}

          <p className="mt-6 rounded-2xl bg-feature px-5 py-4 font-display text-2xl font-semibold" aria-live="polite">1 {name} {result}</p>
        </Card>

        <Card className="p-6">
          <label htmlFor="hint" className="block text-xl font-semibold mb-1">3. Which one is it?</label>
          <p className="text-muted mb-3">A few words so nobody grabs the wrong one.</p>
          <input id="hint" className={input} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="the steel bowl with the dented rim" />
        </Card>

        {error && <p role="alert" className="text-rose font-semibold">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving} className="min-h-14 px-8 text-lg">{saving ? 'Saving…' : 'Save'}</Button>
          <Button type="button" variant="secondary" onClick={onDone} className="min-h-14">Cancel</Button>
          {!isNew && !BUILT_IN.includes(initial.unit) && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-14 ml-auto"
              disabled={saving}
              onClick={() => {
                if (!confirm(`Remove "${initial.unit}" from the kitchen measures?`)) return
                api.deleteCalibration(initial.unit).then(onDone, (err) => setError(errorText(err)))
              }}
            >
              <Trash2 className="size-5" /> Remove
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}

function Stepper({ label, value, step, onChange, suffix }: { label: string; value: number; step: number; onChange: (v: number) => void; suffix?: string }) {
  const id = `stepper-${label.replace(/\W+/g, '-')}`
  const btn = 'size-14 shrink-0 rounded-2xl bg-sunk hover:bg-primary-soft grid place-items-center cursor-pointer'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} aria-label={`Less (${label})`} onClick={() => onChange(value - step)}><Minus className="size-6" /></button>
      <div className="flex-1 max-w-40 relative">
        <label htmlFor={id} className="sr-only">{label}</label>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          value={value}
          onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))}
          className={cx(input, 'text-center text-2xl font-semibold min-h-14', suffix && 'pr-12')}
        />
        {suffix && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden>{suffix}</span>}
      </div>
      <button type="button" className={btn} aria-label={`More (${label})`} onClick={() => onChange(value + step)}><Plus className="size-6" /></button>
    </div>
  )
}
