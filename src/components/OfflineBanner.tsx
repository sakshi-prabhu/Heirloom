import { useSyncExternalStore } from 'react'
import { WifiOff } from 'lucide-react'

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

// Calm, non-blocking notice. Saved recipes and cooking mode keep working offline.
export default function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  if (online) return null
  return (
    <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl bg-gold-soft text-gold font-semibold px-4 py-3">
      <WifiOff className="size-5 shrink-0" aria-hidden />
      No internet. Saved recipes and cooking mode still work.
    </div>
  )
}
