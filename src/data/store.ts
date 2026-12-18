import { useSyncExternalStore } from 'react'
import {
  recipes as seedRecipes,
  profiles as seedProfiles,
  calibrations as seedCalibrations,
  demoAccount,
  type Account,
  type Calibration,
  type Consent,
  type Profile,
  type Recipe,
  type RecipeSource,
} from './mock'
import { deleteRecording } from '../lib/media'

// Tiny in-browser store. Each account is one person with their own kitchen: their recipes, elders and measures
// are saved under their account id ("hl.<account>.recipes"), so two people signing in on one phone never mix.
// Kept in localStorage, so the installed app keeps its data between launches. The backend (Cognito + DynamoDB)
// replaces this later.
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
const emit = () => listeners.forEach((l) => l())

/** One saved value for the whole device. */
function slice<T>(key: string, seed: T) {
  let value = load(key, seed)
  return {
    get: () => value,
    set(next: T, quiet = false) {
      value = next
      persist(key, next)
      if (!quiet) emit()
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

const accounts = slice<Account[]>('accounts', [demoAccount])
const session = slice<string | undefined>('session', undefined) // signed-in account id

/** One saved value per account. The demo account starts with the sample kitchen; new accounts start empty. */
function scoped<T>(key: string, seed: (isDemo: boolean) => T) {
  const fullKey = () => `${session.get() ?? 'signed-out'}.${key}`
  const fresh = () => seed(session.get() === demoAccount.id)
  let value = load(fullKey(), fresh())
  return {
    get: () => value,
    set(next: T) {
      value = next
      persist(fullKey(), next)
      emit()
    },
    reload() {
      value = load(fullKey(), fresh())
    },
    reset() {
      value = fresh()
      persist(fullKey(), value)
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

const recipes = scoped<Recipe[]>('recipes', (demo) => (demo ? seedRecipes : []))
const people = scoped<Profile[]>('profiles', (demo) => (demo ? seedProfiles : []))
const cals = scoped<Calibration[]>('calibrations', (demo) => (demo ? seedCalibrations : seedCalibrations.map(({ unit, ml, hint }) => ({ unit, ml, hint }))))
const perAccount = [recipes, people, cals]

// Data saved by earlier versions (shared family, before 2026-12-18 evening) is no longer used
try {
  for (const k of ['recipes', 'profiles', 'family', 'members', 'invites', 'calibrations']) localStorage.removeItem(PREFIX + k)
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

// ── Notes ("add your touch") ──
export function addNote(recipeId: string, text: string) {
  const r = recipes.get().find((x) => x.id === recipeId)
  const t = text.trim()
  if (!r || !t) return
  saveRecipe({ ...r, notes: [...r.notes, { by: myName(), on: today(), text: t }] })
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

// ── Account and sign-in ──
export const useAccount = (): Account | undefined => {
  const id = session.use()
  return accounts.use().find((a) => a.id === id)
}
const current = () => accounts.get().find((a) => a.id === session.get())
export const myName = () => current()?.name ?? 'You'

export const findAccountByPhone = (phone: string) => accounts.get().find((a) => a.phone === phone)

/** Switch to an account (or none) and load its kitchen. */
function switchTo(id: string | undefined) {
  session.set(id, true)
  perAccount.forEach((x) => x.reload())
  emit()
}
export const signIn = (accountId: string) => switchTo(accountId)
export const signOut = () => switchTo(undefined)

/** A new person's own account, with an empty kitchen. */
export function createAccount(name: string, kitchenName: string, phone: string): Account {
  const a: Account = {
    id: uniqueId(`acc-${slug(name, 'me')}`, (id) => accounts.get().some((x) => x.id === id)),
    name: name.trim(),
    phone,
    kitchenName: kitchenName.trim() || `${name.trim()}'s Kitchen`,
    createdOn: today(),
  }
  accounts.set([...accounts.get(), a], true)
  switchTo(a.id)
  return a
}

export function renameKitchen(name: string) {
  const id = session.get()
  if (!name.trim()) return
  accounts.set(accounts.get().map((a) => (a.id === id ? { ...a, kitchenName: name.trim() } : a)))
}

/** Put the sample kitchen back in the demo account. */
export function resetDemo() {
  const others = accounts.get().filter((a) => a.id !== demoAccount.id)
  accounts.set([demoAccount, ...others], true)
  if (session.get() === demoAccount.id) perAccount.forEach((x) => x.reset())
  else for (const k of ['recipes', 'profiles', 'calibrations']) persist(`${demoAccount.id}.${k}`, undefined)
  emit()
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
