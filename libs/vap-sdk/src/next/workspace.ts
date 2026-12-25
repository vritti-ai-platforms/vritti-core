// Where a visitor is shopping: the reader, the switch actions, and the cookie's name.

export type { PartyActionState } from './state.js';
export { VISITOR_COOKIE, VISITOR_TTL_SECONDS } from './visitor-pointer.js';
export {
  linkVisitorSession,
  resolveWorkspace,
  seededWorkspace,
  unlinkVisitorSession,
  type VisitorSessionRow,
  vapSdk,
  type Workspace,
} from './visitor-session.js';
export {
  setSalesChannelAction,
  setStoreAction,
  switchSalesChannelAction,
  switchStoreAction,
} from './workspace-actions.js';
