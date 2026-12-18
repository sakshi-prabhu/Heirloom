import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useProfiles, useRecipes } from '../data/store'
import { Avatar, ButtonLink, Card, PageHeader } from '../components/ui'
import { cx } from '../lib/cx'
import RecipeCard from '../components/RecipeCard'
import { useCan } from '../data/roles'

// Every family recipe, grouped by whose it is, with a filter per person.
export default function Recipes() {
  const profiles = useProfiles()
  const recipes = useRecipes()
  const [who, setWho] = useState<string>('all')
  const canAdd = useCan('add')
  const shown = who === 'all' ? profiles : profiles.filter((p) => p.id === who)
  const chip = (active: boolean) =>
    cx('inline-flex items-center rounded-full border-2 px-5 min-h-12 font-semibold cursor-pointer', active ? 'border-link bg-primary-soft text-link' : 'border-line bg-surface hover:border-link')

  return (
    <>
      <PageHeader title="Family recipes" sub={`${recipes.length} recipes from ${profiles.length} people`}>
        {canAdd && (
          <ButtonLink to={who === 'all' ? '/capture' : `/capture?elder=${who}`} variant="secondary">
            <Plus className="size-5" /> Add a recipe
          </ButtonLink>
        )}
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-8" role="group" aria-label="Show recipes from">
        <button className={chip(who === 'all')} aria-pressed={who === 'all'} onClick={() => setWho('all')}>Everyone</button>
        {profiles.map((p) => (
          <button key={p.id} className={chip(who === p.id)} aria-pressed={who === p.id} onClick={() => setWho(p.id)}>{p.name}</button>
        ))}
      </div>

      <div className="flex flex-col gap-10">
        {shown.map((p) => {
          const list = recipes.filter((r) => r.profileId === p.id)
          return (
            <section key={p.id} aria-labelledby={`h-${p.id}`}>
              <Link to={`/profile/${p.id}`} className="inline-flex items-center gap-3 mb-4 group">
                <Avatar profile={p} />
                <h2 id={`h-${p.id}`} className="text-2xl font-semibold group-hover:text-link">
                  {p.name}'s kitchen <span className="text-muted font-normal text-lg">· {list.length}</span>
                </h2>
              </Link>
              {list.length === 0 ? (
                <Card className="p-6 flex flex-wrap items-center gap-4">
                  <p className="text-muted flex-1">No recipes from {p.name} yet.</p>
                  {canAdd && <ButtonLink to={`/capture?elder=${p.id}`}>Add {p.name}'s first recipe</ButtonLink>}
                </Card>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((r) => <li key={r.id}><RecipeCard r={r} /></li>)}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}
