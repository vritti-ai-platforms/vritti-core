import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentCountsDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment-counts.dto';
import type { SupplierSitePaymentTermDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-site-payment-term.dto';
import type { CreateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import type { SetSupplierSitePaymentTermDto } from '@domain/supplier-po-enrollments/dto/request/set-supplier-site-payment-term.dto';
import type { UpdateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';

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

  // Sets the payment term one receiving site's orders carry when one of our own sites supplies it
  async setSitePaymentTerm(dto: SetSupplierSitePaymentTermDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    const site = sites.find((candidate) => candidate.siteId === dto.siteId);
    if (!site) {
      throw new BadRequestException({
        label: 'Site Not Served',
        detail: "The site is not one of this purchasing organization's sites.",
        errors: [{ field: 'siteId', message: 'Not a site of this purchasing organization' }],
      });
    }
    const { legalEntityId } = await this.suppliersService.findSupplyingLegalEntity(dto.supplierId);
    return this.supplierPoEnrollmentsService.setSitePaymentTerm(dto, {
      receivingLegalEntityId: site.legalEntityId,
      supplyingLegalEntityId: legalEntityId,
    });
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

  // Returns the receiving sites with a payment term of their own for what one of our own sites supplies
  findSitePaymentTerms(supplierId: string): Promise<SupplierSitePaymentTermDto[]> {
    return this.supplierPoEnrollmentsService.findSitePaymentTerms(supplierId);
  }

  // Removes the supplier from the purchasing org
  delete(supplierId: string): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.delete(supplierId);
  }

  // Removes a receiving site's own payment term
  deleteSitePaymentTerm(supplierId: string, siteId: string): Promise<SuccessResponseDto> {
    return this.supplierPoEnrollmentsService.deleteSitePaymentTerm(supplierId, siteId);
  }
}
