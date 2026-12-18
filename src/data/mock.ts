// Mock data shaped like the planned DynamoDB items (see Heirloom Architecture.pdf, "Data model").
// Swap these for API calls once the backend exists.

export type Role = 'admin' | 'contributor' | 'listener'
export type VoiceStatus = 'none' | 'consent-recorded' | 'ready'
export type RecipeStatus = 'approved' | 'in-review'
export type RecipeSource = 'video' | 'voice' | 'typed'

export interface Profile {
  id: string
  name: string
  relation: string // what the family calls them
  lang: string
  addressAs: string
  voiceStatus: VoiceStatus
  consent?: Consent // why we may use their voice (PROFILE#dadi#CONSENT in the PDF)
  initials: string
  tint: 'primary' | 'leaf' | 'indigo' | 'gold'
}

// Spoken consent before any voice cloning, or, for elders who have passed away, an admin's confirmation (Remembrance mode).
export interface Consent {
  mode: 'spoken' | 'remembrance'
  recordingId?: string // the spoken consent line (on this device for now; S3 later)
  line?: string // what they said
  confirmedBy: string // the admin who heard it / confirmed the right to use the recordings
  recordedOn: string // ISO date
}

export interface Ingredient {
  name: string
  qty: string
  unit?: string // family unit like katori / mutthi
  unsure?: string // the AI flagged this for the family to check (why, in plain words)
}

export interface Step {
  n: number
  text: string
  cue?: string // sensory cue in her words
  cueEn?: string
  clip?: [number, number] // seconds into the original recording (none for typed recipes)
  unsure?: string // the AI flagged this for the family to check
}

/** A family member's own touch ("used less sugar"). Kept apart from the elder's original, under their name. */
export interface Note {
  by: string
  text: string
  on?: string // ISO date
  byId?: string // member id, so people can delete their own notes
}

export interface Recipe {
  id: string
  profileId: string
  title: string
  titleEn: string
  status: RecipeStatus
  source: RecipeSource
  addedBy: string
  approvedBy?: string // who in the family approved it
  approvedOn?: string // ISO date
  recordingId?: string // the original video/voice recording (on this device for now; S3 key later)
  tags: string[]
  minutes: number
  serves: string
  ingredients: Ingredient[]
  steps: Step[]
  notes: Note[]
}

// ── Family and its members (Cognito users later; each family = a Cognito group) ──
export interface Family {
  id: string
  name: string
}
export interface Member {
  id: string
  name: string // what the family calls them
  phone: string // 10 digits, India (+91)
  role: Role
  joinedOn: string // ISO date
}
export interface Invite {
  code: string
  role: Role
  createdBy: string // member name
  createdOn: string
}

export const family: Family = { id: 'f1', name: 'The Sharma Kitchen' }

// Demo sign-ins, one per role
export const members: Member[] = [
  { id: 'u-riya', name: 'Riya', phone: '9876500001', role: 'admin', joinedOn: '2026-11-20' },
  { id: 'u-arjun', name: 'Arjun', phone: '9876500002', role: 'contributor', joinedOn: '2026-11-22' },
  { id: 'u-papa', name: 'Papa', phone: '9876500003', role: 'listener', joinedOn: '2026-11-25' },
]

export const voiceLabel = {
  ready: { text: 'Voice ready', tone: 'leaf' as const },
  'consent-recorded': { text: 'Voice being prepared', tone: 'gold' as const },
  none: { text: 'Text only', tone: 'neutral' as const },
}

export const roleInfo: Record<Role, { label: string; can: string }> = {
  admin: { label: 'Admin', can: 'Runs the family: invites people, records voice consent, plus everything a contributor can do.' },
  contributor: { label: 'Contributor', can: 'Records and types recipes, checks drafts and approves them.' },
  listener: { label: 'Listener', can: 'Cooks, talks and adds notes. Cannot add or change recipes.' },
}

// The family's own measures ("ek katori" = this bowl). Stored per family: FAMILY#f1 / CALIB#katori in the PDF.
export interface Calibration {
  unit: string // what the family says: katori, mutthi, chammach, gilaas…
  ml: number
  hint: string // which one: "the steel bowl with the dented rim"
  photoId?: string // photo of the actual bowl (on this device for now)
  setBy?: string
  setOn?: string // ISO date
}

export const calibrations: Calibration[] = [
  { unit: 'katori', ml: 180, hint: 'the steel bowl with the dented rim', setBy: 'Riya', setOn: '2026-11-28' },
  { unit: 'mutthi', ml: 40, hint: "Dadi's handful" },
  { unit: 'chammach', ml: 15, hint: 'the big serving spoon' },
]

export const profiles: Profile[] = [
  { id: 'dadi', name: 'Dadi', relation: 'Kamla Sharma', lang: 'Hindi · Hinglish', addressAs: 'beta', voiceStatus: 'ready', initials: 'दा', tint: 'primary', consent: { mode: 'spoken', line: 'Main, Kamla Sharma, apni marzi se ijazat deti hoon…', confirmedBy: 'Riya', recordedOn: '2026-11-21' } },
  { id: 'nani', name: 'Nani', relation: 'Saroj Mehta', lang: 'Punjabi · Hindi', addressAs: 'puttar', voiceStatus: 'consent-recorded', initials: 'ना', tint: 'primary', consent: { mode: 'spoken', line: 'Main, Saroj Mehta, apni marzi se ijazat deti hoon…', confirmedBy: 'Arjun', recordedOn: '2026-12-10' } },
  { id: 'bua', name: 'Bua ji', relation: 'Sunita Sharma', lang: 'Hindi · English', addressAs: 'bachche', voiceStatus: 'none', initials: 'बु', tint: 'primary' },
]

export const recipes: Recipe[] = [
  {
    id: 'halwa',
    profileId: 'dadi',
    title: 'Gajar ka Halwa',
    titleEn: 'Carrot halwa',
    status: 'approved',
    source: 'video',
    addedBy: 'Riya',
    approvedBy: 'Riya',
    approvedOn: '2026-11-28',
    tags: ['winter', 'lohri', 'sweet'],
    minutes: 75,
    serves: '6 people',
    ingredients: [
      { name: 'Red carrots, grated', qty: '1 kg' },
      { name: 'Full-cream milk', qty: '4', unit: 'katori' },
      { name: 'Desi ghee', qty: '4', unit: 'chammach' },
      { name: 'Sugar', qty: '1', unit: 'katori' },
      { name: 'Khoya', qty: '200 g' },
      { name: 'Cashews and almonds', qty: '1', unit: 'mutthi' },
      { name: 'Green cardamom, crushed', qty: '5 pods' },
    ],
    steps: [
      { n: 1, text: 'Heat the ghee in a heavy kadhai on medium flame.', cue: 'Ghee pighal ke halki si khushboo aane lage', cueEn: 'Until it melts and smells faintly nutty', clip: [42, 61] },
      { n: 2, text: 'Add the grated carrots and stir for about 10 minutes.', cue: 'Gajar ka rang thoda gehra ho jaye', cueEn: 'Until the carrots darken a little', clip: [95, 140] },
      { n: 3, text: 'Pour in the milk and let it simmer, stirring every few minutes.', cue: 'Jab tak doodh poora sookh na jaye', cueEn: 'Until the milk has completely dried up', clip: [212, 236] },
      { n: 4, text: 'Add sugar. It will turn wet again; keep stirring.', cue: 'Phir se gaadha ho jaye aur kinare chhodne lage', cueEn: 'Until it thickens again and leaves the sides', clip: [301, 330] },
      { n: 5, text: 'Crumble in the khoya and cardamom, mix well.', clip: [355, 371] },
      { n: 6, text: 'Fry the nuts in a little ghee and add on top.', cue: 'Jab ghee chhodne lage, tab samjho ban gaya', cueEn: 'When the ghee separates, it is done', clip: [402, 431] },
    ],
    notes: [{ by: 'Riya', byId: 'u-riya', on: '2026-12-01', text: 'Used ¾ katori sugar, still sweet enough.' }],
  },
  {
    id: 'til-ladoo',
    profileId: 'dadi',
    title: 'Til ke Ladoo',
    titleEn: 'Sesame jaggery ladoo',
    status: 'approved',
    source: 'voice',
    addedBy: 'Arjun',
    approvedBy: 'Riya',
    approvedOn: '2026-12-02',
    tags: ['winter', 'lohri'],
    minutes: 40,
    serves: '20 ladoos',
    ingredients: [
      { name: 'White sesame', qty: '2', unit: 'katori' },
      { name: 'Jaggery', qty: '1', unit: 'katori' },
      { name: 'Ghee', qty: '1', unit: 'chammach' },
    ],
    steps: [
      { n: 1, text: 'Dry-roast the sesame on low flame.', cue: 'Til chatakne lage', cueEn: 'Until the seeds start to pop', clip: [20, 48] },
      { n: 2, text: 'Melt jaggery with ghee.', cue: 'Ek boond paani mein daalo, toh goli ban jaye', cueEn: 'A drop in water should form a ball', clip: [60, 110] },
      { n: 3, text: 'Mix and shape ladoos while warm, with wet palms.', clip: [120, 160] },
    ],
    notes: [],
  },
  {
    id: 'kadhi',
    profileId: 'dadi',
    title: 'Punjabi Kadhi Pakora',
    titleEn: 'Yogurt curry with fritters',
    status: 'in-review',
    source: 'video',
    addedBy: 'Arjun',
    tags: ['everyday'],
    minutes: 60,
    serves: '4 people',
    ingredients: [
      { name: 'Sour curd', qty: '2', unit: 'katori' },
      { name: 'Besan', qty: '3', unit: 'chammach', unsure: 'She said "teen-chaar chammach" (3 or 4 spoons)' },
      { name: 'Water', qty: '6', unit: 'katori' },
      { name: 'Haldi and salt', qty: 'to taste' },
      { name: 'Onion pakoras', qty: '12' },
    ],
    steps: [
      { n: 1, text: 'Whisk curd and besan with water until smooth.', clip: [10, 30] },
      { n: 2, text: 'Bring it to a boil on high flame, stirring all the time.', cue: 'Jab tak ubaal na aa jaye, chalate raho', cueEn: 'Keep stirring until it boils', clip: [44, 70], unsure: 'The kitchen was noisy here, so some words may be wrong' },
      { n: 3, text: 'Lower the flame and simmer for 30 minutes.', cue: 'Kadhi patli se gaadhi ho jaye', cueEn: 'Until it goes from thin to thick', clip: [120, 150] },
      { n: 4, text: 'Add the pakoras five minutes before switching off.', clip: [400, 420] },
    ],
    notes: [],
  },
  {
    id: 'pinni',
    profileId: 'nani',
    title: 'Atta Pinni',
    titleEn: 'Wheat flour winter sweet',
    status: 'approved',
    source: 'video',
    addedBy: 'Riya',
    approvedBy: 'Arjun',
    approvedOn: '2026-12-09',
    tags: ['winter', 'lohri'],
    minutes: 50,
    serves: '15 pinnis',
    ingredients: [
      { name: 'Whole wheat atta', qty: '2', unit: 'katori' },
      { name: 'Ghee', qty: '1', unit: 'katori' },
    ],
    steps: [{ n: 1, text: 'Roast atta in ghee on low flame.', cue: 'Khushboo aur rang badaam jaisa', cueEn: 'Nutty smell, almond colour', clip: [30, 90] }],
    notes: [],
  },
]

export const recipesFor = (profileId: string) => recipes.filter((r) => r.profileId === profileId)
export const getProfile = (id?: string) => profiles.find((p) => p.id === id)
export const getRecipe = (id?: string) => recipes.find((r) => r.id === id)

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// ── Talk: scripted demo of the answering ladder ──────────────────────────
export type Rung = 'in-memory' | 'partly-known' | 'not-in-memory' | 'off-topic' | 'narrator'

export interface ScriptedTurn {
  ask: string
  reply: string
  replyEn: string
  rung: Rung
  source?: { recipeId: string; step: number }
  offerWeb?: boolean
  keywords?: string[] // words in a spoken question that pick this answer (demo matching)
}

export const talkScript: ScriptedTurn[] = [
  {
    ask: 'Dadi, halwe mein doodh kab daalu?',
    reply: 'Haan beta, pehle gajar ko ghee mein bhuno, rang thoda gehra ho jaye. Phir doodh daalo aur tab tak pakao jab tak poora sookh na jaye.',
    replyEn: 'Yes child, first fry the carrots in ghee until they darken a little. Then add the milk and cook until it dries up completely.',
    rung: 'in-memory',
    source: { recipeId: 'halwa', step: 3 },
    keywords: ['doodh', 'dudh', 'milk', 'halwa', 'halwe', 'halva', 'gajar', 'carrot'],
  },
  {
    ask: 'Lauki ka halwa bhi aise hi banta hai?',
    reply: 'Gajar wala toh yaad hai, par lauki ka maine kabhi bataya nahi beta.',
    replyEn: "I remember the carrot one, but I never told you the bottle-gourd one, child.",
    rung: 'partly-known',
    source: { recipeId: 'halwa', step: 2 },
    keywords: ['lauki', 'louki', 'ghiya', 'bottle gourd', 'dudhi'],
  },
  {
    ask: 'Dadi, biryani kaise banate hain?',
    reply: 'Beta, yeh toh maine kabhi likhwaya nahi… chaho toh internet se dekh ke bata doon?',
    replyEn: "Child, I never told you this one… shall I look it up online for you?",
    rung: 'not-in-memory',
    offerWeb: true,
    keywords: ['biryani', 'biriyani', 'pulao', 'chicken', 'mutton'],
  },
  {
    ask: 'Aaj cricket match kaun jeeta?',
    reply: 'Arre, main toh rasoi ki baatein jaanti hoon beta. Chalo, aaj kya banayein?',
    replyEn: "Oh, I only know about the kitchen, child. Come, what shall we cook today?",
    rung: 'off-topic',
    keywords: ['cricket', 'match', 'news', 'weather', 'movie', 'film', 'score'],
  },
]

export const webAnswer = {
  reply: 'A common home-style chicken biryani: marinate chicken in curd and spices, par-boil basmati rice, then layer and cook on low heat (dum) for 25 minutes.',
  rung: 'narrator' as Rung,
}

/** A spoken question that matches nothing in the demo script. */
export const talkFallback: ScriptedTurn = {
  ask: '',
  reply: 'Beta, yeh toh maine kabhi sikhaya nahi. Halwe ke baare mein poochho?',
  replyEn: "Child, I never taught you this one. Ask me about the halwa?",
  rung: 'not-in-memory',
}

/** Demo only: pick a scripted answer for what was said. The real version is the persona agent over her approved recipes. */
export function matchTurn(said: string): ScriptedTurn {
  const t = ` ${said.toLowerCase().replace(/[^a-z\s]/g, ' ')} `
  // Most specific first: "lauki ka halwa" must not be answered as plain halwa
  for (const i of [1, 2, 3, 0]) if (talkScript[i].keywords?.some((k) => t.includes(` ${k}`))) return talkScript[i]
  return talkFallback
}
