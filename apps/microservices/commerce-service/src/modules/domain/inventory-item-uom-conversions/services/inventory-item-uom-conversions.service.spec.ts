import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { InventoryTrackingValues, UomSizeKindValues } from '@/db/schema';
import type { InventoryItemUomConversionsDomainRepository } from '../repositories/inventory-item-uom-conversions.repository';
import { InventoryItemUomConversionsDomainService } from './inventory-item-uom-conversions.service';

beforeAll(() => Logger.overrideLogger(false));

const boxConversion = {
  id: 'conv-1',
  inventoryItemId: 'paracetamol',
  uomId: 'box',
  uomSymbol: 'box',
  uomName: 'Box',
  uomGroupId: 'box',
  primaryUomQty: 10,
  uomQty: 1,
  sizeKind: UomSizeKindValues.FIXED,
  tolerancePercent: null,
};

// The row as an update leaves it
const savedOver = (existing: object) => async (id: string, changes: object) => ({
  ...{ weight: null, volume: null, length: null, width: null, height: null, createdAt: new Date() },
  ...existing,
  ...changes,
  id,
});

function setup(groupInUse: boolean) {
  const update = jest.fn(savedOver(boxConversion));
  const repository = {
    findFigureUnits: jest.fn().mockResolvedValue(new Map()),
    findByIdWithUom: jest.fn().mockResolvedValue(boxConversion),
    findInventoryItemPrimaryUom: jest.fn().mockResolvedValue({ id: 'tab', symbol: 'tab', decimals: 0 }),
    isGroupInUse: jest.fn().mockResolvedValue(groupInUse),
    findInventoryItemDisplayUnitGroup: jest.fn().mockResolvedValue(null),
    update,
  } as unknown as InventoryItemUomConversionsDomainRepository;
  return { service: new InventoryItemUomConversionsDomainService(repository), update };
}

describe('InventoryItemUomConversionsDomainService.update', () => {
  it('refuses a new size while the item has records in the unit', async () => {
    const { service, update } = setup(true);
    await expect(service.update('conv-1', { primaryUomQty: 12, uomQty: 1 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Conversion In Use' }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('changes pack measures of a conversion in use when its size stays', async () => {
    const { service, update } = setup(true);
    const { data } = await service.update('conv-1', { primaryUomQty: 10, uomQty: 1, weight: 0.2 });
    expect(update).toHaveBeenCalledWith('conv-1', expect.objectContaining({ primaryUomQty: 10, weight: 0.2 }));
    expect(data).toMatchObject({ uomSymbol: 'box', canDelete: false });
  });

  it('changes the size while nothing uses the unit', async () => {
    const { service, update } = setup(false);
    const { data } = await service.update('conv-1', { primaryUomQty: 12, uomQty: 1 });
    expect(update).toHaveBeenCalledWith('conv-1', expect.objectContaining({ primaryUomQty: 12 }));
    expect(data).toMatchObject({ toPrimaryConversionFactor: 12, canDelete: true });
  });
});

describe('a size that varies by batch', () => {
  const wheel = { baseUnitId: null, name: 'Wheel', symbol: 'wheel', decimals: 0 };
  const usualWheel = {
    uomId: 'wheel',
    uomQty: 10,
    primaryUomQty: 103,
    sizeKind: UomSizeKindValues.PIECES_BY_BATCH,
    tolerancePercent: 10,
  };

  function setupCheese(overrides: Record<string, unknown> = {}) {
    const noFigures = { weight: null, volume: null, length: null, width: null, height: null };
    const create = jest.fn(async (row) => ({
      ...noFigures,
      ...row,
      id: 'conv-2',
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    const update = jest.fn(savedOver({ ...boxConversion, ...usualWheel }));
    const repository = {
      findInventoryItemDisplayUnitGroup: jest.fn().mockResolvedValue(null),
      findFigureUnits: jest.fn().mockResolvedValue(new Map()),
      findInventoryItemPrimaryUom: jest
        .fn()
        .mockResolvedValue({ id: 'kg', symbol: 'kg', decimals: 3, tracking: InventoryTrackingValues.LOT }),
      findByInventoryItemAndUom: jest.fn().mockResolvedValue(undefined),
      findUnitByBatch: jest.fn().mockResolvedValue(undefined),
      hasStock: jest.fn().mockResolvedValue(false),
      isGroupInUse: jest.fn().mockResolvedValue(true),
      create,
      update,
      ...overrides,
    } as unknown as InventoryItemUomConversionsDomainRepository;
    return { service: new InventoryItemUomConversionsDomainService(repository), create, update };
  }

  it('takes a usual size of two whole numbers with its allowed difference', async () => {
    const { service, create } = setupCheese();
    await service.create('cheese', usualWheel, wheel);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ uomQty: 10, primaryUomQty: 103, sizeKind: 'PIECES_BY_BATCH', tolerancePercent: 10 }),
    );
  });

  it('still refuses two whole numbers for a fixed size', async () => {
    const { service } = setupCheese();
    const fixed = { uomId: 'wheel', uomQty: 10, primaryUomQty: 103 };
    await expect(service.create('cheese', fixed, wheel)).rejects.toThrow();
  });

  it.each([
    [
      'an item not tracked by lot',
      {
        findInventoryItemPrimaryUom: jest
          .fn()
          .mockResolvedValue({ id: 'kg', symbol: 'kg', decimals: 3, tracking: InventoryTrackingValues.QUANTITY }),
      },
      wheel,
      'Not Tracked by Lot',
    ],
    [
      'a second unit measured by batch',
      { findUnitByBatch: jest.fn().mockResolvedValue({ id: 'other', symbol: 'half' }) },
      wheel,
      'Another Unit Varies by Batch',
    ],
    ['stock never counted in pieces', { hasStock: jest.fn().mockResolvedValue(true) }, wheel, 'Stock on Hand'],
    ['pieces with decimals', {}, { ...wheel, decimals: 1 }, 'Pieces Are Whole'],
  ])('refuses %s', async (_case, overrides, unit, label) => {
    const { service, create } = setupCheese(overrides);
    await expect(service.create('cheese', usualWheel, unit)).rejects.toMatchObject({
      response: expect.objectContaining({ label }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the setting when an update leaves it out', async () => {
    const existing = { ...boxConversion, ...usualWheel, uomSymbol: 'wheel', uomDecimals: 0 };
    const { service, update } = setupCheese({ findByIdWithUom: jest.fn().mockResolvedValue(existing) });
    await service.update('conv-2', {
      uomQty: 10,
      primaryUomQty: 103,
      sizeKind: undefined,
      tolerancePercent: undefined,
    });
    expect(update).toHaveBeenCalledWith(
      'conv-2',
      expect.objectContaining({ sizeKind: 'PIECES_BY_BATCH', tolerancePercent: 10 }),
    );
  });
});
