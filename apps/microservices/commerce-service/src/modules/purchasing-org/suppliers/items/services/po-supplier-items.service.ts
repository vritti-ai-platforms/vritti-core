import type { SupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-org.dto';
import type { SetSupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierItemsService {
  constructor(private readonly supplierItemsService: SupplierItemsDomainService) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org
  setPurchasingData(dto: SetSupplierItemPurchasingOrgDto): Promise<SuccessResponseDto> {
    return this.supplierItemsService.setPurchasingOrgData(dto);
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org beside the organization defaults
  findPurchasingData(supplierItemId: string): Promise<SupplierItemPurchasingOrgDto> {
    return this.supplierItemsService.findPurchasingOrgData(supplierItemId);
  }
}
