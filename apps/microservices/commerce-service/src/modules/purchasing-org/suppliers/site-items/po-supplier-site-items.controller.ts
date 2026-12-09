import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import type {
  SupplierSiteItemDto,
  SupplierSourceListRowDto,
} from '@domain/supplier-items/dto/entity/supplier-site-item.dto';
import { AddSupplierSiteItemDto } from '@domain/supplier-items/dto/request/add-supplier-site-item.dto';
import { BulkSetSupplierSiteItemPreferredDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-site-item-preferred.dto';
import { UpdateSupplierSiteItemDto } from '@domain/supplier-items/dto/request/update-supplier-site-item.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierSiteItemsService } from './services/po-supplier-site-items.service';

@Controller()
export class PoSupplierSiteItemsController {
  private readonly logger = new Logger(PoSupplierSiteItemsController.name);

  constructor(private readonly service: PoSupplierSiteItemsService) {}

  // Sets a supplier item up at a site of the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.siteItems.create' })
  create(
    @Payload() dto: AddSupplierSiteItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<SupplierSiteItemDto>> {
    this.logger.log(`po.suppliers.siteItems.create — supplierItemId: ${dto.supplierItemId}, siteId: ${dto.siteId}`);
    return this.service.createSiteItem(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Updates a supplier item's settings at one site
  @MessagePattern({ cmd: 'po.suppliers.siteItems.update' })
  update(@Payload() dto: UpdateSupplierSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.update — id: ${dto.id}`);
    return this.service.updateSiteItem(dto);
  }

  // Marks supplier items preferred (or not) at the chosen sites of the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.siteItems.bulkSetPreferred' })
  bulkSetPreferred(
    @Payload() dto: BulkSetSupplierSiteItemPreferredDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.bulkSetPreferred — sites: ${dto.siteIds.length}`);
    return this.service.bulkSetPreferred(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Returns one page of a supplier's source list across its items, narrowed to one item by the table's context
  @MessagePattern({ cmd: 'po.suppliers.siteItems.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierSourceListRowDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.siteItems.table — supplierId: ${supplierId}`);
    return this.service.findForTable(supplierId, state);
  }

  // Removes a supplier item from a site
  @MessagePattern({ cmd: 'po.suppliers.siteItems.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.siteItems.delete — id: ${data.id}`);
    return this.service.deleteSiteItem(data.id);
  }
}
