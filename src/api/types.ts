import type { Calibration, Consent, Invite, Member, Profile, Recipe, RecipeSource, Role, Rung } from '../data/mock'
import type { NewPerson } from '../data/store'

// The contract between the app and its backend. Pages call `api.*` for every change; they read data through
// the store hooks (useRecipes, useMe…), which act as the local cache the backend keeps filled.
//
// Backend mapping (Heirloom Architecture.pdf):
//   auth / family   → Cognito (phone OTP; one group per family; roles admin/contributor/listener)
//   recipes, notes, people, measures, consent → API Gateway REST → Lambda → DynamoDB (FAMILY#… partition)
//   uploadMedia / getMedia → presigned S3 PUT / GET
//   processRecording→ Step Functions (Transcribe → Bedrock extract → key frames), progress over WebSocket
//   ask / lookUp    → API Gateway WebSocket → persona agent (Bedrock) over S3 Vectors → voice (SageMaker)

export type ApiErrorCode = 'invalid-code' | 'invite-not-found' | 'last-admin' | 'not-allowed' | 'not-found' | 'storage' | 'network'

const MESSAGES: Record<ApiErrorCode, string> = {
  'invalid-code': "That code isn't right. Check the SMS and try again.",
  'invite-not-found': "That invite code isn't right, or it was already used. Ask for a new one.",
  'last-admin': 'The family needs at least one admin.',
  'not-allowed': "Your role doesn't allow that. Ask an admin.",
  'not-found': "We couldn't find that. It may have been deleted.",
  storage: "Couldn't save it on this phone. It may be full.",
  network: 'No internet. Please try again when you are online.',
}

/** An error the person should see. `message` is already in plain words. */
export class ApiError extends Error {
  code: ApiErrorCode
  constructor(code: ApiErrorCode, message?: string) {
    super(message ?? MESSAGES[code])
    this.name = 'ApiError'
    this.code = code
  }
}

/** A message to show the person for any error from `api`. */
export const errorText = (e: unknown, fallback = 'Something went wrong. Please try again.') => (e instanceof ApiError ? e.message : fallback)

export interface Answer {
  reply: string
  replyEn?: string
  rung: Rung
  source?: { recipeId: string; step: number } // which recipe step it came from (the original is sacred)
  offerWeb?: boolean // not in their memory: may the narrator look it up?
}

export interface MediaMeta {
  mime: string
  secs: number
  kind: 'audio' | 'video' | 'image'
}

export interface HeirloomApi {
  // ── Sign-in and family ──
  /** Text a one-time code to +91 phone. */
  sendCode(phone: string): Promise<void>
  /** Check the code. Signs in and returns the member if the number is known; `member: undefined` = new number. */
  verifyCode(phone: string, code: string): Promise<{ member?: Member }>
  joinFamily(inviteCode: string, name: string, phone: string): Promise<Member>
  startFamily(familyName: string, name: string, phone: string): Promise<Member>
  signOut(): Promise<void>
  renameFamily(name: string): Promise<void>
  createInvite(role: Role): Promise<Invite>
  cancelInvite(code: string): Promise<void>
  /** Throws `last-admin` if it would leave the family without an admin. */
  setRole(memberId: string, role: Role): Promise<void>
  removeMember(memberId: string): Promise<void>

  // ── People (whose recipes they are) ──
  addProfile(p: NewPerson): Promise<Profile>

  // ── Recipes ──
  saveRecipe(r: Recipe): Promise<void>
  approveRecipe(r: Recipe): Promise<Recipe>
  deleteRecipe(id: string): Promise<void>
  addNote(recipeId: string, text: string): Promise<void>
  deleteNote(recipeId: string, index: number): Promise<void>

  // ── Capture ──
  /** Store a recording or photo. Returns its key. */
  uploadMedia(blob: Blob, meta: MediaMeta): Promise<string>
  /** A link to play/show stored media (a presigned S3 GET later). Call `release()` when done. undefined if it's gone. */
  getMedia(key: string): Promise<{ url: string; kind: MediaMeta['kind']; release(): void } | undefined>
  /** Turn a recording into a draft recipe. `onStage(i)` reports progress (0 upload, 1 listen, 2 extract, 3 pictures). */
  processRecording(profileId: string, source: Exclude<RecipeSource, 'typed'>, mediaKey?: string, onStage?: (stage: number) => void): Promise<Recipe>
  /** An empty draft to type an old notebook recipe into. */
  createTypedDraft(profileId: string): Promise<Recipe>

  // ── Talk ──
  /** Ask an elder. Answers come only from their approved recipes (the answering ladder). */
  ask(profileId: string, question: string): Promise<Answer>
  /** The narrator looks something up on the web, after the person said yes. */
  lookUp(profileId: string, question: string): Promise<Answer>

  // ── Kitchen measures ──
  saveCalibration(c: Calibration, oldUnit?: string): Promise<void>
  deleteCalibration(unit: string): Promise<void>

  // ── Voice consent ──
  recordConsent(profileId: string, c: Omit<Consent, 'confirmedBy' | 'recordedOn'>): Promise<void>
  withdrawConsent(profileId: string): Promise<void>

  /** Only in the demo build. */
  demo?: {
    signInAs(phone: string): Promise<Member | undefined>
    reset(): Promise<void>
  }
}
