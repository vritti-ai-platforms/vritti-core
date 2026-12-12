import type { CreateOrgSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-org-supplier-po-enrollment.dto';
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

  // Enrolls a supplier in the purchasing org the organization names, once its payment term and ordering picks check out
  async create(dto: CreateOrgSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    const { purchasingOrganizationId, ...fields } = dto;
    const ordering = await this.supplierTermsService.resolveEnrollmentPicks(fields.supplierId, fields);
    return this.supplierPoEnrollmentsService.create(fields, ordering, purchasingOrganizationId);
  }

  // Replaces a supplier's buying terms in the purchasing org the organization names, once its payment term and ordering
  // picks check out
  async update(dto: UpdateOrgSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    const { purchasingOrganizationId, ...fields } = dto;
    const ordering = await this.supplierTermsService.resolveEnrollmentPicks(fields.supplierId, fields);
    return this.supplierPoEnrollmentsService.update(fields, ordering, purchasingOrganizationId);
  }
}
