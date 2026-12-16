import axios from '@vritti/quantum-ui/axios';
import type { SelectOptionsResponse } from '@vritti/quantum-ui/Select';

// Checks whether a party holds an active tax registration a site enrollment can be invoiced under
export function getPartyHasSalesTaxRegistration(partyId: string): Promise<boolean> {
  return axios
    .get<SelectOptionsResponse>('commerce-api/select-api/party-tax-registrations', {
      params: { partyId, limit: 1 },
    })
    .then((r) => r.data.options.length > 0);
}
