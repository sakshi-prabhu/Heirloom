import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MicOff, RefreshCw } from 'lucide-react'
import { api } from '../api'
import type { RecState } from '../lib/recorder'
import { Button, Card } from './ui'

/** What the camera sees, live. Muted so the kitchen doesn't echo through the speaker. */
export function LivePreview({ stream, className }: { stream: MediaStream; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream
  }, [stream])
  return <video ref={ref} autoPlay muted playsInline className={className} aria-label="Camera preview" />
}

/** Bars that move with the sound, so you can see the phone is hearing her. Draws without re-rendering React. */
export function LevelMeter({ stream, bars = 12, className = '' }: { stream: MediaStream; bars?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC || !stream.getAudioTracks().length) return
    const ctx = new AC()
    const src = ctx.createMediaStreamSource(stream)
    const an = ctx.createAnalyser()
    an.fftSize = 512
    src.connect(an)
    const data = new Uint8Array(an.fftSize)
    let raf = 0
    const draw = () => {
      an.getByteTimeDomainData(data)
      let sum = 0
      for (const v of data) sum += ((v - 128) / 128) ** 2
      const level = Math.min(1, Math.sqrt(sum / data.length) * 4) // 0..1, boosted: speech is quiet
      const kids = box.current?.children
      if (kids) for (let i = 0; i < kids.length; i++) (kids[i] as HTMLElement).dataset.on = String(i / kids.length < level)
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      src.disconnect()
      void ctx.close()
    }
  }, [stream])
  return (
    <div ref={box} className={`flex items-end gap-1 h-8 ${className}`} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="w-2 rounded-full bg-line data-[on=true]:bg-link transition-colors" style={{ height: `${30 + (i / bars) * 70}%` }} />
      ))}
    </div>
  )
}

/** Plays a recording. Fixes Chrome's webm recordings that report no length (so the seek bar works). */
export function Playback({ src, kind, className = '' }: { src: string; kind: 'audio' | 'video'; className?: string }) {
  const fix = (el: HTMLMediaElement) => {
    if (el.duration !== Infinity) return
    const back = () => {
      el.removeEventListener('timeupdate', back)
      el.currentTime = 0
    }
    el.addEventListener('timeupdate', back)
    el.currentTime = 1e101 // forces the browser to scan to the end and learn the real length
  }
  return kind === 'video' ? (
    <video src={src} controls playsInline preload="metadata" onLoadedMetadata={(e) => fix(e.currentTarget)} className={className} />
  ) : (
    <audio src={src} controls preload="metadata" onLoadedMetadata={(e) => fix(e.currentTarget)} className={`w-full ${className}`} />
  )
}

/** A recording or photo saved on this device (IndexedDB), e.g. the one a draft recipe was made from. */
export function SavedRecording({ id, className = '', alt = '' }: { id: string; className?: string; alt?: string }) {
  const [rec, setRec] = useState<{ url: string; kind: 'audio' | 'video' | 'image' } | null | 'missing'>(null)
  useEffect(() => {
    let release: (() => void) | undefined
    let alive = true
    api
      .getMedia(id)
      .then((m) => {
        if (!m) return alive && setRec('missing')
        if (!alive) return m.release()
        release = m.release
        setRec({ url: m.url, kind: m.kind })
      })
      .catch(() => alive && setRec('missing'))
    return () => {
      alive = false
      release?.()
    }
  }, [id])
  if (rec === null) return null
  if (rec === 'missing') return <p className="text-muted">{alt ? "The photo isn't on this device any more." : "The recording isn't on this device any more."}</p>
  if (rec.kind === 'image') return <img src={rec.url} alt={alt} className={className} />
  return <Playback src={rec.url} kind={rec.kind} className={rec.kind === 'video' ? `w-full rounded-2xl bg-ink ${className}` : className} />
}

/** Friendly help when the camera/mic can't be used. Written for someone who has never seen a permission prompt. */
export function MicHelp({ state, kind, onRetry, children }: { state: RecState; kind: 'audio' | 'video'; onRetry?: () => void; children?: ReactNode }) {
  const thing = kind === 'video' ? 'camera and microphone' : 'microphone'
  const msg: Partial<Record<RecState, { title: string; text: string; retry?: boolean }>> = {
    denied: {
      title: `Heirloom isn't allowed to use the ${thing}`,
      text: `Tap the lock or settings icon next to the web address, find "${kind === 'video' ? 'Camera' : 'Microphone'}", choose Allow, then try again. In the installed app: phone Settings → Apps → your browser → Permissions.`,
      retry: true,
    },
    'no-device': { title: `No ${thing} found`, text: kind === 'video' ? 'This device has no camera we can use. Try a phone, or record voice only.' : 'Plug in a microphone or use a phone.', retry: true },
    busy: { title: `The ${thing} is busy`, text: 'Another app (a call, WhatsApp, the camera app) is using it. Close that app, then try again.', retry: true },
    unsupported: {
      title: `Recording doesn't work here`,
      text: window.isSecureContext
        ? 'This browser is too old to record. Please open Heirloom in Chrome, Safari or Edge.'
        : 'Recording needs a secure link (https://). It works on the live site, or on this computer at localhost.',
    },
  }
  const m = msg[state]
  if (!m) return null
  return (
    <Card className="p-5 bg-rose-soft border-transparent text-left">
      <div role="alert" className="flex gap-3">
        <MicOff className="size-6 text-rose shrink-0 mt-0.5" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold text-lg">{m.title}</p>
          <p className="mt-1">{m.text}</p>
          <div className="flex flex-wrap gap-3 mt-3">
            {m.retry && onRetry && (
              <Button variant="secondary" onClick={onRetry} className="bg-surface">
                <RefreshCw className="size-5" /> Try again
              </Button>
            )}
            {children}
          </div>
        </div>
      </div>
    </Card>
  )
}
