import type { Address } from '@vritti/quantum-ui/address';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodAddressField } from '@vritti/quantum-ui/zod';
import {
  type PartyFunctionAssignment,
  type PartyFunctionOption,
  type PartyFunctionResponse,
  partyFunctionAssignmentSchema,
} from './party-functions';

const ADDRESS_FUNCTIONS = ['REGISTERED', 'BILLING', 'SHIPPING'] as const;

export type AddressFunction = (typeof ADDRESS_FUNCTIONS)[number];

export const ADDRESS_FUNCTION_LABELS: Record<AddressFunction, string> = {
  REGISTERED: 'Registered',
  BILLING: 'Bill-to',
  SHIPPING: 'Ship-to',
};

export const ADDRESS_FUNCTION_OPTIONS: PartyFunctionOption[] = ADDRESS_FUNCTIONS.map((value) => ({
  value,
  label: ADDRESS_FUNCTION_LABELS[value],
}));

export const addAddressSchema = z.object({
  address: zodAddressField(),
  functions: z.array(partyFunctionAssignmentSchema),
});

export type AddAddressFormValues = z.input<typeof addAddressSchema>;
export type AddAddressFormData = z.output<typeof addAddressSchema>;

export interface AddAddressPayload {
  address: Address;
  functions?: PartyFunctionAssignment[];
}

export interface PartyAddressRow {
  id: string;
  partyId: string;
  address: Address;
  isActive: boolean;
  functions: PartyFunctionResponse[];
  orderingPurchasingOrgCount: number;
  createdAt: string;
}

export type PartyAddressesTableResponse = TableResponse<PartyAddressRow>;

export type PartyAddressSelectSource = 'id' | 'address';
