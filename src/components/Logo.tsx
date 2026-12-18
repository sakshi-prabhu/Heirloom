import { Link } from 'react-router-dom'
import { Soup } from 'lucide-react'

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 font-display text-2xl font-semibold text-ink">
      <span aria-hidden className="size-10 rounded-xl bg-primary border-2 border-primary-edge text-on-primary grid place-items-center">
        <Soup className="size-6" />
      </span>
      Heirloom
    </Link>
  )
}
