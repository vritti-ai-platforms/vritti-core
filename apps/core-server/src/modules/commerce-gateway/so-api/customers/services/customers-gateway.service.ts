import type {
  CreateCustomerDto,
  SetCustomerBlockedDto,
  UpdateCustomerDto,
} from '@commerce/customers/dto/request/customer.dto';
import type {
  CustomerCreateResponseDto,
  CustomerResponseDto,
  CustomerTableResponseDto,
} from '@commerce/customers/dto/response/customer-response.dto';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

type CustomerRow = Omit<CustomerResponseDto, 'distributionChannelName'>;

// The people and companies a sales organization sells to through each of its channels. Every call runs in the
// sales-organization workspace
@Injectable()
export class SoCustomersGatewayService {
  private readonly logger = new Logger(SoCustomersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly salesOrganizations: SalesOrganizationDomainService,
  ) {}

  // Makes a person or a company a customer through one of the sales organization's channels
  async create(
    salesOrganizationId: string,
    dto: CreateCustomerDto,
  ): Promise<CreateResponseDto<CustomerCreateResponseDto>> {
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    if (!channels.some((channel) => channel.distributionChannelId === dto.distributionChannelId)) {
      throw new BadRequestException({
        label: 'Channel Not Sold Through',
        detail: 'Pick a channel this sales organization sells through.',
        errors: [{ field: 'distributionChannelId', message: 'Not a channel of this sales organization' }],
      });
    }
    this.logger.log(`so.customers.create — party: ${dto.partyId}, channel: ${dto.distributionChannelId}`);
    return this.nats.send('commerce', 'so.customers.create', dto);
  }

  // Changes the terms a customer is sold to on
  update(id: string, dto: UpdateCustomerDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.customers.update — id: ${id}`);
    return this.nats.send('commerce', 'so.customers.update', { id, ...dto });
  }

  // Stops or resumes selling to a customer
  setBlocked(id: string, dto: SetCustomerBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.customers.setBlocked — id: ${id}, isBlocked: ${dto.isBlocked}`);
    return this.nats.send('commerce', 'so.customers.setBlocked', { id, ...dto });
  }

  // Returns a customer with the name of its channel
  async findById(salesOrganizationId: string, id: string): Promise<CustomerResponseDto> {
    this.logger.log(`so.customers.findById — id: ${id}`);
    const customer = await this.nats.send<CustomerRow>('commerce', 'so.customers.findById', { id });
    const [named] = await this.withChannelNames(salesOrganizationId, [customer]);
    return named;
  }

  // Returns the customers table with the name of each customer's channel
  async findForTable(salesOrganizationId: string, userId: string): Promise<CustomerTableResponseDto> {
    this.logger.log('so.customers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-so-customers');
    const { result, count } = await this.nats.send<{ result: CustomerRow[]; count: number }>(
      'commerce',
      'so.customers.table',
      state,
    );
    return { result: await this.withChannelNames(salesOrganizationId, result), count, state, activeViewId };
  }

  // Removes a customer
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.customers.delete — id: ${id}`);
    return this.nats.send('commerce', 'so.customers.delete', { id });
  }

  // Adds each customer's channel name, read from the sales organization's channels once
  private async withChannelNames(
    salesOrganizationId: string,
    customers: CustomerRow[],
  ): Promise<CustomerResponseDto[]> {
    if (customers.length === 0) return [];
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    const nameOf = new Map(channels.map((channel) => [channel.distributionChannelId, channel.channelName]));
    return customers.map((customer) => {
      const distributionChannelName = nameOf.get(customer.distributionChannelId);
      // A channel switched off for the sales organization after the customer was added still names the customer
      if (distributionChannelName === undefined) {
        throw new BadRequestException({
          label: 'Channel No Longer Sold Through',
          detail: `${customer.partyName} is a customer through a channel this sales organization no longer sells through.`,
        });
      }
      return { ...customer, distributionChannelName };
    });
  }
}
