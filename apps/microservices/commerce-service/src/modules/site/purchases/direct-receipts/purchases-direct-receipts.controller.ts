import { CreateDirectReceiptDto } from '@domain/purchases/dto/request/create-direct-receipt.dto';
import { DirectReceiptOpenLinesQueryDto } from '@domain/purchases/dto/request/direct-receipt-open-lines-query.dto';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { DirectReceiptOpenLineDto } from './dto/entity/direct-receipt-open-line.dto';
import { PurchasesDirectReceiptsService } from './services/purchases-direct-receipts.service';

@Controller()
export class PurchasesDirectReceiptsController {
  private readonly logger = new Logger(PurchasesDirectReceiptsController.name);

  constructor(private readonly service: PurchasesDirectReceiptsService) {}

  // Drafts a receipt of what a supplier delivered against released allocations across the site's open purchases
  @MessagePattern({ cmd: 'site.purchases.directReceipts.create' })
  create(
    @Payload() dto: CreateDirectReceiptDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    this.logger.log(`site.purchases.directReceipts.create — supplier: ${dto.supplierId}, lines: ${dto.lines.length}`);
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    return this.service.create(dto, { siteId: headers.siteId, leCurrencyCode: headers.leCurrencyCode });
  }

  // Returns the supplier's released allocations at the site a direct receipt may still receive
  @MessagePattern({ cmd: 'site.purchases.directReceipts.openLines' })
  openLines(
    @Payload() query: DirectReceiptOpenLinesQueryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<DirectReceiptOpenLineDto[]> {
    this.logger.log(`site.purchases.directReceipts.openLines — supplier: ${query.supplierId}`);
    assertServingPurchasingOrg(headers, query.purchasingOrganizationId);
    return this.service.findOpenLines(query, headers.siteId);
  }
}
