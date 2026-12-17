import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useProfiles, useRecipes } from '../data/store'
import { Avatar, Card, PageHeader, Pill } from '../components/ui'

// Talk tab: pick who to talk to. Only approved recipes are in their memory.
export default function TalkChoose() {
  const profiles = useProfiles()
  const recipes = useRecipes()
  return (
    <>
      <PageHeader title="Who do you want to talk to?" sub="They answer from the recipes the family has approved." />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {profiles.map((p) => {
          const n = recipes.filter((r) => r.profileId === p.id && r.status === 'approved').length
          return (
            <li key={p.id}>
              <Link to={`/talk/${p.id}`} className="block group h-full">
                <Card className="p-5 h-full flex items-center gap-4 group-hover:border-link transition-colors">
                  <Avatar profile={p} size="lg" />
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-2xl font-semibold group-hover:text-link">{p.name}</p>
                    <Pill className="mt-1">{n} approved {n === 1 ? 'recipe' : 'recipes'}</Pill>
                  </div>
                  <ChevronRight className="size-6 text-muted" aria-hidden />
                </Card>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
