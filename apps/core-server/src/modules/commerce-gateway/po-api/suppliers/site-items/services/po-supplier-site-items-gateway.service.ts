import { type AddPurchasingOrgSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/add-purchasing-org-supplier-site-item.dto';
import { type BulkSetPurchasingOrgSupplierSiteItemPreferredDto } from '@commerce/supplier-items/dto/request/bulk-set-purchasing-org-supplier-site-item-preferred.dto';
import { type SetSupplierItemPurchasingOrgDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { type UpdateSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/update-supplier-site-item.dto';
import { type SupplierItemPurchasingOrgResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-org-response.dto';
import { type SupplierSiteItemResponseDto } from '@commerce/supplier-items/dto/response/supplier-site-item-response.dto';
import { type SupplierSourceListRowResponseDto } from '@commerce/supplier-items/dto/response/supplier-source-list-row-response.dto';
import { type SupplierSourceListTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-source-list-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { type CreateResponseDto, type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';
@Injectable()
export class PoSupplierSiteItemsGatewayService {
  private readonly logger = new Logger(PoSupplierSiteItemsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Sets a supplier item up at a site of the purchasing organization
  createSiteItem(
    supplierItemId: string,
    dto: AddPurchasingOrgSupplierSiteItemDto,
  ): Promise<CreateResponseDto<SupplierSiteItemResponseDto>> {
    this.logger.log(`po.suppliers.siteItems.create — supplierItemId: ${supplierItemId}, siteId: ${dto.siteId}`);
    return this.nats.send('commerce', 'po.suppliers.siteItems.create', { supplierItemId, ...dto });
  }

  // Updates a supplier item's settings at one site
  updateSiteItem(supplierSiteItemId: string, dto: UpdateSupplierSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.update — id: ${supplierSiteItemId}`);
    return this.nats.send('commerce', 'po.suppliers.siteItems.update', { id: supplierSiteItemId, ...dto });
  }

  // Marks supplier items preferred (or not) at the chosen sites of the purchasing organization
  bulkSetPreferred(
    supplierId: string,
    dto: BulkSetPurchasingOrgSupplierSiteItemPreferredDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.bulkSetPreferred — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.siteItems.bulkSetPreferred', { supplierId, ...dto });
  }

  // Sets a supplier item's own lead time and minimum order in the purchasing org
  setPurchasingData(supplierItemId: string, dto: SetSupplierItemPurchasingOrgDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.setPurchasingData — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'po.suppliers.items.setPurchasingData', { ...dto, supplierItemId });
  }

  // The supplier's source list across its items, each entry named by its site, with server-stored table state
  async findSourceListTable(
    supplierId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierSourceListTableResponseDto> {
    this.logger.log(`po.suppliers.siteItems.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-source-list`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierSourceListRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'po.suppliers.siteItems.table', { supplierId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org beside the organization defaults
  findPurchasingData(supplierItemId: string, siteId?: string): Promise<SupplierItemPurchasingOrgResponseDto> {
    this.logger.log(`po.suppliers.items.findPurchasingData — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'po.suppliers.items.findPurchasingData', { supplierItemId, siteId });
  }

  // Removes a supplier item from a site
  deleteSiteItem(supplierSiteItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.delete — id: ${supplierSiteItemId}`);
    return this.nats.send('commerce', 'po.suppliers.siteItems.delete', { id: supplierSiteItemId });
  }
}
