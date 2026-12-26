import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { CustomerRow, CustomersDomainRepository } from '../repositories/customers.repository';
import { CustomersDomainService } from './customers.service';

beforeAll(() => Logger.overrideLogger(false));

const customer = (overrides: Partial<CustomerRow> = {}): CustomerRow => ({
  id: 'customer-1',
  organizationId: 'org-1',
  salesOrganizationId: 'sanjeevani-sales',
  distributionChannelId: 'channel-b2b',
  partyId: 'party-hospital',
  partyName: 'City Hospital',
  partyType: 'COMPANY',
  paymentTermId: null,
  paymentTermName: null,
  taxLiability: 'LIABLE',
  isBlocked: false,
  blockReason: null,
  createdAt: new Date('2026-12-26T00:00:00Z'),
  updatedAt: new Date('2026-12-26T00:00:00Z'),
  ...overrides,
});

function setup(options: { existing?: CustomerRow; already?: boolean; hasOrders?: boolean } = {}) {
  const repository = {
    findParty: jest.fn().mockResolvedValue({ id: 'party-hospital', displayName: 'City Hospital' }),
    findForChannel: jest.fn().mockResolvedValue(options.already ? customer() : undefined),
    paymentTermExists: jest.fn().mockResolvedValue(true),
    create: jest.fn().mockResolvedValue({ id: 'customer-1' }),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    findDetailById: jest.fn().mockResolvedValue(options.existing ?? customer()),
    hasOrders: jest.fn().mockResolvedValue(options.hasOrders === true),
  };
  const service = new CustomersDomainService(repository as unknown as CustomersDomainRepository);
  return { service, repository };
}

describe('CustomersDomainService', () => {
  it('makes a company a customer of the sales organization through a channel', async () => {
    const { service, repository } = setup();
    const created = await service.create('sanjeevani-sales', {
      distributionChannelId: 'channel-b2b',
      partyId: 'party-hospital',
      paymentTermId: 'term-30',
      taxLiability: 'LIABLE',
    });
    expect(repository.create).toHaveBeenCalledWith({
      salesOrganizationId: 'sanjeevani-sales',
      distributionChannelId: 'channel-b2b',
      partyId: 'party-hospital',
      paymentTermId: 'term-30',
      taxLiability: 'LIABLE',
    });
    expect(created.data).toEqual({ id: 'customer-1' });
  });

  it('refuses a second customer row for the same party and channel', async () => {
    const { service, repository } = setup({ already: true });
    await expect(
      service.create('sanjeevani-sales', {
        distributionChannelId: 'channel-b2b',
        partyId: 'party-hospital',
        taxLiability: 'LIABLE',
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Already A Customer' }) });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('clears the payment term when it is left out of an update', async () => {
    const { service, repository } = setup({ existing: customer({ paymentTermId: 'term-30' }) });
    await service.update('customer-1', { taxLiability: 'EXEMPT' });
    expect(repository.update).toHaveBeenCalledWith('customer-1', { paymentTermId: null, taxLiability: 'EXEMPT' });
  });

  it('blocks with a reason and clears it on unblocking', async () => {
    const { service, repository } = setup();
    await expect(service.setBlocked({ id: 'customer-1', isBlocked: true })).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'blockReason', message: 'Reason is required' }] }),
    });
    await service.setBlocked({ id: 'customer-1', isBlocked: true, blockReason: 'Payments overdue' });
    expect(repository.update).toHaveBeenLastCalledWith('customer-1', {
      isBlocked: true,
      blockReason: 'Payments overdue',
    });
    await service.setBlocked({ id: 'customer-1', isBlocked: false, blockReason: 'ignored' });
    expect(repository.update).toHaveBeenLastCalledWith('customer-1', { isBlocked: false, blockReason: null });
  });

  it('refuses removing a customer who has orders through the channel', async () => {
    const { service, repository } = setup({ hasOrders: true });
    await expect(service.delete('customer-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Customer Has Orders' }),
    });
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
