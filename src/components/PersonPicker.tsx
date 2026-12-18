import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { useProfiles, type NewPerson } from '../data/store'
import { api, errorText } from '../api'
import { Avatar, Button, Card } from './ui'

const field = 'w-full rounded-2xl border-2 border-line bg-surface px-4 min-h-12 text-base text-ink focus:border-link focus:outline-none'

// "Whose recipe is it?": every person as a chip, plus "Add someone new".
// Used on Add a recipe and on the review screen (so the owner can still be changed at the end).
export default function PersonPicker({ value, onChange, label = 'Whose recipe' }: { value?: string; onChange: (id: string) => void; label?: string }) {
  const profiles = useProfiles()
  const [adding, setAdding] = useState(false)

  return (
    <>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {profiles.map((p) => (
          <label key={p.id} className="cursor-pointer">
            <input type="radio" name={label} checked={value === p.id} onChange={() => onChange(p.id)} className="peer sr-only" />
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-surface pl-1.5 pr-5 min-h-12 font-semibold peer-checked:border-link peer-checked:bg-primary-soft peer-checked:text-link peer-checked:[&_div]:bg-surface peer-focus-visible:outline-3 peer-focus-visible:outline-link">
              <span className="[&>div]:size-9 [&>div]:text-base"><Avatar profile={p} /></span>
              {p.name}
            </span>
          </label>
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-2 rounded-full border-2 border-dashed border-primary-edge px-5 min-h-12 font-semibold text-link hover:bg-primary-soft cursor-pointer"
          >
            <Plus className="size-5" aria-hidden /> Add someone new
          </button>
        )}
      </div>
      {adding && (
        <AddPerson
          existing={profiles.map((p) => p.name)}
          onCancel={() => setAdding(false)}
          onAdd={async (n) => {
            onChange((await api.addProfile(n)).id)
            setAdding(false)
          }}
        />
      )}
    </>
  )
}

// Add a new recipe owner: any family member, not only grandparents.
function AddPerson({ existing, onAdd, onCancel }: { existing: string[]; onAdd: (n: NewPerson) => Promise<void>; onCancel: () => void }) {
  const [n, setN] = useState<NewPerson>({ name: '', relation: '', lang: '', addressAs: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<NewPerson>) => {
    setN((x) => ({ ...x, ...patch }))
    setError('')
  }
  const submit = async (e?: { preventDefault(): void }) => {
    e?.preventDefault()
    if (busy) return
    const name = n.name.trim()
    if (!name) return setError('Please write what you call them.')
    if (existing.some((x) => x.toLowerCase() === name.toLowerCase())) return setError(`${name} is already in the list above. Pick them there, or add a different name, e.g. "${name} (Pune)".`)
    setBusy(true)
    try {
      await onAdd(n)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  // A <div>, not a <form>: this can sit inside other forms (review screen). Enter in a box still submits.
  return (
    <Card className="p-6 mt-4 max-w-3xl">
      <div onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && void submit(e)}>
        <h2 className="text-2xl font-semibold mb-1">Add someone new</h2>
        <p className="text-muted mb-5">Anyone whose cooking you want to keep. Only the first box is needed.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="np-name" className="block font-semibold mb-1.5">What do you call them?</label>
            <input id="np-name" autoFocus className={field} value={n.name} onChange={(e) => set({ name: e.target.value })} placeholder="Mausi, Nana, Papa…" aria-invalid={!!error} aria-describedby={error ? 'np-error' : undefined} />
          </div>
          <div>
            <label htmlFor="np-full" className="block font-semibold mb-1.5">Full name <span className="font-normal text-muted">(optional)</span></label>
            <input id="np-full" className={field} value={n.relation} onChange={(e) => set({ relation: e.target.value })} placeholder="Asha Verma" />
          </div>
          <div>
            <label htmlFor="np-lang" className="block font-semibold mb-1.5">Language they cook in <span className="font-normal text-muted">(optional)</span></label>
            <input id="np-lang" className={field} value={n.lang} onChange={(e) => set({ lang: e.target.value })} placeholder="Hindi · Punjabi" />
          </div>
          <div>
            <label htmlFor="np-addr" className="block font-semibold mb-1.5">What they call you <span className="font-normal text-muted">(optional)</span></label>
            <input id="np-addr" className={field} value={n.addressAs} onChange={(e) => set({ addressAs: e.target.value })} placeholder="beta, puttar, bachche" />
          </div>
        </div>
        {error && <p id="np-error" role="alert" className="mt-4 text-rose font-semibold">{error}</p>}
        <p className="mt-4 text-sm text-muted">Their voice can be added later, only with their spoken consent.</p>
        <div className="flex flex-wrap gap-3 mt-5">
          <Button type="button" disabled={busy} onClick={() => void submit()}><Check className="size-5" /> {busy ? 'Adding…' : 'Add'}</Button>
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </Card>
  )
}
