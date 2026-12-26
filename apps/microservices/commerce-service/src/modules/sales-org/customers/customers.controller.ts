import type { CustomerDto } from '@domain/customers/dto/entity/customer.dto';
import { CreateCustomerDto } from '@domain/customers/dto/request/create-customer.dto';
import { SetCustomerBlockedDto } from '@domain/customers/dto/request/set-customer-blocked.dto';
import { UpdateCustomerDto } from '@domain/customers/dto/request/update-customer.dto';
import { CustomersDomainService } from '@domain/customers/services/customers.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcSalesOrgId } from '@vritti/platform/tenancy/nats';

@Controller()
export class SoCustomersController {
  private readonly logger = new Logger(SoCustomersController.name);

  constructor(private readonly customers: CustomersDomainService) {}

  @MessagePattern({ cmd: 'so.customers.create' })
  create(
    @Payload() dto: CreateCustomerDto,
    @RpcSalesOrgId() salesOrgId: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`so.customers.create — party: ${dto.partyId}, channel: ${dto.distributionChannelId}`);
    return this.customers.create(salesOrgId, dto);
  }

  @MessagePattern({ cmd: 'so.customers.update' })
  update(@Payload() dto: UpdateCustomerDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`so.customers.update — id: ${id}`);
    return this.customers.update(id, payload);
  }

  @MessagePattern({ cmd: 'so.customers.setBlocked' })
  setBlocked(@Payload() dto: SetCustomerBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.customers.setBlocked — id: ${dto.id}, isBlocked: ${dto.isBlocked}`);
    return this.customers.setBlocked(dto);
  }

  @MessagePattern({ cmd: 'so.customers.findById' })
  findById(@Payload() data: { id: string }): Promise<CustomerDto> {
    this.logger.log(`so.customers.findById — id: ${data.id}`);
    return this.customers.findById(data.id);
  }

  @MessagePattern({ cmd: 'so.customers.table' })
  table(@Payload() state: TableState): Promise<{ result: CustomerDto[]; count: number }> {
    this.logger.log('so.customers.table');
    return this.customers.findForTable(state);
  }

  @MessagePattern({ cmd: 'so.customers.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.customers.delete — id: ${data.id}`);
    return this.customers.delete(data.id);
  }
}
