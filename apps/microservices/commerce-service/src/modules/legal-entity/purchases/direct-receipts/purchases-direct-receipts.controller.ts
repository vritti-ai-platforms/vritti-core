import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { DirectReceiptOpenLineDto } from '@/modules/site/purchases/direct-receipts/dto/entity/direct-receipt-open-line.dto';
import { PurchasesDirectReceiptsService } from '@/modules/site/purchases/direct-receipts/services/purchases-direct-receipts.service';
import { LeCreateDirectReceiptDto } from './dto/request/le-create-direct-receipt.dto';
import { LeDirectReceiptOpenLinesQueryDto } from './dto/request/le-direct-receipt-open-lines-query.dto';

@Controller()
export class LePurchasesDirectReceiptsController {
  private readonly logger = new Logger(LePurchasesDirectReceiptsController.name);

  constructor(private readonly service: PurchasesDirectReceiptsService) {}

  // Drafts a receipt at one of the legal entity's sites of what a supplier delivered against released allocations
  @MessagePattern({ cmd: 'le.purchases.directReceipts.create' })
  create(
    @Payload() dto: LeCreateDirectReceiptDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    this.logger.log(`le.purchases.directReceipts.create — site: ${dto.siteId}, supplier: ${dto.supplierId}`);
    const { siteId, ...receipt } = dto;
    return this.service.create(receipt, { siteId, leCurrencyCode: headers.leCurrencyCode });
  }

  // Returns the supplier's released allocations at one of the legal entity's sites a direct receipt may still receive
  @MessagePattern({ cmd: 'le.purchases.directReceipts.openLines' })
  openLines(@Payload() query: LeDirectReceiptOpenLinesQueryDto): Promise<DirectReceiptOpenLineDto[]> {
    this.logger.log(`le.purchases.directReceipts.openLines — site: ${query.siteId}, supplier: ${query.supplierId}`);
    const { siteId, ...openLines } = query;
    return this.service.findOpenLines(openLines, siteId);
  }
}
