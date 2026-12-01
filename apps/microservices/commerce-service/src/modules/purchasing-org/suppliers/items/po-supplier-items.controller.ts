import type { SupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-org.dto';
import { SetSupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PoSupplierItemsService } from './services/po-supplier-items.service';

@Controller()
export class PoSupplierItemsController {
  private readonly logger = new Logger(PoSupplierItemsController.name);

  constructor(private readonly service: PoSupplierItemsService) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org; null follows the organization default
  @MessagePattern({ cmd: 'po.suppliers.items.setPurchasingData' })
  setPurchasingData(@Payload() dto: SetSupplierItemPurchasingOrgDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.setPurchasingData — supplierItemId: ${dto.supplierItemId}`);
    return this.service.setPurchasingData(dto);
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org beside the organization defaults
  @MessagePattern({ cmd: 'po.suppliers.items.findPurchasingData' })
  findPurchasingData(@Payload() data: { supplierItemId: string }): Promise<SupplierItemPurchasingOrgDto> {
    this.logger.log(`po.suppliers.items.findPurchasingData — supplierItemId: ${data.supplierItemId}`);
    return this.service.findPurchasingData(data.supplierItemId);
  }
}
