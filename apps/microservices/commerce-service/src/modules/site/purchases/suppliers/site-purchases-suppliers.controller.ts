import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type {
  PurchaseSupplierDocumentsDto,
  PurchaseSupplierSummaryDto,
} from '@/modules/purchasing-org/purchases/suppliers/dto/entity/purchase-supplier-summary.dto';
import { SitePurchasesSuppliersService } from './services/site-purchases-suppliers.service';

@Controller()
export class SitePurchasesSuppliersController {
  private readonly logger = new Logger(SitePurchasesSuppliersController.name);

  constructor(private readonly service: SitePurchasesSuppliersService) {}

  // Returns one row per supplier the site's items on a purchase are allocated to, with how far its allocations got
  @MessagePattern({ cmd: 'site.purchases.suppliers' })
  findSummary(@Payload() data: { id: string }): Promise<PurchaseSupplierSummaryDto[]> {
    this.logger.log(`site.purchases.suppliers — id: ${data.id}`);
    return this.service.findSummary(data.id);
  }

  // Returns the documents of each supplier on a purchase that the site sees
  @MessagePattern({ cmd: 'site.purchases.suppliers.findDocuments' })
  findDocuments(@Payload() data: { id: string }): Promise<PurchaseSupplierDocumentsDto[]> {
    this.logger.log(`site.purchases.suppliers.findDocuments — id: ${data.id}`);
    return this.service.findDocuments(data.id);
  }
}
