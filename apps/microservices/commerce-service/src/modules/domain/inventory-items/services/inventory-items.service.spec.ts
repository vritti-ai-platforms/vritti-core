import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { InventoryItemsDomainRepository } from '../repositories/inventory-items.repository';
import { InventoryItemsDomainService } from './inventory-items.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(hasFigures: boolean) {
  const update = jest.fn().mockResolvedValue({ id: 'paracetamol', name: 'Paracetamol' });
  const repository = {
    findFigureUnits: jest.fn().mockResolvedValue(new Map()),
    findById: jest
      .fn()
      .mockResolvedValue({ id: 'paracetamol', name: 'Paracetamol', uomId: 'tab', displayUomId: 'tab' }),
    hasStockUnitFigures: jest.fn().mockResolvedValue(hasFigures),
    findInexactConversionSymbols: jest.fn().mockResolvedValue([]),
    update,
  } as unknown as InventoryItemsDomainRepository;
  return { service: new InventoryItemsDomainService(repository), update };
}

describe('InventoryItemsDomainService changing the stock unit', () => {
  it('refuses once the item has stock, documents, prices or levels counted in it', async () => {
    const { service, update } = setup(true);
    await expect(service.update('paracetamol', { uomId: 'strip' })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Stock Unit Locked',
        errors: [{ field: 'uomId', message: 'Stock unit already in use' }],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('changes it while nothing holds figures in it', async () => {
    const { service, update } = setup(false);
    await service.update('paracetamol', { uomId: 'strip' });
    expect(update).toHaveBeenCalledWith('paracetamol', expect.objectContaining({ uomId: 'strip' }));
  });
});
