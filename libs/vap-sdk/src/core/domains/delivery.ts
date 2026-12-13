import type { ApolloClient } from '@apollo/client';
import { DELIVERY_CHECKS_QUERY } from '../graphql/delivery.js';
import { requireData, run } from '../transport/errors.js';
import type { RequestContext } from '../types.js';

export type DeliveryStatus = 'DELIVERABLE' | 'NOT_DELIVERABLE' | 'UNKNOWN';

export type DeliveryCheck = {
  siteId: string;
  pincode: string;
  status: DeliveryStatus;
  codAvailable: boolean;
};

// Whether the organization's stores deliver to a pincode, asked under the same scope as the cart.
export function createDeliveryOperations(client: ApolloClient, context: RequestContext = {}) {
  const requestContext = { requestContext: context };

  return {
    // Checks whether each store delivers to a six-digit pincode and takes cash on delivery there, at most 20 stores.
    async check(pincode: string, siteIds: string[]): Promise<DeliveryCheck[]> {
      return run(() =>
        client
          .query({
            query: DELIVERY_CHECKS_QUERY,
            variables: { input: { pincode, siteIds } },
            context: requestContext,
            fetchPolicy: 'no-cache',
          })
          .then((r) =>
            requireData(r.data).deliveryChecks.map((check) => ({
              siteId: check.siteId,
              pincode: check.pincode,
              status: check.status,
              codAvailable: check.codAvailable,
            })),
          ),
      );
    },
  };
}

export type DeliveryOperations = ReturnType<typeof createDeliveryOperations>;
