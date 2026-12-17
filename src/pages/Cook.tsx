import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RotateCcw, X, Play } from 'lucide-react'
import { fmtTime } from '../data/mock'
import { useProfile, useRecipe } from '../data/store'
import { Button } from '../components/ui'
import NotFound from './NotFound'

// Cooking mode: one step at a time, huge text, screen kept awake.
// Later: voice commands "Dadi, aage?" (next) and "dobara bolo" (repeat).
export default function Cook() {
  const { id } = useParams()
  const r = useRecipe(id)
  const p = useProfile(r?.profileId)
  const [i, setI] = useState(0)

  // Keep the screen awake while cooking (supported in most modern browsers)
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => void lock?.release()
  }, [])

  // Keyboard: arrows for tablets with keyboards / desktop demo
  useEffect(() => {
    if (!r) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, r.steps.length - 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [r])

  if (!r || !p) return <NotFound />
  const s = r.steps[i]
  const last = i === r.steps.length - 1

  return (
    <div className="fixed inset-0 z-30 bg-bg flex flex-col">
      <header className="flex items-center justify-between gap-4 px-4 sm:px-8 py-4 border-b border-line">
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold truncate">{r.title}</p>
          <p className="text-muted">Step {i + 1} of {r.steps.length}</p>
        </div>
        <Link to={`/recipe/${r.id}`} aria-label="Leave cooking mode" className="min-h-12 min-w-12 grid place-items-center rounded-2xl hover:bg-sunk">
          <X className="size-7" />
        </Link>
      </header>

      <div className="h-2 bg-sunk" aria-hidden>
        <div className="h-full bg-primary-edge transition-all" style={{ width: `${((i + 1) / r.steps.length) * 100}%` }} />
      </div>

      <main className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 flex flex-col justify-center max-w-4xl mx-auto w-full" aria-live="polite">
        <p className="text-3xl sm:text-5xl font-semibold leading-tight font-display">{s.text}</p>
        {s.cue && (
          <div className="mt-8 rounded-3xl bg-feature p-6">
            <p className="text-sm font-bold uppercase tracking-wide text-link mb-1">{p.name} says</p>
            <p className="font-display italic text-2xl sm:text-3xl">"{s.cue}"</p>
            <p className="text-muted text-lg mt-1">{s.cueEn}</p>
          </div>
        )}
        {s.clip && (
          <button className="mt-6 self-start inline-flex items-center gap-2 rounded-full bg-sunk hover:bg-primary-soft hover:text-link px-5 min-h-12 font-semibold cursor-pointer">
            <Play className="size-5" aria-hidden /> Hear {p.name} · {fmtTime(s.clip[0])}–{fmtTime(s.clip[1])}
          </button>
        )}
      </main>

      <footer className="grid grid-cols-[1fr_auto_1fr] gap-3 px-4 sm:px-8 py-4 border-t border-line pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button variant="secondary" className="min-h-16 text-lg" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ChevronLeft className="size-6" /> Back
        </Button>
        <Button variant="ghost" className="min-h-16" aria-label="Repeat this step (dobara bolo)">
          <RotateCcw className="size-6" />
        </Button>
        {last ? (
          <Link to={`/recipe/${r.id}`} className="inline-flex items-center justify-center rounded-2xl bg-leaf text-surface font-semibold min-h-16 text-lg px-5">
            Done!
          </Link>
        ) : (
          <Button className="min-h-16 text-lg" onClick={() => setI(i + 1)}>
            Aage <ChevronRight className="size-6" />
          </Button>
        )}
      </footer>
    </div>
  )
}
