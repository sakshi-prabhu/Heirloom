import { matchTurn, talkScript, webAnswer } from '../data/mock'
import * as store from '../data/store'
import { getRecording, saveRecording } from '../lib/media'
import { ApiError, type Answer, type HeirloomApi } from './types'

// The whole backend, faked on this device: data in localStorage (store.ts), media in IndexedDB (media.ts),
// talk answers from the scripted demo. A short delay makes pages behave as they will against a real server.
const LATENCY_MS = 120
const wait = (ms = LATENCY_MS) => new Promise((ok) => setTimeout(ok, ms))
const ok = async <T>(fn: () => T, ms?: number): Promise<T> => {
  await wait(ms)
  return fn()
}

// How long each pipeline stage "takes" (upload, listen, extract, pictures)
const STAGE_MS = 1300
// Empty question (the browser couldn't write down the words): walk through the demo answers in order
const nextTurn = new Map<string, number>()

export const mockApi: HeirloomApi = {
  sendCode: () => ok(() => undefined, 400), // no SMS in the demo
  async verifyCode(phone, code) {
    await wait(300)
    if (!/^\d{6}$/.test(code)) throw new ApiError('invalid-code', 'The code has 6 digits.')
    const member = store.findMemberByPhone(phone)
    if (member) store.signIn(member.id)
    return { member }
  },
  async joinFamily(inviteCode, name, phone) {
    await wait()
    const m = store.joinFamily(inviteCode, name, phone)
    if (!m) throw new ApiError('invite-not-found')
    return m
  },
  startFamily: (familyName, name, phone) => ok(() => store.startFamily(familyName, name, phone)),
  signOut: () => ok(store.signOut, 0),
  renameFamily: (name) => ok(() => store.renameFamily(name)),
  createInvite: (role) => ok(() => store.createInvite(role)),
  cancelInvite: (code) => ok(() => store.cancelInvite(code)),
  async setRole(memberId, role) {
    await wait()
    if (!store.setRole(memberId, role)) throw new ApiError('last-admin')
  },
  async removeMember(memberId) {
    await wait()
    if (!store.removeMember(memberId)) throw new ApiError('last-admin')
  },

  addProfile: (p) => ok(() => store.addProfile(p)),

  saveRecipe: (r) => ok(() => store.saveRecipe(r)),
  async approveRecipe(r) {
    await wait()
    store.approveRecipe(r)
    return { ...r, status: 'approved' }
  },
  deleteRecipe: (id) => ok(() => store.deleteRecipe(id)),
  addNote: (recipeId, text) => ok(() => store.addNote(recipeId, text)),
  deleteNote: (recipeId, index) => ok(() => store.deleteNote(recipeId, index)),

  async uploadMedia(blob, meta) {
    try {
      return await saveRecording({ blob, ...meta })
    } catch {
      throw new ApiError('storage')
    }
  },
  async getMedia(key) {
    const r = await getRecording(key).catch(() => undefined)
    if (!r) return undefined
    const url = URL.createObjectURL(r.blob)
    return { url, kind: r.kind, release: () => URL.revokeObjectURL(url) }
  },
  async processRecording(profileId, source, mediaKey, onStage) {
    const p = store.getProfile(profileId)
    if (!p) throw new ApiError('not-found')
    const stages = source === 'video' ? 4 : 3
    for (let i = 0; i < stages; i++) {
      onStage?.(i)
      await wait(STAGE_MS)
    }
    onStage?.(stages)
    return store.createDraft(p, source, mediaKey)
  },
  async createTypedDraft(profileId) {
    await wait()
    const p = store.getProfile(profileId)
    if (!p) throw new ApiError('not-found')
    return store.createDraft(p, 'typed')
  },

  async ask(profileId, question) {
    await wait(700) // "thinking"
    if (question.trim()) return toAnswer(matchTurn(question))
    const i = nextTurn.get(profileId) ?? 0
    nextTurn.set(profileId, i + 1)
    return toAnswer(talkScript[i % talkScript.length])
  },
  lookUp: () => ok(() => ({ reply: webAnswer.reply, rung: webAnswer.rung }), 900),

  saveCalibration: (c, oldUnit) => ok(() => store.saveCalibration(c, oldUnit)),
  deleteCalibration: (unit) => ok(() => store.deleteCalibration(unit)),

  recordConsent: (profileId, c) => ok(() => store.recordConsent(profileId, c)),
  withdrawConsent: (profileId) => ok(() => store.withdrawConsent(profileId)),

  demo: {
    async signInAs(phone) {
      await wait(0)
      const m = store.findMemberByPhone(phone)
      if (m) store.signIn(m.id)
      return m
    },
    reset: () => ok(store.resetDemo),
  },
}

const toAnswer = (t: (typeof talkScript)[number]): Answer => ({ reply: t.reply, replyEn: t.replyEn, rung: t.rung, source: t.source, offerWeb: t.offerWeb })
