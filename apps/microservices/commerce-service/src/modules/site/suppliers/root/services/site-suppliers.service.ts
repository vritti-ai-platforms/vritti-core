import type { SupplierEnrollmentCountsDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment-counts.dto';
import type { SupplierEnrollmentDetailDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment-detail.dto';
import type { SupplierEnrollmentRowDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment-row.dto';
import type { CreateSupplierEnrollmentDto } from '@domain/supplier-enrollments/dto/request/create-supplier-enrollment.dto';
import type { SetSupplierEnrollmentActiveDto } from '@domain/supplier-enrollments/dto/request/set-supplier-enrollment-active.dto';
import {
  type PricedSupplierEnrollmentSelectQueryDto,
  type SUPPLIER_ENROLLMENT_SELECT_MODES,
  SupplierEnrollmentSelectModeValues,
  type SupplierEnrollmentSelectQueryDto,
} from '@domain/supplier-enrollments/dto/request/supplier-enrollment-select-query.dto';
import type { UpdateSupplierEnrollmentDto } from '@domain/supplier-enrollments/dto/request/update-supplier-enrollment.dto';
import type { SiteSupplierSelectFilters } from '@domain/supplier-enrollments/repositories/site-suppliers.repository';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { requestsAdditional, type SelectModeQueryOf, type SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { SupplierPickerPricesService } from '@/modules/site/purchasing-rules/services/supplier-picker-prices.service';

@Injectable()
export class SiteSuppliersService {
  constructor(
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly supplierPickerPricesService: SupplierPickerPricesService,
  ) {}

  // Enrolls a supplier at the caller's site
  create(dto: CreateSupplierEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.supplierEnrollmentsService.create(dto);
  }

  // Updates a supplier's enrollment picks and flags at the caller's site
  update(dto: UpdateSupplierEnrollmentDto): Promise<SuccessResponseDto> {
    return this.supplierEnrollmentsService.update(dto);
  }

  // Activates or deactivates a supplier's own enrollment at the caller's site
  setActive(dto: SetSupplierEnrollmentActiveDto): Promise<SuccessResponseDto> {
    return this.supplierEnrollmentsService.setActive(dto);
  }

  // Returns a supplier's enrollment at the caller's site with its commercial identity, enrolled or not
  findById(legalEntityId: string, supplierId: string): Promise<SupplierEnrollmentDetailDto> {
    return this.supplierEnrollmentsService.findDetail(legalEntityId, supplierId);
  }

  // Returns every supplier of the legal entity with its enrollment at the caller's site
  findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: SupplierEnrollmentRowDto[]; count: number }> {
    return this.supplierEnrollmentsService.findForSiteTable(legalEntityId, state);
  }

  // Counts a supplier's items, quotations and invoices at the caller's site, enrolled or not
  findCounts(legalEntityId: string, supplierId: string): Promise<SupplierEnrollmentCountsDto> {
    return this.supplierEnrollmentsService.findCounts(legalEntityId, supplierId);
  }

  // Returns supplier options for the site's pickers in the request's mode: plain lists them with each one's enrollment
  // there; priced lists them for an item, each with the units it sells the item in and, when asked for, its price today
  // for it in the picker's unit at the site
  findForSelect(
    legalEntityId: string,
    siteId: string,
    query: SelectModeQueryOf<typeof SUPPLIER_ENROLLMENT_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    switch (query.mode) {
      case SupplierEnrollmentSelectModeValues.PRICED:
        return this.findPricedForSelect(legalEntityId, siteId, query);
      default:
        return this.findPlainForSelect(legalEntityId, siteId, query);
    }
  }

  // Removes a supplier's enrollment at the caller's site
  delete(supplierId: string): Promise<SuccessResponseDto> {
    return this.supplierEnrollmentsService.delete(supplierId);
  }

  // Lists the suppliers by the picker's filters
  private async findPlainForSelect(
    legalEntityId: string,
    siteId: string,
    query: SupplierEnrollmentSelectQueryDto,
  ): Promise<SelectQueryResult> {
    return this.supplierEnrollmentsService.findSuppliersForSelect(
      legalEntityId,
      query,
      await this.supplierFilters(siteId, query),
    );
  }

  // Lists the suppliers for an item, adding each one's price today at the site only when the picker asks for it
  private async findPricedForSelect(
    legalEntityId: string,
    siteId: string,
    query: PricedSupplierEnrollmentSelectQueryDto,
  ): Promise<SelectQueryResult> {
    const result = await this.supplierEnrollmentsService.findPricedSuppliersForSelect(legalEntityId, query, {
      ...(await this.supplierFilters(siteId, query)),
      pricedItemId: query.pricedItemId,
    });
    if (!requestsAdditional(query, 'itemPrice')) return result;
    return this.supplierPickerPricesService.withItemPrice(result, query.pricedItemId, query.pricedUomId, siteId);
  }

  // The filters a site supplier picker lists by; the site's purchasing rules decide which items mark a supplier and
  // whether only those suppliers stay
  private async supplierFilters(
    siteId: string,
    query: SupplierEnrollmentSelectQueryDto | PricedSupplierEnrollmentSelectQueryDto,
  ): Promise<SiteSupplierSelectFilters> {
    const picker = await this.purchasingRulesService.findSupplierPicker(siteId, {
      supplyingInventoryItemIds: query.supplyingInventoryItemIds,
      forPurchaseId: query.forPurchaseId,
      onlySupplying: query.onlySupplying,
    });
    return {
      enrollmentStatus: query.enrollmentStatus,
      activeOnly: query.activeOnly,
      supplyingInventoryItemIds: picker.itemIds,
      onlySupplying: picker.onlySupplying,
    };
  }
}
