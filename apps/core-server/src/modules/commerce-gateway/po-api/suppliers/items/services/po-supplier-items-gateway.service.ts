import { type BulkSetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import { type DeleteSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import { type SetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { type SupplierItemPurchasingDataRowResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-row-response.dto';
import { type SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import { type NamedPurchasingDataField, withScopeNames } from '@commerce/supplier-items/purchasing-data-scope-names';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class PoSupplierItemsGatewayService {
  private readonly logger = new Logger(PoSupplierItemsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org
  set(supplierItemId: string, dto: SetSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.set — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'po.suppliers.items.set', { ...dto, supplierItemId });
  }

  // Sets the supplier's items' own lead time or minimum order, each at every site or one site
  bulkSet(supplierId: string, dto: BulkSetSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.bulkSet — supplierId: ${supplierId}, rows: ${dto.targets.length}`);
    return this.nats.send('commerce', 'po.suppliers.items.bulkSet', { ...dto, supplierId });
  }

  // Returns the supplier's items with their purchasing data at the table's site, each scope a value comes from named,
  // with server-stored table state
  async findTable(
    supplierId: string,
    userId: string,
    orgId: string,
    purchasingOrganizationId: string | undefined,
  ): Promise<SupplierItemPurchasingDataTableResponseDto> {
    this.logger.log(`po.suppliers.items.table — supplierId: ${supplierId}`);
    if (!purchasingOrganizationId) throw new BadRequestException('Open a purchasing organization first.');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-items`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierItemPurchasingDataRowResponseDto, NamedPurchasingDataField>[];
      count: number;
    }>('commerce', 'po.suppliers.items.table', { supplierId, ...state });
    const [organizationName, purchasingOrgName, siteNames] = await Promise.all([
      this.ownerNames.requireOrganizationName(orgId),
      this.ownerNames.requirePurchasingOrgName(orgId, purchasingOrganizationId),
      this.ownerNames.requireSiteNames(orgId, _.uniq(_.map(result, 'siteId'))),
    ]);
    return {
      result: withScopeNames(result, { organizationName, purchasingOrgName, siteNames }),
      count,
      state,
      activeViewId,
    };
  }

  // Removes the supplier's items' purchasing data records, each at one site or every site, so their values fall back
  delete(supplierId: string, dto: DeleteSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.delete — supplierId: ${supplierId}, rows: ${dto.targets.length}`);
    return this.nats.send('commerce', 'po.suppliers.items.delete', { ...dto, supplierId });
  }
}
