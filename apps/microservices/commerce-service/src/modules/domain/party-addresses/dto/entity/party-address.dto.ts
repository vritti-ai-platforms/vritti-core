import type { Address } from '@vritti/api-sdk/address';
import type { PartyAddress, PartyFunctionType } from '@/db/schema';

export interface PartyAddressFunction {
  function: PartyFunctionType;
  isPrimary: boolean;
}

export interface PartyAddressWithFunctions extends PartyAddress {
  functions: PartyAddressFunction[];
  orderingPurchasingOrgCount: number;
}

export class PartyAddressDto {
  id: string;
  partyId: string;
  address: Address;
  isActive: boolean;
  functions: PartyAddressFunction[];
  orderingPurchasingOrgCount: number;
  createdAt: string;

  // Maps a PartyAddress entity (with any aggregated functions and ordering picks) to a PartyAddressDto
  static from(entity: PartyAddress | PartyAddressWithFunctions): PartyAddressDto {
    const dto = new PartyAddressDto();
    dto.id = entity.id;
    dto.partyId = entity.partyId;
    dto.address = entity.address;
    dto.isActive = entity.isActive;
    dto.functions = 'functions' in entity ? (entity.functions ?? []) : [];
    dto.orderingPurchasingOrgCount = 'orderingPurchasingOrgCount' in entity ? entity.orderingPurchasingOrgCount : 0;
    dto.createdAt = entity.createdAt.toISOString();
    return dto;
  }
}
