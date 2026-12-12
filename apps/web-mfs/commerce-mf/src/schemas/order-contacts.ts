import { z } from '@vritti/quantum-ui/zod';

// Whom and where a supplier's orders go to: one of the supplier company's contact people, an email and a phone of the
// company or of that person, and an address of the company; null clears one
export interface OrderContactPayload {
  orderPersonId: string | null;
  orderEmailCommunicationId: string | null;
  orderPhoneCommunicationId: string | null;
  orderAddressId: string | null;
}

export const orderContactShape = {
  orderPersonId: z.uuid().nullish(),
  orderEmailCommunicationId: z.uuid().nullish(),
  orderPhoneCommunicationId: z.uuid().nullish(),
  orderAddressId: z.uuid().nullish(),
};
