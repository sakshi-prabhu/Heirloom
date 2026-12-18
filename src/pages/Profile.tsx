import { useParams } from 'react-router-dom'
import { Mic } from 'lucide-react'
import { useProfile, useRecipes } from '../data/store'
import { useCan } from '../data/roles'
import { Avatar, ButtonLink, Card } from '../components/ui'
import RecipeCard from '../components/RecipeCard'
import NotFound from './NotFound'

export default function Profile() {
  const { id } = useParams()
  const p = useProfile(id)
  const all = useRecipes()
  const canAdd = useCan('add')
  if (!p) return <NotFound />
  const list = all.filter((r) => r.profileId === p.id)

  return (
    <>
      <Card className="p-6 sm:p-8 mb-8 flex flex-col sm:flex-row sm:items-center gap-6">
        <Avatar profile={p} size="xl" />
        <div className="flex-1">
          <h1 className="text-4xl sm:text-5xl font-semibold">{p.name}'s kitchen</h1>
          <p className="text-muted text-lg mt-1">
            {p.relation} · speaks {p.lang}
          </p>
        </div>
        <ButtonLink to={`/talk/${p.id}`} className="text-lg min-h-14 px-7">
          <Mic className="size-6" /> Talk to {p.name}
        </ButtonLink>
      </Card>

      <h2 className="text-2xl font-semibold mb-4">What {p.name} taught us</h2>
      {list.length === 0 ? (
        <Card className="p-8 text-center flex flex-col items-center gap-4">
          <p className="text-muted">No recipes yet. Record {p.name} cooking to add the first one.</p>
          {canAdd && <ButtonLink to={`/capture?elder=${p.id}`}>Add {p.name}'s first recipe</ButtonLink>}
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <li key={r.id}>
              <RecipeCard r={r} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
