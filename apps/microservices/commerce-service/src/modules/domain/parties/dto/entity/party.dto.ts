import type { Address } from '@vritti/api-sdk/address';
import type { PartyAddress } from '@/db/schema';

export interface PartyPrimaryAddressDto {
  id: string;
  address: Address;
}

// Maps a party address entity to the primary-address DTO shape, or null when absent
export function toPrimaryAddressDto(address: PartyAddress | null | undefined): PartyPrimaryAddressDto | null {
  if (!address) return null;
  return { id: address.id, address: address.address };
}
