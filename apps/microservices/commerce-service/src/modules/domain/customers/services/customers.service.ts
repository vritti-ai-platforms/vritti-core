import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type Customer, customers, parties, paymentTerms } from '@/db/schema';
import { CustomerDto } from '../dto/entity/customer.dto';
import type { CreateCustomerDto } from '../dto/request/create-customer.dto';
import type { SetCustomerBlockedDto } from '../dto/request/set-customer-blocked.dto';
import type { UpdateCustomerDto } from '../dto/request/update-customer.dto';
import { type CustomerRow, CustomersDomainRepository } from '../repositories/customers.repository';

// The people and companies a sales organization sells to through a channel, each with the terms it sells to them on
@Injectable()
export class CustomersDomainService {
  private readonly logger = new Logger(CustomersDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    partyType: { column: parties.partyType, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    distributionChannelId: { column: customers.distributionChannelId, type: 'string' },
    taxLiability: { column: customers.taxLiability, type: 'string' },
    isBlocked: { column: customers.isBlocked, type: 'boolean' },
    createdAt: { column: customers.createdAt, type: 'string' },
  };

  // Search runs ILIKE, which Postgres enums and booleans don't support — so it only covers the text columns
  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: CustomersDomainService.FIELD_MAP.partyName,
    paymentTermName: CustomersDomainService.FIELD_MAP.paymentTermName,
  };

  constructor(private readonly repository: CustomersDomainRepository) {}

  // Makes a person or a company a customer of a sales organization through one channel
  async create(salesOrganizationId: string, data: CreateCustomerDto): Promise<CreateResponseDto<{ id: string }>> {
    const party = await this.repository.findParty(data.partyId);
    if (!party) throw new NotFoundException('The person or company no longer exists.');
    if (await this.repository.findForChannel(salesOrganizationId, data.distributionChannelId, party.id)) {
      throw new ConflictException({
        label: 'Already A Customer',
        detail: `${party.displayName} is already a customer through this channel.`,
        errors: [{ field: 'partyId', message: 'Already a customer through this channel' }],
      });
    }
    await this.assertPaymentTerm(data.paymentTermId);

    const entity = await this.repository.create({
      salesOrganizationId,
      distributionChannelId: data.distributionChannelId,
      partyId: party.id,
      paymentTermId: data.paymentTermId,
      taxLiability: data.taxLiability,
    });

    this.logger.log(`Created customer ${party.displayName} (${entity.id})`);
    return { success: true, message: `${party.displayName} is now a customer.`, data: { id: entity.id } };
  }

  // Changes the terms a customer is sold to on
  async update(id: string, data: Omit<UpdateCustomerDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireCustomer(id);
    if (data.paymentTermId !== existing.paymentTermId) await this.assertPaymentTerm(data.paymentTermId);

    await this.repository.update(id, {
      paymentTermId: data.paymentTermId === undefined ? null : data.paymentTermId,
      taxLiability: data.taxLiability,
    });

    this.logger.log(`Updated customer ${id}`);
    return { success: true, message: `${existing.partyName} updated.` };
  }

  // Stops selling to a customer, with the reason, or starts again
  async setBlocked(data: SetCustomerBlockedDto): Promise<SuccessResponseDto> {
    const existing = await this.requireCustomer(data.id);
    if (data.isBlocked && !data.blockReason) {
      throw new BadRequestException({
        label: 'Reason Required',
        detail: `Say why ${existing.partyName} is not to be sold to.`,
        errors: [{ field: 'blockReason', message: 'Reason is required' }],
      });
    }
    await this.repository.update(data.id, {
      isBlocked: data.isBlocked,
      blockReason: data.isBlocked && data.blockReason ? data.blockReason : null,
    });
    this.logger.log(`${data.isBlocked ? 'Blocked' : 'Unblocked'} customer ${data.id}`);
    return { success: true, message: `${existing.partyName} ${data.isBlocked ? 'blocked' : 'unblocked'}.` };
  }

  async findById(id: string): Promise<CustomerDto> {
    return CustomersDomainService.toDto(await this.requireCustomer(id));
  }

  // Returns paginated customers for the data table
  async findForTable(state: TableState): Promise<{ result: CustomerDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, CustomersDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, CustomersDomainService.SEARCH_FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CustomersDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map((row) => CustomersDomainService.toDto(row)), count };
  }

  // A party as a customer of a sales organization through one channel; none when it has not been made one
  findForChannel(
    salesOrganizationId: string,
    distributionChannelId: string,
    partyId: string,
  ): Promise<Customer | undefined> {
    return this.repository.findForChannel(salesOrganizationId, distributionChannelId, partyId);
  }

  // Removes a customer; refused once they have an order through the channel
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireCustomer(id);
    if (await this.repository.hasOrders(existing)) {
      throw new ConflictException({
        label: 'Customer Has Orders',
        detail: `${existing.partyName} has orders through this channel. Block them instead.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted customer ${id}`);
    return { success: true, message: `${existing.partyName} is no longer a customer.` };
  }

  private async requireCustomer(id: string): Promise<CustomerRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Customer not found.');
    return existing;
  }

  private async assertPaymentTerm(paymentTermId: string | undefined): Promise<void> {
    if (paymentTermId && !(await this.repository.paymentTermExists(paymentTermId))) {
      throw new BadRequestException({
        label: 'Payment Term Unavailable',
        detail: 'The selected payment term no longer exists. Pick another one.',
        errors: [{ field: 'paymentTermId', message: 'Payment term not found' }],
      });
    }
  }

  private static toDto(row: CustomerRow): CustomerDto {
    return CustomerDto.from(row, {
      partyName: row.partyName,
      partyType: row.partyType,
      paymentTermName: row.paymentTermName,
    });
  }
}
