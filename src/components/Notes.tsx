import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Mic, Square, Trash2 } from 'lucide-react'
import type { Recipe } from '../data/mock'
import { useMe } from '../data/store'
import { api, errorText } from '../api'
import { useCan } from '../data/roles'
import { canListen, listen } from '../lib/speech'
import { Button, Card } from './ui'
import { cx } from '../lib/cx'

// "Add your touch": your own notes, under your name, never mixed into the elder's original (PDF, Flow 3 step 4).
export default function Notes({ r, elderName, prompt = false }: { r: Recipe; elderName: string; prompt?: boolean }) {
  const me = useMe()
  const canNote = useCan('note')
  const [text, setText] = useState('')
  const [dictating, setDictating] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  // Just finished cooking: invite a note
  useEffect(() => {
    if (prompt) box.current?.focus()
  }, [prompt])
  useEffect(() => () => stop.current?.(), [])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    stop.current?.()
    setBusy(true)
    setError('')
    try {
      await api.addNote(r.id, text)
      setText('')
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }

  // Speak the note instead of typing (hands still floury)
  const dictate = () => {
    if (dictating) return stop.current?.()
    const before = text ? `${text.trim()} ` : ''
    setDictating(true)
    stop.current = listen({
      lang: 'en-IN',
      onText: (t) => setText(before + t),
      onEnd: () => setDictating(false),
      onError: () => setDictating(false),
    })
  }

  return (
    <section aria-labelledby="notes-h" id="notes" className="scroll-mt-8">
      <h2 id="notes-h" className="text-2xl font-semibold mt-10 mb-1">Family touches</h2>
      <p className="text-muted mb-4">Your changes stay under your name and never change {elderName}'s original.</p>

      {r.notes.length > 0 && (
        <ul className="flex flex-col gap-3 mb-5">
          {r.notes.map((n, i) => (
            <li key={i}>
              <Card className="p-4 bg-sunk border-transparent shadow-none flex items-start gap-3">
                <p className="flex-1">
                  <span className="font-semibold">{n.by}:</span> {n.text}
                  {n.on && <span className="block text-sm text-muted">{new Date(n.on + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
                </p>
                {me && n.byId === me.id && (
                  <Button variant="ghost" className="min-h-11 px-3" aria-label="Delete my note" onClick={() => confirm('Delete your note?') && void api.deleteNote(r.id, i).catch((err) => setError(errorText(err)))}>
                    <Trash2 className="size-5" />
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canNote && (
        <form onSubmit={(e) => void save(e)} className={cx('rounded-3xl border-2 p-4 sm:p-5', prompt ? 'border-link bg-primary-soft' : 'border-line bg-surface')}>
          <label htmlFor="note" className="block font-semibold mb-2">
            {prompt ? 'How did it turn out? Add your touch' : 'Add your touch'}
          </label>
          <textarea
            id="note"
            ref={box}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`"Used less sugar", "Took 10 minutes longer on our stove"…`}
            className="w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-base text-ink focus:border-link focus:outline-none"
          />
          {error && <p role="alert" className="mt-2 text-rose font-semibold">{error}</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            <Button type="submit" disabled={!text.trim() || busy}>{busy ? 'Saving…' : 'Save under my name'}</Button>
            {canListen() && (
              <Button type="button" variant="secondary" onClick={dictate} aria-pressed={dictating}>
                {dictating ? <Square className="size-5" /> : <Mic className="size-5" />} {dictating ? 'Stop' : 'Say it'}
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
