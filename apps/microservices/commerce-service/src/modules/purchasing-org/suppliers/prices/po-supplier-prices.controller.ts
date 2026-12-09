import type {
  SupplierItemPriceDto,
  SupplierPriceDto,
} from '@domain/supplier-item-prices/dto/entity/supplier-item-price.dto';
import type { SupplierItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import { AddSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import { UpdateSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/update-supplier-item-price.dto';
import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { FilterCondition } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierPricesService } from './services/po-supplier-prices.service';

@Controller()
export class PoSupplierPricesController {
  private readonly logger = new Logger(PoSupplierPricesController.name);

  constructor(private readonly service: PoSupplierPricesService) {}

  // Adds a validity-dated price of the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.prices.create' })
  create(
    @Payload() dto: AddSupplierItemPriceDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    this.logger.log(`po.suppliers.prices.create — supplierItemId: ${dto.supplierItemId}, validFrom: ${dto.validFrom}`);
    return this.service.addPrice(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Updates a price row's amount, scheme, or end date
  @MessagePattern({ cmd: 'po.suppliers.prices.update' })
  update(@Payload() dto: UpdateSupplierItemPriceDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.update — id: ${dto.id}`);
    return this.service.updatePrice(dto);
  }

  // Returns the prices of a supplier's items in the purchasing organization, or at the site in the table's context,
  // narrowed to one item by its supplierItemId context filter
  @MessagePattern({ cmd: 'po.suppliers.prices.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SupplierPriceDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.prices.table — supplierId: ${supplierId}`);
    return this.service.findPricesForTable(supplierId, state, purchasingOrgWorkspaceOf(headers));
  }

  // Returns a supplier item's price windows in one currency, grouped by site, at the history's context
  @MessagePattern({ cmd: 'po.suppliers.prices.priceHistory' })
  priceHistory(
    @Payload() data: { supplierItemId: string; context: FilterCondition[] },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SupplierItemPriceHistoryDto> {
    this.logger.log(`po.suppliers.prices.priceHistory — supplierItemId: ${data.supplierItemId}`);
    return this.service.findPriceHistory(data.supplierItemId, data.context, purchasingOrgWorkspaceOf(headers));
  }

  // Deletes a future price row
  @MessagePattern({ cmd: 'po.suppliers.prices.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.delete — id: ${data.id}`);
    return this.service.deletePrice(data.id);
  }
}
