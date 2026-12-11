import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentCountsDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment-counts.dto';
import type { CreateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentFieldsDto } from '@domain/supplier-po-enrollments/dto/request/supplier-po-enrollment-fields.dto';
import type { UpdateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSuppliersService {
  constructor(
    private readonly supplierPoEnrollmentsService: SupplierPoEnrollmentsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
  ) {}

  // Enrolls a supplier in the purchasing org once its payment term and order contacts check out
  async create(dto: CreateSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    await this.assertPicksUsable(dto.supplierId, dto);
    return this.supplierPoEnrollmentsService.create(dto);
  }

  // Replaces a supplier's buying terms once its payment term and order contacts check out
  async update(dto: UpdateSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    await this.assertPicksUsable(dto.supplierId, dto);
    return this.supplierPoEnrollmentsService.update(dto);
  }

  // Blocks or unblocks buying from the supplier in the purchasing org
  setPurchasingBlocked(supplierId: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.setPurchasingBlocked(supplierId, purchasingBlocked);
  }

  // Activates or deactivates the supplier in the purchasing org
  setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.setActive(supplierId, isActive);
  }

  // Returns the supplier's buying terms in the purchasing org
  findById(supplierId: string): Promise<SupplierPoEnrollmentDto> {
    return this.supplierPoEnrollmentsService.findById(supplierId);
  }

  // Returns the suppliers enrolled in the purchasing org
  findForTable(state: TableState): Promise<{ result: SupplierPoEnrollmentDto[]; count: number }> {
    return this.supplierPoEnrollmentsService.findForTable(state);
  }

  // Counts a supplier's items, prices, sourcing rules and quotations in the purchasing org, one per tab of its page
  findCounts(supplierId: string): Promise<SupplierPoEnrollmentCountsDto> {
    return this.supplierPoEnrollmentsService.findCounts(supplierId);
  }

  // Removes the supplier from the purchasing org
  delete(supplierId: string): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.delete(supplierId);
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
