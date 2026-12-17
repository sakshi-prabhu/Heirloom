import { ButtonLink } from '../components/ui'

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="font-display text-3xl font-semibold mb-2">"Yeh toh yaad nahi, beta."</p>
      <p className="text-muted mb-6">We couldn't find that page.</p>
      <ButtonLink to="/">Back home</ButtonLink>
    </div>
  )
}
