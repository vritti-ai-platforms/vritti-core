import type { ApolloClient } from '@apollo/client';
import { createApolloClient } from '@vritti/quantum-ui-native/apollo';
import {
  ensureFreshSession,
  getStoredMobileBaseURL,
  getToken,
  renewRefusedSession,
} from '@vritti/quantum-ui-native/utils';
import { Platform } from 'react-native';
import { ErrorCode } from '../types/error-code';
import { netInfoConnectivity } from './connectivity';
import { apolloCacheStore, getActiveWorkspaceHeader, offlineQueueStore } from './storage';

const created = createApolloClient({
  // A token that ran out while the phone slept is renewed first, as the server would answer it as signed out
  getToken: async () => {
    await ensureFreshSession();
    return getToken();
  },
  resolveBaseURL: getStoredMobileBaseURL,
  // Tenant + platform headers mirror the axios interceptor; Authorization is added from the token.
  // The active workspace resolves to exactly one context header (x-site-id / x-po-id / x-le-id / x-org-id).
  buildHeaders: () => ({
    'X-Platform': Platform.OS,
    ...getActiveWorkspaceHeader(),
  }),
  // On UNAUTHENTICATED, renew and ask again; signed out only when the renewal is refused (mirrors the axios 401 path).
  renewSession: renewRefusedSession,
  unauthenticatedCode: ErrorCode.UNAUTHENTICATED,
  // A session is known by its sessionId, as it has no id
  initialTypePolicies: { UserSession: { keyFields: ['sessionId'] } },
  // Non-secret MMKV snapshot so the last-fetched data renders instantly on relaunch.
  persistence: { mmkv: apolloCacheStore },
  // NetInfo drives replay-on-reconnect; the offline queue persists opted-in writes across app kills.
  connectivity: netInfoConnectivity,
  offline: {
    mmkv: offlineQueueStore,
    captureContext: (): Record<string, string> => getActiveWorkspaceHeader(),
  },
});

export const apolloClient = created.client as unknown as ApolloClient;
export const apolloReady = created.ready;
export const purgeApolloCache = created.purge;
export const purgeApolloPersisted = created.purgePersisted;
