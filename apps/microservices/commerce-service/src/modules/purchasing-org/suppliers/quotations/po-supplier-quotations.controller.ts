import type { SupplierQuotationDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PoSupplierQuotationsService } from './services/po-supplier-quotations.service';

@Controller()
export class PoSupplierQuotationsController {
  private readonly logger = new Logger(PoSupplierQuotationsController.name);

  constructor(private readonly service: PoSupplierQuotationsService) {}

  // Returns one page of a supplier's quotations to the purchasing org
  @MessagePattern({ cmd: 'po.suppliers.quotations.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    this.logger.log(`po.suppliers.quotations.table — supplierId: ${data.supplierId}`);
    const { supplierId, ...state } = data;
    return this.service.findForTable(supplierId, state);
  }
}
