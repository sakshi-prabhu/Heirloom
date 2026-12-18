import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Video, Mic, Keyboard } from 'lucide-react'
import { type RecipeSource } from '../data/mock'
import { useProfiles } from '../data/store'
import { api, errorText } from '../api'
import { Card, PageHeader, Pill } from '../components/ui'
import PersonPicker from '../components/PersonPicker'

// Flow 1 (Capture a recipe), step 1: whose recipe, and how.
// Video/voice go to the recorder; typing skips straight to the review screen with an empty draft.
export default function Capture() {
  const nav = useNavigate()
  const profiles = useProfiles()
  const [q] = useSearchParams()
  const [elder, setElder] = useState(() => (profiles.some((p) => p.id === q.get('elder')) ? q.get('elder')! : profiles[0]?.id))
  const chosen = profiles.find((p) => p.id === elder)
  const options: { mode: RecipeSource; icon: typeof Video; title: string; text: string }[] = [
    { mode: 'video', icon: Video, title: 'Record a video', text: 'Film them cooking. We grab pictures of each step.' },
    { mode: 'voice', icon: Mic, title: 'Record their voice', text: 'Just let them talk through the recipe.' },
    { mode: 'typed', icon: Keyboard, title: 'Type it in', text: 'For recipes written in an old notebook.' },
  ]

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const start = async (mode: RecipeSource) => {
    if (!chosen || busy) return
    if (mode === 'typed') {
      setBusy(true)
      try {
        const d = await api.createTypedDraft(chosen.id)
        nav(`/review/${d.id}`)
      } catch (e) {
        setError(errorText(e))
        setBusy(false)
      }
    } else {
      nav(`/capture/record?elder=${elder}&mode=${mode}`)
    }
  }

  return (
    <>
      <PageHeader title="Add a recipe" sub="Whose recipe is it?" />
      <PersonPicker value={elder} onChange={setElder} />
      <p className="text-lg text-muted mt-6 mb-4">
        {chosen ? <>How do you want to save <span className="font-semibold text-ink">{chosen.name}</span>'s recipe?</> : 'Pick or add a person first.'}
      </p>
      <ul className="grid gap-4 sm:grid-cols-3">
        {options.map(({ mode, icon: I, title, text }) => (
          <li key={mode}>
            <button className="w-full h-full text-left cursor-pointer group" onClick={() => void start(mode)} disabled={busy}>
              <Card className="p-6 h-full group-hover:border-link transition-colors">
                <I className="size-10 text-link mb-4" aria-hidden />
                <p className="font-display text-2xl font-semibold">{title}</p>
                <p className="text-muted mt-1">{text}</p>
              </Card>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-4 text-rose font-semibold">{error}</p>}
      <Card className="p-5 mt-8 bg-leaf-soft border-transparent">
        <Pill tone="leaf" className="mb-2">Promise</Pill>
        <p>Nothing reaches their memory until someone in the family reviews and approves it.</p>
      </Card>
    </>
  )
}

