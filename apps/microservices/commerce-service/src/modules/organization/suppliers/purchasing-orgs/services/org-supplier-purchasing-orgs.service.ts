import type { CreateOrgSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/create-org-supplier-purchasing-org.dto';
import { SupplierPurchasingOrgsDomainService } from '@domain/supplier-purchasing-orgs/services/supplier-purchasing-orgs.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable } from '@nestjs/common';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgSupplierPurchasingOrgsService {
  constructor(
    private readonly supplierPurchasingOrgsService: SupplierPurchasingOrgsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
  ) {}

  // Extends a supplier to the purchasing org the organization names, once its payment term and order contacts check out
  async create(dto: CreateOrgSupplierPurchasingOrgDto): Promise<CreateResponseDto<{ id: string }>> {
    const { purchasingOrganizationId, ...fields } = dto;
    await this.supplierTermsService.assertSupplierPicksUsable(fields.supplierId, {
      paymentTermId: fields.paymentTermId,
      orderRelationshipId: fields.orderRelationshipId,
      orderEmailCommunicationId: fields.orderEmailCommunicationId ?? undefined,
      orderPhoneCommunicationId: fields.orderPhoneCommunicationId ?? undefined,
    });
    return this.supplierPurchasingOrgsService.create(fields, purchasingOrganizationId);
  }
}
