import type { PartyRelationshipDto } from '@domain/party-relationships/dto/entity/party-relationship.dto';
import { PartyRelationshipsDomainService } from '@domain/party-relationships/services/party-relationships.service';
import type { AddSupplierOrderContactDto } from '@domain/suppliers/dto/request/add-supplier-order-contact.dto';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PartyFunctionTypeValues } from '@/db/schema';

@Injectable()
export class OrgSupplierOrderContactsService {
  constructor(
    private readonly suppliersService: SuppliersDomainService,
    private readonly relationshipsService: PartyRelationshipsDomainService,
  ) {}

  // Makes one of the supplier company's contacts handle its ordering
  async add(dto: AddSupplierOrderContactDto): Promise<SuccessResponseDto> {
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    await this.relationshipsService.addFunction(supplier.partyId, dto.relationshipId, PartyFunctionTypeValues.ORDER);
    return { success: true, message: 'Order contact added.' };
  }

  // Returns the supplier company's contacts who handle its ordering, the primary one first
  async findForSupplier(supplierId: string): Promise<PartyRelationshipDto[]> {
    const supplier = await this.suppliersService.findByIdOrThrow(supplierId);
    return this.relationshipsService.findHoldingFunction(supplier.partyId, PartyFunctionTypeValues.ORDER);
  }
}
