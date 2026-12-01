import { useMutation } from '@tanstack/react-query';
import type { Mutation } from './types';

// The hook a workspace that only receives against a purchase order binds in place of a change it does not make; the
// binding's `receiveOnly` hides every action that would run it
export function readOnlyMutation<TData, TVars>(): Mutation<TData, TVars> {
  return function useReadOnlyMutation(options) {
    return useMutation({
      ...options,
      mutationFn: () => Promise.reject(new Error('Purchase orders are changed in the purchasing organization')),
    });
  };
}
