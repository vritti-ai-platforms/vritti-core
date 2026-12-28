import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { InternalCatalogPriceDto } from './dto/entity/internal-catalog-price.dto';
import { InternalCatalogPricesQueryDto } from './dto/request/internal-catalog-prices-query.dto';
import { InternalSupplyService } from './services/internal-supply.service';

@Controller()
export class InternalSupplyController {
  private readonly logger = new Logger(InternalSupplyController.name);

  constructor(private readonly service: InternalSupplyService) {}

  // Returns what one unit of an item costs the receiving site from each supplying site's catalog
  @MessagePattern({ cmd: 'internalSupply.findCatalogPrices' })
  findCatalogPrices(
    @Payload() query: InternalCatalogPricesQueryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<InternalCatalogPriceDto[]> {
    this.logger.log(`internalSupply.findCatalogPrices — item: ${query.inventoryItemId}`);
    return this.service.findCatalogPrices(query, headers);
  }
}
