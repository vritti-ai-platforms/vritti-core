import 'reflect-metadata';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { InventoryItemCostsDomainRepository } from '../repositories/inventory-item-costs.repository';
import type { InventoryItemQuantsDomainRepository } from '../repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from './inventory-item-quants.service';

function setup(repository: Record<string, jest.Mock>) {
  const database = { runInTransaction: (work: () => Promise<unknown>) => work() };
  return new InventoryItemQuantsDomainService(
    database as unknown as PrimaryDatabaseService,
    repository as unknown as InventoryItemQuantsDomainRepository,
    {} as InventoryItemCostsDomainRepository,
  );
}

const notCounted = { response: expect.objectContaining({ label: 'Pieces Not Counted' }) };
const newStock = {
  inventoryItemId: 'cheese',
  locationId: 'shelf',
  tracking: 'LOT' as const,
  lotId: 'lot-1',
  quantity: 82.537,
  unitCost: 60_000n,
};

describe('InventoryItemQuantsDomainService pieces', () => {
  it('refuses new stock of an item counted in pieces without its pieces, and pieces on any other item', async () => {
    const cheese = setup({ findPieceUnitId: jest.fn().mockResolvedValue('wheel') });
    await expect(cheese.createQuantScoped(newStock)).rejects.toMatchObject(notCounted);
    const milk = setup({ findPieceUnitId: jest.fn().mockResolvedValue(undefined) });
    await expect(milk.createQuantScoped({ ...newStock, pieces: 10 })).rejects.toMatchObject(notCounted);
  });

  it('refuses changing counted stock without saying how many pieces moved', async () => {
    const quant = { id: 'quant-1', packUomId: 'wheel', packQty: 10 };
    const service = setup({ updateQuantity: jest.fn().mockResolvedValue(quant) });
    await expect(service.adjustQuantScoped('quant-1', { tracking: 'LOT', delta: -8 })).rejects.toMatchObject(
      notCounted,
    );
  });
});
