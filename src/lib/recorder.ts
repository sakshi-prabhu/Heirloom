import { useCallback, useEffect, useRef, useState } from 'react'

// Real camera / microphone recording with the browser's MediaRecorder.
// Used by the Record page (her recipe, video or voice) and Talk (your question).
// Later the finished Blob is uploaded to S3 with a presigned URL; for now it stays on the device.

export type RecKind = 'audio' | 'video'
export type RecState =
  | 'idle' // nothing asked yet
  | 'asking' // waiting for the person to tap "Allow"
  | 'ready' // camera/mic on, preview showing, not recording
  | 'recording'
  | 'paused'
  | 'done' // stopped; `result` holds the recording
  | 'denied' // they (or the browser settings) said no
  | 'no-device' // no camera / mic found
  | 'busy' // another app is using the camera / mic
  | 'unsupported' // old browser, or the page isn't on https

export interface Recording {
  blob: Blob
  url: string // object URL for playback; revoked on discard / unmount
  mime: string
  secs: number
  kind: RecKind
}

const MIME: Record<RecKind, string[]> = {
  video: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
  audio: ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'],
}
const pickMime = (k: RecKind) => MIME[k].find((m) => MediaRecorder.isTypeSupported?.(m)) ?? ''

export const canRecord = () =>
  typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

function constraints(kind: RecKind): MediaStreamConstraints {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  return kind === 'video'
    ? // Back camera: the phone points at the kadhai, not at the person holding it
      { audio, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }
    : { audio }
}

function errorState(e: unknown): RecState {
  const name = (e as DOMException)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-device'
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy'
  return 'unsupported'
}

/** onAutoStop: called when recording ends without stop() (time limit reached, or the mic was cut off). */
export function useRecorder(kind: RecKind, { maxSecs, onAutoStop }: { maxSecs?: number; onAutoStop?: (r: Recording | null) => void } = {}) {
  const [state, setState] = useState<RecState>(() => (canRecord() ? 'idle' : 'unsupported'))
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [result, setResult] = useState<Recording | null>(null)
  const [secs, setSecs] = useState(0)
  /** Set when the camera/mic was cut off mid-recording (another app took it, phone locked…). */
  const [interrupted, setInterrupted] = useState(false)

  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const resultRef = useRef<Recording | null>(null)
  const elapsed = useRef(0) // ms recorded before the current run
  const runStart = useRef(0) // when the current run (since start/resume) began
  const onStopped = useRef<((r: Recording | null) => void) | null>(null)
  const autoStop = useRef(onAutoStop)
  useEffect(() => {
    autoStop.current = onAutoStop
  })

  const totalMs = () => elapsed.current + (runStart.current ? performance.now() - runStart.current : 0)

  const close = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setStream(null)
  }, [])

  /** Ask for the camera/mic and show the preview. Resolves to the stream, or null if refused. */
  const open = useCallback(async () => {
    if (streamRef.current) return streamRef.current
    if (!canRecord()) {
      setState('unsupported')
      return null
    }
    setState('asking')
    try {
      const s = await navigator.mediaDevices.getUserMedia(constraints(kind))
      streamRef.current = s
      setStream(s)
      setState('ready')
      return s
    } catch (e) {
      setState(errorState(e))
      return null
    }
  }, [kind])

  const finish = useCallback(() => {
    const r = rec.current
    if (r && r.state !== 'inactive') r.stop()
  }, [])

  const start = useCallback(
    async (s?: MediaStream | null) => {
      const src = s ?? streamRef.current ?? (await open())
      if (!src) return false
      if (resultRef.current) URL.revokeObjectURL(resultRef.current.url)
      resultRef.current = null
      setResult(null)
      setInterrupted(false)
      chunks.current = []
      elapsed.current = 0
      setSecs(0)

      const mime = pickMime(kind)
      const r = new MediaRecorder(src, {
        ...(mime && { mimeType: mime }),
        // Enough for a kitchen video, and keeps a 20-minute recording around 150 MB
        ...(kind === 'video' ? { videoBitsPerSecond: 1_000_000 } : {}),
        audioBitsPerSecond: 64_000,
      })
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
      r.onstop = () => {
        if (runStart.current) elapsed.current += performance.now() - runStart.current
        runStart.current = 0
        const type = r.mimeType || mime || (kind === 'video' ? 'video/webm' : 'audio/webm')
        const blob = new Blob(chunks.current, { type })
        const out: Recording | null = blob.size
          ? { blob, url: URL.createObjectURL(blob), mime: type, secs: Math.max(1, Math.round(elapsed.current / 1000)), kind }
          : null
        resultRef.current = out
        setResult(out)
        setSecs(out?.secs ?? 0)
        setState(out ? 'done' : 'ready')
        if (onStopped.current) onStopped.current(out)
        else autoStop.current?.(out)
        onStopped.current = null
      }
      // If the camera/mic disappears (another app, phone call, unplugged), keep what we have
      src.getTracks().forEach((t) => {
        t.onended = () => {
          if (rec.current?.state !== 'inactive') {
            setInterrupted(true)
            finish()
          }
          close()
        }
      })
      rec.current = r
      r.start(1000) // a chunk every second, so little is lost if the tab dies
      runStart.current = performance.now()
      setState('recording')
      return true
    },
    [kind, open, finish, close],
  )

  const pause = useCallback(() => {
    const r = rec.current
    if (r?.state !== 'recording' || typeof r.pause !== 'function') return
    r.pause()
    elapsed.current += performance.now() - runStart.current
    runStart.current = 0
    setState('paused')
  }, [])

  const resume = useCallback(() => {
    const r = rec.current
    if (r?.state !== 'paused') return
    r.resume()
    runStart.current = performance.now()
    setState('recording')
  }, [])

  /** Stop and get the recording. */
  const stop = useCallback(
    () =>
      new Promise<Recording | null>((resolve) => {
        const r = rec.current
        if (!r || r.state === 'inactive') return resolve(resultRef.current)
        onStopped.current = resolve
        r.stop()
      }),
    [],
  )

  /** Throw away the recording (keeps the camera on so they can record again). */
  const discard = useCallback(() => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current.url)
    resultRef.current = null
    setResult(null)
    setSecs(0)
    setInterrupted(false)
    setState(streamRef.current ? 'ready' : 'idle')
  }, [])

  // Ticking clock while recording, plus the optional time limit
  useEffect(() => {
    if (state !== 'recording') return
    const t = setInterval(() => {
      const s = Math.floor(totalMs() / 1000)
      setSecs(s)
      if (maxSecs && s >= maxSecs) finish()
    }, 250)
    return () => clearInterval(t)
  }, [state, maxSecs, finish])

  // Leaving the page: stop recording, turn the camera/mic light off, free the memory
  useEffect(
    () => () => {
      onStopped.current = null
      if (rec.current && rec.current.state !== 'inactive') {
        rec.current.onstop = null
        rec.current.stop()
      }
      streamRef.current?.getTracks().forEach((t) => t.stop())
      if (resultRef.current) URL.revokeObjectURL(resultRef.current.url)
    },
    [],
  )

  return { state, stream, result, secs, interrupted, open, start, pause, resume, stop, discard, close, canPause: typeof MediaRecorder !== 'undefined' && 'pause' in MediaRecorder.prototype }
}

/** Keep the screen on while `on` (a phone that sleeps mid-recording stops the camera). */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return
    let lock: WakeLockSentinel | undefined
    let alive = true
    const get = () =>
      navigator.wakeLock
        ?.request('screen')
        .then((l) => (alive ? (lock = l) : void l.release()))
        .catch(() => {})
    get()
    // The lock is dropped when the tab is hidden; take it again on return
    const onVis = () => document.visibilityState === 'visible' && get()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [on])
}
