import {
  clearTokens,
  getStoredMobileBaseURL,
  initializeMobileSession,
  setMobileBaseURL,
  setOnSessionExpired,
} from '@vritti/quantum-ui-native/utils';
import { useCallback, useEffect, useState } from 'react';
import { purgeApolloCache } from '../../config/apollo';
import { resolveStoredApiBaseURL } from '../../services/auth';
import type { AuthStatusResponse } from '../../types/auth-status';
import { useAuthStatusStream } from './useAuthStatusStream';

export type AuthSessionPhase = 'bootstrapping' | 'signedOut' | 'awaitingStatus' | 'authenticated';
export type AuthSessionOrigin = 'login' | 'restore' | null;

export function useAuthSessionController() {
  const [phase, setPhase] = useState<AuthSessionPhase>('bootstrapping');
  const [authState, setAuthState] = useState<AuthStatusResponse | null>(null);
  const [hasTenantBaseURL, setHasTenantBaseURL] = useState(false);
  const [sessionOrigin, setSessionOrigin] = useState<AuthSessionOrigin>(null);

  const resetSignedOutState = useCallback(() => {
    void purgeApolloCache();
    setAuthState(null);
    setHasTenantBaseURL(false);
    setSessionOrigin(null);
    setPhase('signedOut');
  }, []);

  const { authState: streamAuthState } = useAuthStatusStream(
    hasTenantBaseURL && (phase === 'awaitingStatus' || phase === 'authenticated'),
  );

  useEffect(() => {
    if (!streamAuthState) return;

    setAuthState(streamAuthState);
    setHasTenantBaseURL(true);
    setPhase('authenticated');
  }, [streamAuthState]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      setPhase('bootstrapping');

      try {
        // Swap the handler rather than reconfiguring — reconfiguring replaces every section
        setOnSessionExpired(resetSignedOutState);
        const previousBaseURL = await getStoredMobileBaseURL();
        const storedBaseURL = previousBaseURL && resolveStoredApiBaseURL(previousBaseURL);
        if (storedBaseURL) await setMobileBaseURL(storedBaseURL);
        else await clearTokens();
        const restored = await initializeMobileSession();

        if (!active) return;

        setAuthState(null);
        setHasTenantBaseURL(!!storedBaseURL);
        if (restored && !!storedBaseURL) {
          // Restored from stored tokens on relaunch — not a fresh login, so skip the picker and restore the last-used BU.
          setSessionOrigin('restore');
          setPhase('awaitingStatus');
        } else {
          setPhase('signedOut');
        }
      } catch {
        if (active) {
          setAuthState(null);
          setHasTenantBaseURL(false);
          setPhase('signedOut');
        }
      }
    };

    void restoreSession();

    return () => {
      active = false;
    };
  }, [resetSignedOutState]);

  const beginStatusConfirmation = useCallback(() => {
    setAuthState(null);
    setHasTenantBaseURL(true);
    // Fresh login — the BU picker should appear after this (every login asks).
    setSessionOrigin('login');
    setPhase('awaitingStatus');
  }, []);

  const logout = useCallback(async () => {
    await clearTokens();
    resetSignedOutState();
  }, [resetSignedOutState]);

  return {
    phase,
    authState,
    sessionOrigin,
    beginStatusConfirmation,
    logout,
  };
}
