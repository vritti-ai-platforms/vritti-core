import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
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

interface AddressParts {
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
}

// Flags what an address still lacks, each on its own field: every address has a city, and one in India a state and a
// six-digit PIN code — what a courier needs to deliver to it. The server checks the same rule
export function refineAddressParts(
  address: AddressParts,
  countryCode: string | null | undefined,
  ctx: z.RefinementCtx,
) {
  if (!address.city?.trim()) ctx.addIssue({ code: 'custom', path: ['city'], message: 'City is required' });
  if (countryCode !== 'IN') return;
  if (!address.region?.trim()) ctx.addIssue({ code: 'custom', path: ['region'], message: 'State is required' });
  if (!/^\d{6}$/.test(address.postalCode?.trim() ?? '')) {
    ctx.addIssue({ code: 'custom', path: ['postalCode'], message: 'Enter a 6-digit PIN code' });
  }
}

export const addAddressSchema = z
  .object({
    line1: z.string().min(1, 'Address line 1 is required').max(255, 'Address line 1 must be at most 255 characters'),
    line2: z.string().max(255).optional(),
    city: z.string().max(120, 'City must be at most 120 characters').optional(),
    region: z.string().max(120, 'State must be at most 120 characters').optional(),
    postalCode: z.string().max(20).optional(),
    countryCode: z.string({ error: 'Select a country' }).length(2, 'Select a country'),
    functions: z.array(partyFunctionAssignmentSchema),
  })
  .superRefine((data, ctx) => refineAddressParts(data, data.countryCode, ctx));

export type AddAddressFormData = z.infer<typeof addAddressSchema>;

export interface AddAddressPayload {
  line1: string;
  line2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  countryCode: string;
  functions?: PartyFunctionAssignment[];
}

export interface PartyAddressRow {
  id: string;
  partyId: string;
  line1: string;
  line2: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  countryCode: string;
  isActive: boolean;
  functions: PartyFunctionResponse[];
  orderingPurchasingOrgCount: number;
  createdAt: string;
}

export type PartyAddressesTableResponse = TableResponse<PartyAddressRow>;

export type PartyAddressSelectSource = 'id' | 'address';
