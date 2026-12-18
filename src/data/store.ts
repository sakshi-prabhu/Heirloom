import { useSyncExternalStore } from 'react'
import { recipes as seedRecipes, profiles as seedProfiles, family, type Profile, type Recipe, type RecipeSource } from './mock'
import { deleteRecording } from '../lib/media'

// Tiny in-browser store for recipes and the people they belong to, so drafts, approvals and
// newly added people show up on every screen.
// Kept in sessionStorage: survives a reload, resets in a new tab. The backend (DynamoDB) replaces this later.
function load<T>(key: string, seed: T): T {
  try {
    const v = sessionStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : seed
  } catch {
    return seed
  }
}
function persist(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: keep it in memory */
  }
}

let state: Recipe[] = load('hl.recipes', seedRecipes)
let people: Profile[] = load('hl.profiles', seedProfiles)
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function set(next: Recipe[]) {
  state = next
  persist('hl.recipes', state)
  emit()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useRecipes = () => useSyncExternalStore(subscribe, () => state)
export const useRecipe = (id?: string) => useRecipes().find((r) => r.id === id)

// ── People (recipe owners) ──
export const useProfiles = () => useSyncExternalStore(subscribe, () => people)
export const useProfile = (id?: string) => useProfiles().find((p) => p.id === id)

export interface NewPerson {
  name: string // what the family calls them: "Nani", "Mausi", "Papa"
  relation?: string // full name
  lang?: string
  addressAs?: string // how they address the cook: "beta"
}

export function addProfile(n: NewPerson): Profile {
  const name = n.name.trim()
  const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'person'
  let id = slug
  for (let i = 2; people.some((p) => p.id === id); i++) id = `${slug}-${i}`
  const p: Profile = {
    id,
    name,
    relation: n.relation?.trim() || name,
    lang: n.lang?.trim() || 'Hindi',
    addressAs: n.addressAs?.trim() || 'beta',
    voiceStatus: 'none',
    initials: [...name][0]?.toUpperCase() ?? '?',
    tint: 'primary',
  }
  people = [...people, p]
  persist('hl.profiles', people)
  emit()
  return p
}

export function saveRecipe(r: Recipe) {
  set(state.some((x) => x.id === r.id) ? state.map((x) => (x.id === r.id ? r : x)) : [r, ...state])
}

export function approveRecipe(r: Recipe) {
  saveRecipe({ ...r, status: 'approved', approvedBy: family.you.name, approvedOn: new Date().toISOString().slice(0, 10) })
}

export function deleteRecipe(id: string) {
  const rec = state.find((x) => x.id === id)?.recordingId
  if (rec) void deleteRecording(rec)
  set(state.filter((x) => x.id !== id))
}

/** What the AI pipeline would hand back after processing a recording (mock). */
export function createDraft(p: Profile, source: RecipeSource, recordingId?: string): Recipe {
  const id = `draft-${Date.now().toString(36)}`
  const base = { id, profileId: p.id, status: 'in-review' as const, source, addedBy: family.you.name, tags: [], notes: [], ...(recordingId && { recordingId }) }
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
