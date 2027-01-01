import type { AuthStatusResponse } from '@services/user.service';
import { useQueryClient } from '@tanstack/react-query';
import { RECORDS_CHANGED, type RecordsChangedEvent } from '@vritti/platform/activity';
import { clearToken, scheduleTokenRefresh, setToken } from '@vritti/quantum-ui/axios';
import { setOrgCountryCode } from '@vritti/quantum-ui/country';
import { isCurrencyCode, setWorkspaceCurrency } from '@vritti/quantum-ui/currency';
import { useSSE } from '@vritti/quantum-ui/hooks';
import { setWorkspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { useRef, useState } from 'react';
import { useRecordsChanged } from './useRecordsChanged';

type AuthEvents = {
  'auth-state': AuthStatusResponse;
  [RECORDS_CHANGED]: RecordsChangedEvent;
};

// Records the org's country and every workspace's currency and timezone before the payload renders a workspace screen;
// a site and a sales org price in their legal entity's currency, and the org and its purchasing orgs in the org default
function recordWorkspaceSettings({
  org,
  sites = [],
  legalEntities = [],
  purchasingOrganizations = [],
  salesOrganizations = [],
}: AuthStatusResponse) {
  for (const site of sites) {
    setWorkspaceTimeZone(site.id, site.timezone);
    if (isCurrencyCode(site.currencyCode)) setWorkspaceCurrency(site.id, site.currencyCode);
  }
  for (const le of legalEntities) {
    if (isCurrencyCode(le.currencyCode)) setWorkspaceCurrency(le.id, le.currencyCode);
  }
  for (const salesOrg of salesOrganizations) {
    const currencyCode = legalEntities.find((le) => le.id === salesOrg.legalEntityId)?.currencyCode;
    if (currencyCode && isCurrencyCode(currencyCode)) setWorkspaceCurrency(salesOrg.id, currencyCode);
  }
  if (!org) return;
  setOrgCountryCode(org.countryCode);
  if (!isCurrencyCode(org.defaultCurrencyCode)) return;
  setWorkspaceCurrency(org.id, org.defaultCurrencyCode);
  for (const purchasingOrg of purchasingOrganizations) {
    setWorkspaceCurrency(purchasingOrg.id, org.defaultCurrencyCode);
  }
}

// Streams auth status via SSE — replaces one-shot query + handles session-revocation in real time, and hears which
// records others changed
export function useAuthStatusStream(enabled = true) {
  const queryClient = useQueryClient();
  const [authState, setAuthState] = useState<AuthStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const wasAuthenticated = useRef(false);
  const wasConnected = useRef(false);
  const readChangedRecords = useRecordsChanged();

  const showAuthState = (response: AuthStatusResponse) => {
    if (response.isAuthenticated) recordWorkspaceSettings(response);
    setAuthState(response);
    setIsLoading(false);

    if (response.isAuthenticated && response.accessToken && response.expiresIn) {
      wasAuthenticated.current = true;
      setToken(response.accessToken);
      scheduleTokenRefresh(response.expiresIn);
    } else if (!response.isAuthenticated && wasAuthenticated.current) {
      // Mid-session revocation: clear credentials — AppRender switches to publicRoutes automatically
      wasAuthenticated.current = false;
      clearToken();
      queryClient.clear();
    }
    // Initial unauthenticated load: just update state — AppRender shows login page via publicRoutes
  };

  const { isConnected } = useSSE<AuthEvents>({
    path: '/auth/status',
    events: ['auth-state', RECORDS_CHANGED],
    enabled,
    autoReconnect: true,
    // Each event as it arrives: the hook's own state holds only the last, which would lose a sign-out followed by a change
    onEvent: (type, event) => {
      if (type === 'auth-state') showAuthState(event as AuthStatusResponse);
      if (type === RECORDS_CHANGED) readChangedRecords(event as RecordsChangedEvent);
    },
    // What others changed while the connection was down was not heard
    onOpen: () => {
      if (wasConnected.current) void queryClient.invalidateQueries();
      wasConnected.current = true;
    },
  });

  return { authResponse: authState, isLoading, isConnected };
}
