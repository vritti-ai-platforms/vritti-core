import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import type {
  SupplierSiteItemDto,
  SupplierSourceListRowDto,
} from '@domain/supplier-items/dto/entity/supplier-site-item.dto';
import type { AddSupplierSiteItemDto } from '@domain/supplier-items/dto/request/add-supplier-site-item.dto';
import type { BulkSetSupplierSiteItemPreferredDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-site-item-preferred.dto';
import type { UpdateSupplierSiteItemDto } from '@domain/supplier-items/dto/request/update-supplier-site-item.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierSiteItemsService {
  constructor(private readonly supplierItems: SupplierItemsDomainService) {}

  // Sets a supplier item up at a site of the purchasing organization
  createSiteItem(
    dto: AddSupplierSiteItemDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<CreateResponseDto<SupplierSiteItemDto>> {
    assertSitesOfPurchasingOrg(workspace, [dto.siteId]);
    return this.supplierItems.createSiteItem(dto);
  }

  // Updates a supplier item's settings at one site
  updateSiteItem(dto: UpdateSupplierSiteItemDto): Promise<SuccessResponseDto> {
    return this.supplierItems.updateSiteItem(dto);
  }

  // Marks supplier items preferred (or not) at the chosen sites of the purchasing organization
  bulkSetPreferred(
    dto: BulkSetSupplierSiteItemPreferredDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, dto.siteIds);
    return this.supplierItems.bulkSetSiteItemsPreferred(dto);
  }

  // Returns one page of a supplier's source list across its items, narrowed to one item by the table's context
  findForTable(supplierId: string, state: TableState): Promise<{ result: SupplierSourceListRowDto[]; count: number }> {
    return this.supplierItems.findSourceListForTable(supplierId, state);
  }

  // Removes a supplier item from a site
  deleteSiteItem(id: string): Promise<SuccessResponseDto> {
    return this.supplierItems.deleteSiteItem(id);
  }
}
