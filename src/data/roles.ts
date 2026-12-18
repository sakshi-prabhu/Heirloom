import type { Member, Role } from './mock'
import { useMe } from './store'

// Who may do what. Roles come from the PDF: admin, contributor, listener (Cognito groups later).
export type Action = 'add' | 'approve' | 'invite' | 'consent' | 'calibrate' | 'note'

const allowed: Record<Role, Action[]> = {
  admin: ['add', 'approve', 'invite', 'consent', 'calibrate', 'note'],
  contributor: ['add', 'approve', 'calibrate', 'note'],
  listener: ['note'],
}

export const can = (m: Member | undefined, a: Action) => !!m && allowed[m.role].includes(a)
export const useCan = (a: Action) => can(useMe(), a)
