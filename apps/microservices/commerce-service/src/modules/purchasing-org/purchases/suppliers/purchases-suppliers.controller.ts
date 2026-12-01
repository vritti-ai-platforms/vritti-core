import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type {
  PurchaseSupplierDocumentsDto,
  PurchaseSupplierSummaryDto,
} from './dto/entity/purchase-supplier-summary.dto';
import { PurchasesSuppliersService } from './services/purchases-suppliers.service';

@Controller()
export class PurchasesSuppliersController {
  private readonly logger = new Logger(PurchasesSuppliersController.name);

  constructor(private readonly service: PurchasesSuppliersService) {}

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  @MessagePattern({ cmd: 'po.purchases.suppliers' })
  findSummary(@Payload() data: { id: string }): Promise<PurchaseSupplierSummaryDto[]> {
    this.logger.log(`po.purchases.suppliers — id: ${data.id}`);
    return this.service.findSummary(data.id);
  }

  // Returns the documents of each supplier on a purchase
  @MessagePattern({ cmd: 'po.purchases.suppliers.findDocuments' })
  findDocuments(@Payload() data: { id: string }): Promise<PurchaseSupplierDocumentsDto[]> {
    this.logger.log(`po.purchases.suppliers.findDocuments — id: ${data.id}`);
    return this.service.findDocuments(data.id);
  }
}
