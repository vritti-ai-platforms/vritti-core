import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { OfferingVariantsDomainRepository, VariantItemMrpRow } from '../repositories/offering-variants.repository';
import { OfferingVariantsDomainService } from './offering-variants.service';

beforeAll(() => Logger.overrideLogger(false));

// The MRP printed on a box of 100 tablets is 245.00; a strip holds 10 tablets
const BOX_MRP: VariantItemMrpRow = {
  amount: 24500n,
  currencyCode: 'INR',
  quantity: '1.000',
  stockUnitsPerBomUnit: '10',
  stockUnitsPerMrpUnit: '100',
};

function setup(options: { bomLineCount: number; itemMrp?: VariantItemMrpRow }) {
  const repository = {
    findById: jest.fn().mockResolvedValue({ id: 'strip-of-10', code: 'para-650-strip', offeringId: 'paracetamol' }),
    findOffering: jest.fn().mockResolvedValue({ id: 'paracetamol', code: 'paracetamol', name: 'Paracetamol 650 mg' }),
    countBomLines: jest.fn().mockResolvedValue(options.bomLineCount),
    findItemMrp: jest.fn().mockResolvedValue(options.itemMrp),
    update: jest.fn().mockResolvedValue(undefined),
  };
  const service = new OfferingVariantsDomainService(repository as unknown as OfferingVariantsDomainRepository);
  return { service, repository };
}

describe('OfferingVariantsDomainService.update — MRP', () => {
  it('keeps the item MRP picked and the MRP of one sales unit worked out from it', async () => {
    const { service, repository } = setup({ bomLineCount: 1, itemMrp: BOX_MRP });
    await service.update('strip-of-10', { inventoryItemMrpId: 'mrp-box' });
    // 245.00 a box of 100 is 24.50 a strip of 10
    expect(repository.update).toHaveBeenCalledWith('strip-of-10', {
      inventoryItemMrpId: 'mrp-box',
      mrpAmount: 2450n,
      mrpCurrencyCode: 'INR',
    });
  });

  it('keeps an amount entered by hand for a variant made of several items, naming no item MRP', async () => {
    const { service, repository } = setup({ bomLineCount: 2 });
    await service.update('strip-of-10', { mrp: { currency: 'INR', value: '199.50' } });
    expect(repository.update).toHaveBeenCalledWith('strip-of-10', {
      inventoryItemMrpId: null,
      mrpAmount: 19950n,
      mrpCurrencyCode: 'INR',
    });
  });

  it('clears the MRP on null, and leaves it alone when neither is sent', async () => {
    const { service, repository } = setup({ bomLineCount: 1 });
    await service.update('strip-of-10', { inventoryItemMrpId: null });
    expect(repository.update).toHaveBeenLastCalledWith('strip-of-10', {
      inventoryItemMrpId: null,
      mrpAmount: null,
      mrpCurrencyCode: null,
    });
    await service.update('strip-of-10', { externalSku: 'P650' });
    expect(repository.update).toHaveBeenLastCalledWith('strip-of-10', { externalSku: 'P650' });
  });

  it('refuses an item MRP on a variant made of several items, and one that is not of its item', async () => {
    await expect(
      setup({ bomLineCount: 2, itemMrp: BOX_MRP }).service.update('strip-of-10', { inventoryItemMrpId: 'mrp-box' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Made Of Several Items' }) });
    await expect(
      setup({ bomLineCount: 1 }).service.update('strip-of-10', { inventoryItemMrpId: 'mrp-other' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not An MRP Of This Variant' }) });
  });

  it('refuses an amount entered by hand on a variant made of one item', async () => {
    const { service, repository } = setup({ bomLineCount: 1 });
    await expect(service.update('strip-of-10', { mrp: { currency: 'INR', value: '30.00' } })).rejects.toMatchObject({
      response: expect.objectContaining({ label: "Pick The Item's MRP" }),
    });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses an MRP in a unit the item cannot be counted in', async () => {
    const { service } = setup({ bomLineCount: 1, itemMrp: { ...BOX_MRP, stockUnitsPerMrpUnit: null } });
    await expect(service.update('strip-of-10', { inventoryItemMrpId: 'mrp-box' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Unit Not Convertible' }),
    });
  });
});
