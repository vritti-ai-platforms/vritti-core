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
  isCarrier: false,
  isCustomsAgent: false,
  isInsurer: false,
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

  it('refuses making one of our own sites a carrier or a customs agent, and lets an outside supplier be both', async () => {
    const update = jest.fn();
    const ofSite = serviceWith({
      findById: jest.fn().mockResolvedValue({ id: 'sup-2', code: 'mdl-wh', supplyingSiteId: 'site-1' }),
      update,
    });
    await expect(ofSite.update('sup-2', { isCustomsAgent: true })).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'isCustomsAgent', message: 'Not for a site of ours' }] }),
    });
    expect(update).not.toHaveBeenCalled();

    const outside = serviceWith({
      findById: jest.fn().mockResolvedValue({ id: 'sup-1', code: 'acme', supplyingSiteId: null }),
      update,
    });
    await outside.update('sup-1', { isCarrier: true, isCustomsAgent: true });
    expect(update).toHaveBeenCalledWith('sup-1', { isCarrier: true, isCustomsAgent: true });
  });

  it("refuses changing an internal supplier's code, which is its site's", async () => {
    const update = jest.fn();
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue({ id: 'sup-2', code: 'mdl-wh', supplyingSiteId: 'site-1' }),
      update,
    });
    await expect(service.update('sup-2', { code: 'medchal' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Code Follows the Site' }),
    });
    await service.update('sup-2', { notes: 'Main warehouse' });
    expect(update).toHaveBeenCalledWith('sup-2', { notes: 'Main warehouse' });
  });

  it("gives the site's internal supplier the site's new code unless another supplier has it", async () => {
    const update = jest.fn();
    const isCodeTaken = jest.fn().mockResolvedValue(false);
    const service = serviceWith({
      findBySupplyingSite: jest.fn().mockResolvedValue({ id: 'sup-2', code: 'mdl-wh', supplyingSiteId: 'site-1' }),
      isCodeTaken,
      update,
    });
    await service.setSiteCode('site-1', 'medchal-wh');
    expect(isCodeTaken).toHaveBeenCalledWith('medchal-wh', 'sup-2');
    expect(update).toHaveBeenCalledWith('sup-2', { code: 'medchal-wh' });

    isCodeTaken.mockResolvedValue(true);
    await expect(service.assertSiteCodeFree('site-1', 'acme')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Code Taken' }),
    });
  });

  it('leaves suppliers alone when the site is not one', async () => {
    const update = jest.fn();
    const service = serviceWith({ findBySupplyingSite: jest.fn().mockResolvedValue(undefined), update });
    await service.setSiteCode('site-9', 'any-code');
    await service.assertSiteCodeFree('site-9', 'any-code');
    expect(update).not.toHaveBeenCalled();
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
