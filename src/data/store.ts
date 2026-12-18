import { useSyncExternalStore } from 'react'
import {
  recipes as seedRecipes,
  profiles as seedProfiles,
  family as seedFamily,
  members as seedMembers,
  calibrations as seedCalibrations,
  type Calibration,
  type Consent,
  type Family,
  type Invite,
  type Member,
  type Profile,
  type Recipe,
  type RecipeSource,
  type Role,
} from './mock'
import { deleteRecording } from '../lib/media'

// Tiny in-browser store: recipes, the people they belong to, the family, its members and who is signed in.
// Kept in localStorage, so the installed app keeps its data between launches. "Reset demo data" on the
// Family page puts the sample kitchen back. The backend (DynamoDB + Cognito) replaces this later.
const PREFIX = 'hl.'
function load<T>(key: string, seed: T): T {
  try {
    const v = localStorage.getItem(PREFIX + key)
    return v ? (JSON.parse(v) as T) : seed
  } catch {
    return seed
  }
}
function persist(key: string, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: keep it in memory */
  }
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** One saved value that components can watch. */
function slice<T>(key: string, seed: T) {
  let value = load(key, seed)
  return {
    get: () => value,
    set(next: T) {
      value = next
      persist(key, next)
      listeners.forEach((l) => l())
    },
    reset() {
      this.set(seed)
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

const recipes = slice<Recipe[]>('recipes', seedRecipes)
const people = slice<Profile[]>('profiles', seedProfiles)
const fam = slice<Family>('family', seedFamily)
const mems = slice<Member[]>('members', seedMembers)
const invites = slice<Invite[]>('invites', [])
const session = slice<string | undefined>('session', undefined) // signed-in member id
const cals = slice<Calibration[]>('calibrations', seedCalibrations)

// The old sessionStorage copy (before 2026-12-18) is no longer used
try {
  for (const k of ['hl.recipes', 'hl.profiles']) sessionStorage.removeItem(k)
} catch {
  /* ignore */
}

const today = () => new Date().toISOString().slice(0, 10)
const slug = (s: string, fallback: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback
const uniqueId = (base: string, taken: (id: string) => boolean) => {
  let id = base
  for (let i = 2; taken(id); i++) id = `${base}-${i}`
  return id
}

// ── Recipes ──
export const useRecipes = recipes.use
export const useRecipe = (id?: string) => useRecipes().find((r) => r.id === id)

export function saveRecipe(r: Recipe) {
  const all = recipes.get()
  recipes.set(all.some((x) => x.id === r.id) ? all.map((x) => (x.id === r.id ? r : x)) : [r, ...all])
}

export function approveRecipe(r: Recipe) {
  saveRecipe({ ...r, status: 'approved', approvedBy: myName(), approvedOn: today() })
}

export function deleteRecipe(id: string) {
  const rec = recipes.get().find((x) => x.id === id)?.recordingId
  if (rec) void deleteRecording(rec)
  recipes.set(recipes.get().filter((x) => x.id !== id))
}

// ── Family notes ("add your touch") ──
export function addNote(recipeId: string, text: string) {
  const r = recipes.get().find((x) => x.id === recipeId)
  const t = text.trim()
  if (!r || !t) return
  saveRecipe({ ...r, notes: [...r.notes, { by: myName(), byId: me()?.id, on: today(), text: t }] })
}

export function deleteNote(recipeId: string, index: number) {
  const r = recipes.get().find((x) => x.id === recipeId)
  if (r) saveRecipe({ ...r, notes: r.notes.filter((_, i) => i !== index) })
}

// ── People (recipe owners) ──
export const useProfiles = people.use
export const useProfile = (id?: string) => useProfiles().find((p) => p.id === id)
export const getProfile = (id: string) => people.get().find((p) => p.id === id)

export interface NewPerson {
  name: string // what the family calls them: "Nani", "Mausi", "Papa"
  relation?: string // full name
  lang?: string
  addressAs?: string // how they address the cook: "beta"
}

export function addProfile(n: NewPerson): Profile {
  const name = n.name.trim()
  const p: Profile = {
    id: uniqueId(slug(name, 'person'), (id) => people.get().some((x) => x.id === id)),
    name,
    relation: n.relation?.trim() || name,
    lang: n.lang?.trim() || 'Hindi',
    addressAs: n.addressAs?.trim() || 'beta',
    voiceStatus: 'none',
    initials: [...name][0]?.toUpperCase() ?? '?',
    tint: 'primary',
  }
  people.set([...people.get(), p])
  return p
}

// ── Voice consent ──
/** Save consent. The voice model itself is built by the backend later; until then the status is "being prepared". */
export function recordConsent(profileId: string, c: Omit<Consent, 'confirmedBy' | 'recordedOn'>) {
  const consent: Consent = { ...c, confirmedBy: myName(), recordedOn: today() }
  people.set(people.get().map((p) => (p.id === profileId ? { ...p, consent, voiceStatus: 'consent-recorded' } : p)))
}

/** Withdraw consent: deletes the consent recording and (later) the voice model. Answers go back to text only. */
export function withdrawConsent(profileId: string) {
  const p = people.get().find((x) => x.id === profileId)
  if (p?.consent?.recordingId) void deleteRecording(p.consent.recordingId)
  people.set(people.get().map((x) => (x.id === profileId ? { ...x, consent: undefined, voiceStatus: 'none' } : x)))
}

// ── Kitchen measures (calibration) ──
export const useCalibrations = cals.use

/** Add or update a measure. Saving under a new name adds it. */
export function saveCalibration(c: Calibration, oldUnit = c.unit) {
  const next: Calibration = { ...c, unit: c.unit.trim().toLowerCase(), setBy: myName(), setOn: today() }
  const all = cals.get()
  const i = all.findIndex((x) => x.unit === oldUnit)
  const old = all[i]
  if (old?.photoId && old.photoId !== next.photoId) void deleteRecording(old.photoId)
  cals.set(i >= 0 ? all.map((x, j) => (j === i ? next : x)) : [...all, next])
}

export function deleteCalibration(unit: string) {
  const c = cals.get().find((x) => x.unit === unit)
  if (c?.photoId) void deleteRecording(c.photoId)
  cals.set(cals.get().filter((x) => x.unit !== unit))
}

// ── Family, members, sign-in ──
export const useFamily = fam.use
export const useMembers = mems.use
export const useInvites = invites.use
export const useMe = (): Member | undefined => {
  const id = session.use()
  return useMembers().find((m) => m.id === id)
}
const me = () => mems.get().find((m) => m.id === session.get())
export const myName = () => me()?.name ?? 'Someone'

export const findMemberByPhone = (phone: string) => mems.get().find((m) => m.phone === phone)

export function signIn(memberId: string) {
  session.set(memberId)
}
export function signOut() {
  session.set(undefined)
}

export function renameFamily(name: string) {
  fam.set({ ...fam.get(), name: name.trim() || fam.get().name })
}

function addMember(name: string, phone: string, role: Role): Member {
  const m: Member = {
    id: uniqueId(`u-${slug(name, 'member')}`, (id) => mems.get().some((x) => x.id === id)),
    name: name.trim(),
    phone,
    role,
    joinedOn: today(),
  }
  mems.set([...mems.get(), m])
  return m
}

/** Start a brand-new, empty family kitchen with you as its admin. */
export function startFamily(familyName: string, yourName: string, phone: string): Member {
  fam.set({ id: `f-${Date.now().toString(36)}`, name: familyName.trim() })
  mems.set([])
  invites.set([])
  people.set([])
  recipes.set([])
  cals.reset() // everyone starts from the usual sizes
  const m = addMember(yourName, phone, 'admin')
  signIn(m.id)
  return m
}

export const findInvite = (code: string) => invites.get().find((i) => i.code === code.trim().toUpperCase())

/** Join with an invite code. Returns undefined if the code isn't valid. */
export function joinFamily(code: string, yourName: string, phone: string): Member | undefined {
  const inv = findInvite(code)
  if (!inv) return undefined
  invites.set(invites.get().filter((i) => i !== inv))
  const m = addMember(yourName, phone, inv.role)
  signIn(m.id)
  return m
}

export function createInvite(role: Role): Invite {
  // No 0/O or 1/I: easy to read out over the phone
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  do code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => abc[b % abc.length]).join('')
  while (findInvite(code))
  const inv: Invite = { code, role, createdBy: myName(), createdOn: today() }
  invites.set([inv, ...invites.get()])
  return inv
}
export const cancelInvite = (code: string) => invites.set(invites.get().filter((i) => i.code !== code))

const admins = () => mems.get().filter((m) => m.role === 'admin')

/** Change someone's role. Refuses to leave the family without an admin. */
export function setRole(memberId: string, role: Role): boolean {
  const m = mems.get().find((x) => x.id === memberId)
  if (!m) return false
  if (m.role === 'admin' && role !== 'admin' && admins().length === 1) return false
  mems.set(mems.get().map((x) => (x.id === memberId ? { ...x, role } : x)))
  return true
}

export function removeMember(memberId: string): boolean {
  const m = mems.get().find((x) => x.id === memberId)
  if (!m || m.id === session.get()) return false
  if (m.role === 'admin' && admins().length === 1) return false
  mems.set(mems.get().filter((x) => x.id !== memberId))
  return true
}

/** Put the sample Sharma kitchen back (keeps you signed in if you are one of its members). */
export function resetDemo() {
  for (const s of [recipes, people, fam, mems, invites, cals]) s.reset()
  if (!me()) session.set(undefined)
}

/** What draft the AI pipeline would hand back after processing a recording (mock). */
export function createDraft(p: Profile, source: RecipeSource, recordingId?: string): Recipe {
  const id = `draft-${Date.now().toString(36)}`
  const base = { id, profileId: p.id, status: 'in-review' as const, source, addedBy: myName(), tags: [], notes: [], ...(recordingId && { recordingId }) }
  const draft: Recipe =
    source === 'typed'
      ? { ...base, title: '', titleEn: '', minutes: 30, serves: '4 people', ingredients: [{ name: '', qty: '' }], steps: [{ n: 1, text: '' }] }
      : {
          ...base,
          title: 'Aloo Paratha',
          titleEn: 'Potato-stuffed flatbread',
          minutes: 45,
          serves: '6 parathas',
          ingredients: [
            { name: 'Whole wheat atta', qty: '2', unit: 'katori' },
            { name: 'Boiled potatoes', qty: '4' },
            { name: 'Green chillies, chopped', qty: '2', unsure: `${p.name} said "do-teen" (2 or 3)` },
            { name: 'Ajwain', qty: '1', unit: 'chammach' },
            { name: 'Ghee', qty: 'for roasting' },
          ],
          steps: [
            { n: 1, text: 'Knead the atta with water into a soft dough and rest it.', cue: 'Aata naram ho, kaan ki lau jaisa', cueEn: 'Soft, like an earlobe', clip: [18, 52] },
            { n: 2, text: 'Mash the potatoes with chillies, ajwain and salt.', clip: [60, 98] },
            { n: 3, text: 'Stuff a ball of filling into the dough and roll it out gently.', clip: [110, 170], unsure: 'Two people were talking at once here' },
            { n: 4, text: 'Roast on a hot tawa with ghee on both sides.', cue: 'Jab sunehre daag aa jayein', cueEn: 'When golden spots appear', clip: [180, 230] },
          ],
        }
  saveRecipe(draft)
  return draft
}
