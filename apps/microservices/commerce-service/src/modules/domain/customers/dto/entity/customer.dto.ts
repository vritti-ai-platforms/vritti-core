import type { Customer, CustomerTaxLiability, PartyType } from '@/db/schema';

export class CustomerDto {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  paymentTermId: string | null;
  paymentTermName: string | null;
  taxLiability: CustomerTaxLiability;
  isBlocked: boolean;
  blockReason: string | null;
  createdAt: string;
  updatedAt: string;

  static from(
    entity: Customer,
    names: { partyName: string; partyType: PartyType; paymentTermName: string | null },
  ): CustomerDto {
    const dto = new CustomerDto();
    dto.id = entity.id;
    dto.salesOrganizationId = entity.salesOrganizationId;
    dto.distributionChannelId = entity.distributionChannelId;
    dto.partyId = entity.partyId;
    dto.partyName = names.partyName;
    dto.partyType = names.partyType;
    dto.paymentTermId = entity.paymentTermId;
    dto.paymentTermName = names.paymentTermName;
    dto.taxLiability = entity.taxLiability;
    dto.isBlocked = entity.isBlocked;
    dto.blockReason = entity.blockReason;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
