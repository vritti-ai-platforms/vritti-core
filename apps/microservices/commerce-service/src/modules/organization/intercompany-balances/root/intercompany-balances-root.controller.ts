import type { IntercompanyBalanceDto } from '@domain/sales-invoices/dto/entity/intercompany-balance.dto';
import { SalesInvoicesDomainService } from '@domain/sales-invoices/services/sales-invoices.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';

@Controller()
export class IntercompanyBalancesRootController {
  private readonly logger = new Logger(IntercompanyBalancesRootController.name);

  constructor(private readonly service: SalesInvoicesDomainService) {}

  // Returns what each of the organization's legal entities is owed by each other one, per currency
  @MessagePattern({ cmd: 'org.intercompanyBalances.findAll' })
  findAll(): Promise<IntercompanyBalanceDto[]> {
    this.logger.log('org.intercompanyBalances.findAll');
    return this.service.findIntercompanyBalances();
  }
}
