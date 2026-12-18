// The browser's own speech-to-text (Web Speech API) and text-to-speech.
// Free and on-device-ish, good enough for the demo: live words in Talk, and "aage / peeche / dobara" in Cook mode.
// Chrome, Edge, Android Chrome and Safari have it; Firefox doesn't, so every caller has a fallback.
// Later: Talk moves to Amazon Transcribe streaming; Cook mode can keep using this.

interface SRAlternative { transcript: string }
interface SRResult { isFinal: boolean; 0: SRAlternative; length: number }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SRErrorEvent { error: string }
interface SR {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: SREvent) => void) | null
  onerror: ((e: SRErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SRCtor = new () => SR

const ctor = (): SRCtor | undefined => {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canListen = () => !!ctor() && window.isSecureContext

export interface ListenOptions {
  /** en-IN writes Hinglish in Roman letters ("doodh kab daalu"), which matches the rest of the app. */
  lang?: string
  /** Keep listening across pauses (Cook mode). Restarts itself when the browser gives up. */
  continuous?: boolean
  /** Called with everything heard so far (final + in-progress words). */
  onText?: (text: string, isFinal: boolean) => void
  /** Called with each finished phrase only. */
  onPhrase?: (phrase: string) => void
  /** 'not-allowed' = mic refused; 'unavailable' = no speech service (offline, Firefox…). */
  onError?: (kind: 'not-allowed' | 'unavailable' | 'other') => void
  onEnd?: () => void
}

/** Start listening. Returns a function that stops it. */
export function listen(o: ListenOptions): () => void {
  const C = ctor()
  if (!C) {
    o.onError?.('unavailable')
    o.onEnd?.()
    return () => {}
  }
  let stopped = false
  let finalText = ''
  let r: SR

  const boot = () => {
    r = new C()
    r.lang = o.lang ?? 'en-IN'
    r.continuous = !!o.continuous
    r.interimResults = !!o.onText
    r.maxAlternatives = 1
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        const t = res[0].transcript.trim()
        if (res.isFinal) {
          finalText = `${finalText} ${t}`.trim()
          o.onPhrase?.(t)
        } else interim = `${interim} ${t}`.trim()
      }
      o.onText?.(`${finalText} ${interim}`.trim(), !interim)
    }
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return // normal: silence, or we stopped it
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        stopped = true
        o.onError?.('not-allowed')
      } else if (e.error === 'network' || e.error === 'audio-capture' || e.error === 'language-not-supported') {
        stopped = true
        o.onError?.('unavailable')
      } else o.onError?.('other')
    }
    r.onend = () => {
      // Chrome ends continuous listening after a minute or so of silence: start again quietly
      if (o.continuous && !stopped) {
        setTimeout(() => !stopped && boot(), 250)
        return
      }
      o.onEnd?.()
    }
    try {
      r.start()
    } catch {
      o.onError?.('other')
    }
  }
  boot()

  return () => {
    if (stopped) return
    stopped = true
    try {
      r.stop()
    } catch {
      /* already stopped */
    }
  }
}

// ── Text-to-speech (computer voice, NOT the elder's cloned voice) ──
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

let current: SpeechSynthesisUtterance | null = null

export function speak(text: string, { lang = 'en-IN', onEnd }: { lang?: string; onEnd?: () => void } = {}) {
  if (!canSpeak()) return onEnd?.()
  // Replacing what's being read: the old one's "ended" must not reach the new caller
  if (current) current.onend = current.onerror = null
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.9 // a little slower: easier to follow with your hands busy
  const voice = speechSynthesis.getVoices().find((v) => v.lang === lang) ?? speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.split('-')[0]))
  if (voice) u.voice = voice
  u.onend = u.onerror = () => {
    if (current === u) current = null
    onEnd?.()
  }
  current = u
  speechSynthesis.speak(u)
}

export const stopSpeaking = () => canSpeak() && speechSynthesis.cancel()
