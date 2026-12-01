import { BadRequestException } from '@vritti/api-sdk/exceptions';

// The parts of an address the rule reads
export interface AddressParts {
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  countryCode: string;
}

// Countries whose addresses always carry a state and a six-digit postal code
const INDIA = 'IN';
const INDIAN_PIN = /^\d{6}$/;

// What an address still lacks, one entry per field: every address has a city, and an Indian one a state and a
// six-digit PIN code — what a courier needs to deliver to it. Other countries are left to their own forms, since
// some have no states or postal codes
export function addressGaps(address: AddressParts): { field: string; message: string }[] {
  const gaps: { field: string; message: string }[] = [];
  if (!address.city?.trim()) gaps.push({ field: 'city', message: 'City is required' });
  if (address.countryCode === INDIA) {
    if (!address.region?.trim()) gaps.push({ field: 'region', message: 'State is required' });
    if (!INDIAN_PIN.test(address.postalCode?.trim() ?? '')) {
      gaps.push({ field: 'postalCode', message: 'Enter a 6-digit PIN code' });
    }
  }
  return gaps;
}

// Refuses an address that lacks a part, each on its own field
export function assertAddressComplete(address: AddressParts): void {
  const gaps = addressGaps(address);
  if (gaps.length === 0) return;
  throw new BadRequestException({
    label: 'Address Incomplete',
    detail: 'Fill in the city, and for an address in India the state and a 6-digit PIN code.',
    errors: gaps,
  });
}
