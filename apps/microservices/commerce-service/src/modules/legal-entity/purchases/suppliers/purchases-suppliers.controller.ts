import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type {
  PurchaseSupplierDocumentsDto,
  PurchaseSupplierSummaryDto,
} from '@/modules/site/purchases/suppliers/dto/entity/purchase-supplier-summary.dto';
import { PurchasesSuppliersService } from '@/modules/site/purchases/suppliers/services/purchases-suppliers.service';

@Controller()
export class LePurchasesSuppliersController {
  private readonly logger = new Logger(LePurchasesSuppliersController.name);

  constructor(private readonly service: PurchasesSuppliersService) {}

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  @MessagePattern({ cmd: 'le.purchases.suppliers' })
  findSummary(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseSupplierSummaryDto[]> {
    this.logger.log(`le.purchases.suppliers — id: ${data.id}`);
    return this.service.findSummary(data.id, headers.leCurrencyCode);
  }

  // Returns the documents of each supplier on a purchase
  @MessagePattern({ cmd: 'le.purchases.suppliers.findDocuments' })
  findDocuments(@Payload() data: { id: string }): Promise<PurchaseSupplierDocumentsDto[]> {
    this.logger.log(`le.purchases.suppliers.findDocuments — id: ${data.id}`);
    return this.service.findDocuments(data.id);
  }
}
