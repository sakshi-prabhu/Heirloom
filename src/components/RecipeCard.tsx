import { Link } from 'react-router-dom'
import { Clock, Users } from 'lucide-react'
import type { Recipe } from '../data/mock'
import { useCan } from '../data/roles'
import { Card, Pill } from './ui'

// One recipe tile. Drafts open the review screen (for those who may approve); otherwise the recipe.
export default function RecipeCard({ r }: { r: Recipe }) {
  const canApprove = useCan('approve')
  return (
    <Link to={r.status === 'in-review' && canApprove ? `/review/${r.id}` : `/recipe/${r.id}`} className="block h-full group">
      <Card className="overflow-hidden h-full group-hover:border-link transition-colors">
        {/* Placeholder for the key frame grabbed from the video */}
        <div className="aspect-[16/9] bg-gradient-to-br from-feature via-accent to-primary-soft grid place-items-center">
          <span className="font-display text-3xl font-semibold text-ink px-4 text-center">{r.title || 'Untitled draft'}</span>
        </div>
        <div className="p-5">
          <p className="font-semibold text-xl">{r.title || 'Untitled draft'}</p>
          <p className="text-muted">{r.titleEn}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <Pill><Clock className="size-4" aria-hidden /> {r.minutes} min</Pill>
            <Pill><Users className="size-4" aria-hidden /> {r.serves}</Pill>
            {r.status === 'in-review' && <Pill tone="gold">Needs review</Pill>}
          </div>
        </div>
      </Card>
    </Link>
  )
}
