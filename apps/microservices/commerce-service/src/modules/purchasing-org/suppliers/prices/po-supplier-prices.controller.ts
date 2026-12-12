import type { PriceTimelineRowDto } from '@domain/supplier-item-prices/dto/entity/price-timeline.dto';
import type { SupplierItemPriceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price.dto';
import type { SupplierItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import { AddSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import { DeleteSupplierItemPriceWithRightsDto } from '@domain/supplier-item-prices/dto/request/delete-supplier-item-price-with-rights.dto';
import { UpdateSupplierItemPriceWithRightsDto } from '@domain/supplier-item-prices/dto/request/update-supplier-item-price-with-rights.dto';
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

  // Updates a price row's amount, scheme, or end date; one in force only its end date unless the caller may change it
  @MessagePattern({ cmd: 'po.suppliers.prices.update' })
  update(@Payload() dto: UpdateSupplierItemPriceWithRightsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.update — id: ${dto.id}, inForce: ${dto.inForce}`);
    return this.service.updatePrice(dto);
  }

  // Returns one page of the supplier's price lines at the site in the table's context, each with the price it pays there
  // over time
  @MessagePattern({ cmd: 'po.suppliers.prices.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PriceTimelineRowDto[]; count: number }> {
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

  // Deletes a scheduled price row, or one in force when the caller may
  @MessagePattern({ cmd: 'po.suppliers.prices.delete' })
  delete(@Payload() dto: DeleteSupplierItemPriceWithRightsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.delete — id: ${dto.id}, inForce: ${dto.inForce}`);
    return this.service.deletePrice(dto);
  }
}
