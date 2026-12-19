import type { CustomerBillingDto } from '@domain/customer-billing/dto/entity/customer-billing.dto';
import type { CustomerBillingDetailDto } from '@domain/customer-billing/dto/entity/customer-billing-detail.dto';
import type { CustomerBillingView } from '@domain/customer-billing/dto/entity/customer-billing-view';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';

@Controller()
export class CustomerBillingRootController {
  private readonly logger = new Logger(CustomerBillingRootController.name);

  constructor(private readonly service: CustomerBillingDomainService) {}

  // Returns one customer invoice the site issued or received, with its lines, their taxes and its tax per component
  @MessagePattern({ cmd: 'site.customerBilling.findById' })
  findById(@Payload() data: { id: string }): Promise<CustomerBillingDetailDto> {
    this.logger.log(`site.customerBilling.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the customer invoices the site issued, or of those addressed to it
  @MessagePattern({ cmd: 'site.customerBilling.table' })
  table(
    @Payload() data: { view: CustomerBillingView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: CustomerBillingDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`site.customerBilling.table — view: ${view}`);
    return this.service.findForTable(headers.siteId, view, state);
  }
}
