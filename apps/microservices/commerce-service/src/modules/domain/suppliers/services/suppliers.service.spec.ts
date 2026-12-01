import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { CreateSupplierDto } from '../dto/request/create-supplier.dto';
import type { SuppliersDomainRepository } from '../repositories/suppliers.repository';
import { SuppliersDomainService } from './suppliers.service';

beforeAll(() => Logger.overrideLogger(false));

const createDto: CreateSupplierDto = {
  partyId: 'party-1',
  code: 'acme',
  purchasingBlocked: false,
  postingBlocked: false,
  isActive: true,
};

const supplier = { id: 'sup-1', code: 'acme', partyName: 'Acme' };

function serviceWith(repository: Record<string, jest.Mock>) {
  return new SuppliersDomainService(repository as unknown as SuppliersDomainRepository);
}

describe('SuppliersDomainService validations', () => {
  it('reports a supplier out of reach', async () => {
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue(undefined),
      findByIdWithParty: jest.fn().mockResolvedValue(undefined),
      findDetail: jest.fn().mockResolvedValue(undefined),
    });
    await expect(service.findByIdOrThrow('sup-1')).rejects.toMatchObject({ status: 404 });
    await expect(service.findWithPartyOrThrow('sup-1')).rejects.toMatchObject({ status: 404 });
    await expect(service.findById('sup-1')).rejects.toMatchObject({ status: 404 });
  });

  it('refuses a party that is already a supplier', async () => {
    const service = serviceWith({ isPartySupplier: jest.fn().mockResolvedValue(true) });
    await expect(service.create(createDto)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Already A Supplier',
        errors: [{ field: 'partyId', message: 'Already a supplier' }],
      }),
    });
  });

  it('refuses a code another supplier of the organization has', async () => {
    const service = serviceWith({
      isPartySupplier: jest.fn().mockResolvedValue(false),
      isCodeTaken: jest.fn().mockResolvedValue(true),
    });
    await expect(service.create(createDto)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Code Taken',
        errors: [{ field: 'code', message: 'Already used by another supplier' }],
      }),
    });
  });

  it('refuses deleting a supplier something still references', async () => {
    const service = serviceWith({
      findByIdWithParty: jest.fn().mockResolvedValue(supplier),
      countReferences: jest.fn().mockResolvedValue({ purchaseOrders: 1, quotations: 2, prices: 0 }),
    });
    await expect(service.delete('sup-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Supplier In Use',
        detail:
          'Cannot delete "Acme" — it is referenced by 1 purchase order, 2 quotations. Remove those references first.',
      }),
    });
  });
});
