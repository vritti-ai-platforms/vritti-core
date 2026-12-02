import type { CreateOrgSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-org-supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentFieldsDto } from '@domain/supplier-po-enrollments/dto/request/supplier-po-enrollment-fields.dto';
import type { UpdateOrgSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-org-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable } from '@nestjs/common';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgSupplierPoEnrollmentsService {
  constructor(
    private readonly supplierPoEnrollmentsService: SupplierPoEnrollmentsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
  ) {}

  // Enrolls a supplier in the purchasing org the organization names, once its payment term and order contacts check out
  async create(dto: CreateOrgSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    const { purchasingOrganizationId, ...fields } = dto;
    await this.assertPicksUsable(fields.supplierId, fields);
    return this.supplierPoEnrollmentsService.create(fields, purchasingOrganizationId);
  }

  // Replaces a supplier's buying terms in the purchasing org the organization names, once its payment term and order
  // contacts check out
  async update(dto: UpdateOrgSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    const { purchasingOrganizationId, ...fields } = dto;
    await this.assertPicksUsable(fields.supplierId, fields);
    return this.supplierPoEnrollmentsService.update(fields, purchasingOrganizationId);
  }

  // Rejects a payment term or order contact that is unusable or not the supplier's own
  private assertPicksUsable(supplierId: string, fields: SupplierPoEnrollmentFieldsDto): Promise<void> {
    return this.supplierTermsService.assertSupplierPicksUsable(supplierId, {
      paymentTermId: fields.paymentTermId,
      orderRelationshipId: fields.orderRelationshipId,
      orderEmailCommunicationId: fields.orderEmailCommunicationId ?? undefined,
      orderPhoneCommunicationId: fields.orderPhoneCommunicationId ?? undefined,
    });
  }
}
