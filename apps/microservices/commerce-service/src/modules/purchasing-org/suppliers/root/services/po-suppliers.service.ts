import type { SupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/entity/supplier-purchasing-org.dto';
import type { CreateSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/create-supplier-purchasing-org.dto';
import type { SupplierPurchasingOrgFieldsDto } from '@domain/supplier-purchasing-orgs/dto/request/supplier-purchasing-org-fields.dto';
import type { UpdateSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/update-supplier-purchasing-org.dto';
import { SupplierPurchasingOrgsDomainService } from '@domain/supplier-purchasing-orgs/services/supplier-purchasing-orgs.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSuppliersService {
  constructor(
    private readonly supplierPurchasingOrgsService: SupplierPurchasingOrgsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
  ) {}

  // Extends a supplier to the purchasing org once its payment term and order contacts check out
  async create(dto: CreateSupplierPurchasingOrgDto): Promise<CreateResponseDto<{ id: string }>> {
    await this.assertPicksUsable(dto.supplierId, dto);
    return this.supplierPurchasingOrgsService.create(dto);
  }

  // Replaces a supplier's buying terms once its payment term and order contacts check out
  async update(dto: UpdateSupplierPurchasingOrgDto): Promise<SuccessResponseDto> {
    await this.assertPicksUsable(dto.supplierId, dto);
    return this.supplierPurchasingOrgsService.update(dto);
  }

  // Blocks or unblocks buying from the supplier in the purchasing org
  setPurchasingBlocked(supplierId: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    return this.supplierPurchasingOrgsService.setPurchasingBlocked(supplierId, purchasingBlocked);
  }

  // Activates or deactivates the supplier in the purchasing org
  setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.supplierPurchasingOrgsService.setActive(supplierId, isActive);
  }

  // Returns the supplier's buying terms in the purchasing org
  findById(supplierId: string): Promise<SupplierPurchasingOrgDto> {
    return this.supplierPurchasingOrgsService.findById(supplierId);
  }

  // Returns the suppliers extended to the purchasing org
  findForTable(state: TableState): Promise<{ result: SupplierPurchasingOrgDto[]; count: number }> {
    return this.supplierPurchasingOrgsService.findForTable(state);
  }

  // Removes the supplier from the purchasing org
  delete(supplierId: string): Promise<SuccessResponseDto> {
    return this.supplierPurchasingOrgsService.delete(supplierId);
  }

  // Rejects a payment term or order contact that is unusable or not the supplier's own
  private assertPicksUsable(supplierId: string, fields: SupplierPurchasingOrgFieldsDto): Promise<void> {
    return this.supplierTermsService.assertSupplierPicksUsable(supplierId, {
      paymentTermId: fields.paymentTermId,
      orderRelationshipId: fields.orderRelationshipId,
      orderEmailCommunicationId: fields.orderEmailCommunicationId ?? undefined,
      orderPhoneCommunicationId: fields.orderPhoneCommunicationId ?? undefined,
    });
  }
}
