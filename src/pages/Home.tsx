import { Link } from 'react-router-dom'
import { Mic, Plus, ChevronRight, CalendarHeart } from 'lucide-react'
import { useFamily, useMe, useProfiles, useRecipes } from '../data/store'
import { useCan } from '../data/roles'
import { Avatar, ButtonLink, Card, PageHeader, Pill } from '../components/ui'
import InstallCard from '../components/InstallCard'

const voiceLabel = {
  ready: { text: 'Voice ready', tone: 'leaf' as const },
  'consent-recorded': { text: 'Voice being prepared', tone: 'gold' as const },
  none: { text: 'Text only', tone: 'neutral' as const },
}

export default function Home() {
  const recipes = useRecipes()
  const profiles = useProfiles()
  const me = useMe()
  const fam = useFamily()
  const canAdd = useCan('add')
  const canApprove = useCan('approve')
  return (
    <>
      <PageHeader title={<>Namaste, {me?.name}</>} sub={fam.name}>
        {canAdd && (
          <ButtonLink to="/capture" variant="secondary">
            <Plus className="size-5" /> Add a recipe
          </ButtonLink>
        )}
      </PageHeader>

      <InstallCard />

      {/* Festival nudge (EventBridge Scheduler in v2) */}
      <Card className="p-5 sm:p-6 mb-8 bg-feature border-transparent flex flex-col sm:flex-row sm:items-center gap-4">
        <CalendarHeart className="size-10 text-link shrink-0" aria-hidden />
        <div className="flex-1">
          <p className="font-display text-xl font-semibold">Lohri is in 5 days</p>
          <p className="text-muted">Make Dadi's til ladoo together this year?</p>
        </div>
        <ButtonLink to="/recipe/til-ladoo" >Open recipe</ButtonLink>
      </Card>

      <h2 className="text-2xl font-semibold mb-4">Our elders</h2>
      {profiles.length === 0 && (
        <Card className="p-8 text-center flex flex-col items-center gap-4">
          <p className="font-display text-2xl">Whose recipes shall we keep first?</p>
          <p className="text-muted max-w-md">Add Dadi, Nani, Mummy or anyone whose cooking the family loves, then record them making one dish.</p>
          {canAdd && <ButtonLink to="/capture">Add the first recipe</ButtonLink>}
        </Card>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {profiles.map((p) => {
          const v = voiceLabel[p.voiceStatus]
          const count = recipes.filter((r) => r.profileId === p.id).length
          return (
            <li key={p.id}>
              <Card className="p-5 h-full flex flex-col gap-4">
                <Link to={`/profile/${p.id}`} className="flex items-center gap-4 group">
                  <Avatar profile={p} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-2xl font-semibold group-hover:text-link">{p.name}</p>
                    <p className="text-muted">{p.relation}</p>
                  </div>
                  <ChevronRight className="size-6 text-muted" aria-hidden />
                </Link>
                <div className="flex flex-wrap gap-2">
                  <Pill>{count} {count === 1 ? 'recipe' : 'recipes'}</Pill>
                  <Pill tone={v.tone}>{v.text}</Pill>
                </div>
                <ButtonLink to={`/talk/${p.id}`} className="mt-auto w-full">
                  <Mic className="size-5" /> Talk to {p.name}
                </ButtonLink>
              </Card>
            </li>
          )
        })}
      </ul>

      {recipes.length > 0 && <h2 className="text-2xl font-semibold mt-10 mb-4">Recently added</h2>}
      {recipes.length > 0 && <Card className="divide-y divide-line">
        {recipes.slice(0, 4).map((r) => (
          <Link key={r.id} to={r.status === 'in-review' && canApprove ? `/review/${r.id}` : `/recipe/${r.id}`} className="flex items-center gap-4 p-4 sm:px-6 hover:bg-sunk first:rounded-t-3xl last:rounded-b-3xl">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-lg">{r.title || 'Untitled draft'}</p>
              <p className="text-muted">
                {r.status === 'in-review' ? `Added by ${r.addedBy}, waiting for someone to check it` : `Approved by ${r.approvedBy}`}
              </p>
            </div>
            {r.status === 'in-review' ? <Pill tone="gold">Needs review</Pill> : <Pill tone="leaf">Approved</Pill>}
          </Link>
        ))}
      </Card>}
    </>
  )
}
