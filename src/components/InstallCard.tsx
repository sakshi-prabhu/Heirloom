import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { Button, Card } from './ui'

// "Put Heirloom on your home screen". Android/desktop Chrome: real install button (beforeinstallprompt).
// iPhone/iPad Safari has no install API, so we show the two taps instead.
// Hidden once installed (standalone) or dismissed.
interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const KEY = 'hl.installDismissed'
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export default function InstallCard() {
  const [evt, setEvt] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(() => standalone() || localStorage.getItem(KEY) === '1')
  const ios = isIOS()

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault() // keep it for our own button
      setEvt(e as InstallEvent)
    }
    const onInstalled = () => setHidden(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // Nothing to offer: already installed, dismissed, or a browser that can't install
  if (hidden || (!evt && !ios)) return null

  const dismiss = () => {
    localStorage.setItem(KEY, '1')
    setHidden(true)
  }
  const install = async () => {
    if (!evt) return
    await evt.prompt()
    const { outcome } = await evt.userChoice
    if (outcome === 'accepted') setHidden(true)
    setEvt(null)
  }

  return (
    <Card className="p-5 sm:p-6 mb-8 flex flex-col sm:flex-row sm:items-center gap-4 relative">
      <img src="/icons/icon-192.png" alt="" className="size-14 rounded-2xl shrink-0" />
      <div className="flex-1 pr-10 sm:pr-0">
        <p className="font-display text-xl font-semibold">Put Heirloom on your home screen</p>
        {ios ? (
          <p className="text-muted">
            Tap <Share className="inline size-5 -mt-1 text-link" aria-label="Share" /> at the bottom of Safari, then <span className="font-semibold text-ink">Add to Home Screen</span>.
          </p>
        ) : (
          <p className="text-muted">Open it like an app, even without internet.</p>
        )}
      </div>
      {evt && (
        <Button onClick={install} className="sm:mr-12">
          <Download className="size-5" /> Install
        </Button>
      )}
      <button onClick={dismiss} aria-label="Not now" className="absolute top-3 right-3 min-h-12 min-w-12 grid place-items-center rounded-2xl text-muted hover:bg-sunk cursor-pointer">
        <X className="size-6" />
      </button>
    </Card>
  )
}
