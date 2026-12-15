import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentCountsDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment-counts.dto';
import type { CreateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import type { UpdateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSuppliersService {
  constructor(
    private readonly supplierPoEnrollmentsService: SupplierPoEnrollmentsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly suppliersService: SuppliersDomainService,
  ) {}

  // Enrolls a supplier in the purchasing org once its payment term and ordering picks check out
  async create(dto: CreateSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    const ordering = await this.supplierTermsService.resolveEnrollmentPicks(dto.supplierId, dto);
    return this.supplierPoEnrollmentsService.create(dto, ordering);
  }

  // Replaces a supplier's buying terms once its payment term and ordering picks check out
  async update(dto: UpdateSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    const ordering = await this.supplierTermsService.resolveEnrollmentPicks(dto.supplierId, dto);
    return this.supplierPoEnrollmentsService.update(dto, ordering);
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

  // Returns the legal entity of the site an internal supplier supplies from, or null for an outside supplier
  findSupplyingLegalEntity(supplierId: string): Promise<{ legalEntityId: string | null }> {
    return this.suppliersService.findSupplyingLegalEntity(supplierId);
  }

  // Counts a supplier's items, prices, sourcing rules and quotations in the purchasing org, one per tab of its page
  findCounts(supplierId: string): Promise<SupplierPoEnrollmentCountsDto> {
    return this.supplierPoEnrollmentsService.findCounts(supplierId);
  }

  // Removes the supplier from the purchasing org
  delete(supplierId: string): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.delete(supplierId);
  }
}
