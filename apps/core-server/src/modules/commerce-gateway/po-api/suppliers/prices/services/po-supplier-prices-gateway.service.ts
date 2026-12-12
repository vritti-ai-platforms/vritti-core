import type { AddSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import type { UpdateSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/update-supplier-item-price.dto';
import type {
  PriceTimelineRowResponseDto,
  PriceTimelineTableResponseDto,
} from '@commerce/supplier-item-prices/dto/response/price-timeline-response.dto';
import type {
  SitePriceLineResponseDto,
  SupplierItemPriceHistoryResponseDto,
} from '@commerce/supplier-item-prices/dto/response/supplier-item-price-history-response.dto';
import type { SupplierItemPriceResponseDto } from '@commerce/supplier-item-prices/dto/response/supplier-item-price-response.dto';
import { withDefaultPeriod } from '@commerce/supplier-item-prices/price-period';
import { Injectable, Logger } from '@nestjs/common';
import { ContextStateService } from '@vritti/api-sdk/context-state';
import { TableStateService } from '@vritti/api-sdk/data-table';
import _ from '@vritti/api-sdk/lodash';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class PoSupplierPricesGatewayService {
  private readonly logger = new Logger(PoSupplierPricesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly contextStateService: ContextStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Adds a price of the purchasing organization, for all its sites or for one of them
  createPrice(
    supplierItemId: string,
    dto: AddSupplierItemPriceDto,
  ): Promise<CreateResponseDto<SupplierItemPriceResponseDto>> {
    this.logger.log(`po.suppliers.prices.create — supplierItemId: ${supplierItemId}, validFrom: ${dto.validFrom}`);
    return this.nats.send('commerce', 'po.suppliers.prices.create', { supplierItemId, ...dto });
  }

  // Updates a price row; inForce lets one that has taken effect change beyond its end date
  updatePrice(priceId: string, dto: UpdateSupplierItemPriceDto, inForce: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.update — id: ${priceId}, inForce: ${inForce}`);
    return this.nats.send('commerce', 'po.suppliers.prices.update', { id: priceId, ...dto, inForce });
  }

  // The supplier's price lines at the table's site in the purchasing organization, each with the price it pays there over
  // time, with server-stored table state
  async findPricesTable(supplierId: string, userId: string): Promise<PriceTimelineTableResponseDto> {
    this.logger.log(`po.suppliers.prices.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-prices`,
    );
    const { result, count } = await this.nats.send<{ result: PriceTimelineRowResponseDto[]; count: number }>(
      'commerce',
      'po.suppliers.prices.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // A supplier item's price history in one currency in the purchasing organization, a line per charted site by name
  async findPriceHistory(
    supplierId: string,
    supplierItemId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierItemPriceHistoryResponseDto> {
    this.logger.log(`po.suppliers.prices.priceHistory — supplierItemId: ${supplierItemId}`);
    const context = await this.contextStateService.getContextState(
      userId,
      `commerce-po-supplier-${supplierId}-price-history`,
    );
    const history = await this.nats.send<
      Omit<SupplierItemPriceHistoryResponseDto, 'lines'> & { lines: Omit<SitePriceLineResponseDto, 'siteName'>[] }
    >('commerce', 'po.suppliers.prices.priceHistory', { supplierItemId, context: withDefaultPeriod(context) });
    const lines = await this.ownerNames.withSiteNames(orgId, history.lines);
    return { ...history, lines: _.sortBy(lines, (line) => line.siteName) };
  }

  // Deletes a price row; inForce lets one that has taken effect go
  deletePrice(priceId: string, inForce: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.prices.delete — id: ${priceId}, inForce: ${inForce}`);
    return this.nats.send('commerce', 'po.suppliers.prices.delete', { id: priceId, inForce });
  }
}
