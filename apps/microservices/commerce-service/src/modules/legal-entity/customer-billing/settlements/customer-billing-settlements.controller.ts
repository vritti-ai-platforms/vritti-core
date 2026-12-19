import { RecordCustomerBillingSettlementDto } from '@domain/customer-billing/dto/request/record-customer-billing-settlement.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { CustomerBillingSettlementsService } from './services/customer-billing-settlements.service';

@Controller()
export class LeCustomerBillingSettlementsController {
  private readonly logger = new Logger(LeCustomerBillingSettlementsController.name);

  constructor(private readonly service: CustomerBillingSettlementsService) {}

  // Records a settlement of an invoice another of our companies owes, on both companies' books
  @MessagePattern({ cmd: 'le.customerBilling.settlements.create' })
  create(
    @Payload() dto: RecordCustomerBillingSettlementDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`le.customerBilling.settlements.create — id: ${dto.id}`);
    return this.service.create(dto, headers);
  }
}
