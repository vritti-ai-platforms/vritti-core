import { RECORDS_CHANGED, type RecordsChangedEvent } from '@vritti/platform/activity';
import { readChangedRecords, readShownAgain } from '@vritti/quantum-ui-native/apollo';
import { ensureFreshSession, getAxios, getToken, renewRefusedSession } from '@vritti/quantum-ui-native/utils';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import EventSource from 'react-native-sse';
import type { AuthStatusResponse } from '../../types/auth-status';
import { keepConnected } from './liveConnection';

const EVENTS = ['auth-state', RECORDS_CHANGED, 'heartbeat'] as const;
type LiveEvent = (typeof EVENTS)[number];

// An expired or refused token would be answered as signed out, so it is renewed first
async function connect(baseURL: string, refusedToken: string | null): Promise<EventSource<LiveEvent> | null> {
  const isSignedIn = refusedToken ? await renewRefusedSession(refusedToken) : await ensureFreshSession();
  if (!isSignedIn) return null;
  return new EventSource<LiveEvent>(`${baseURL.replace(/\/$/, '')}/auth/status`, {
    headers: {
      Authorization: `Bearer ${getToken()}`,
      // Tells SSE handler to deliver MOBILE route blocks instead of WEB.
      'X-Platform': Platform.OS,
    },
    // Tells keepConnected at once when the server ends the connection
    pollingInterval: 1,
  });
}

// Streams the signed-in user's status, and reads again what others changed while the app shows it
export function useAuthStatusStream(enabled: boolean) {
  const [authState, setAuthState] = useState<AuthStatusResponse | null>(null);
  const baseURL = getAxios().defaults.baseURL;

  useEffect(() => {
    if (!enabled || !baseURL) return;

    let usedToken: string | null = null;
    let refusedToken: string | null = null;

    return keepConnected<LiveEvent>({
      connect: async () => {
        const source = await connect(baseURL, refusedToken);
        if (source) {
          usedToken = getToken();
          refusedToken = null;
        }
        return source;
      },
      events: EVENTS,
      onEvent: (type, data) => {
        if (type === 'auth-state') {
          const state = JSON.parse(data) as AuthStatusResponse;
          // Signed out only when the session can't be renewed, which connecting again finds out
          if (!state.isAuthenticated) {
            refusedToken = usedToken;
            return false;
          }
          setAuthState(state);
        }
        if (type === RECORDS_CHANGED) {
          readChangedRecords((JSON.parse(data) as RecordsChangedEvent).records.map((record) => record.type));
        }
        return true;
      },
      // What others changed while the connection was down was not heard
      onOpen: (again) => {
        if (again) readShownAgain();
      },
    });
  }, [baseURL, enabled]);

  return { authState };
}
