import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { REVOKE_SESSION_MUTATION } from '../../graphql/account';
import type { MessageResponse } from '../../types/account';
import { type UseGqlMutationOptions, useGqlMutation } from '../useGqlMutation';

interface RevokeSessionResult {
  revokeSession: MessageResponse;
}

interface RevokeSessionVariables {
  sessionId: string;
}

type UseRevokeSessionOptions = Omit<UseGqlMutationOptions<RevokeSessionResult, RevokeSessionVariables>, 'mutation'>;

export function useRevokeSession(options?: UseRevokeSessionOptions) {
  return useGqlMutation<RevokeSessionResult, RevokeSessionVariables>(REVOKE_SESSION_MUTATION, {
    toast: {
      loadingMessage: 'Revoking session...',
      successMessage: 'Session revoked successfully',
    },
    update: removeRecord(({ sessionId }) => ({ __typename: 'UserSession', sessionId })),
    ...options,
  });
}
