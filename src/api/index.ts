import { mockApi } from './mock'
import type { HeirloomApi } from './types'

// Which backend the app talks to. Today: the on-device mock.
// When the AWS backend exists, add `./http.ts` implementing HeirloomApi (fetch to API Gateway with the Cognito token,
// presigned S3 uploads, a WebSocket for processing progress and Talk), and choose it here, e.g. when
// import.meta.env.VITE_API_URL is set. No page needs to change.
export const api: HeirloomApi = mockApi

export { ApiError, errorText } from './types'
export type { Answer, HeirloomApi, MediaMeta } from './types'
