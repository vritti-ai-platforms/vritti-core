import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { InventoryTrackingValues } from '@/db/schema';
import { StockAdjustmentsLinesService } from './stock-adjustments-lines.service';

beforeAll(() => Logger.overrideLogger(false));

// The service with the adjustment and unit reads stubbed and whether the quant or location is in transit chosen
function setup({ quantInTransit = false, transitLocation = false } = {}) {
  const linesService = {
    addOpeningLine: jest.fn().mockResolvedValue({ id: 'line-1' }),
    addChangeLine: jest.fn().mockResolvedValue({ id: 'line-1' }),
    updateOpeningLine: jest.fn().mockResolvedValue(undefined),
    updateChangeLine: jest.fn().mockResolvedValue(undefined),
  };
  const adjustmentsRepository = {
    findByIdWithItem: jest.fn().mockResolvedValue({
      id: 'adj-1',
      code: 'SA-0001',
      siteId: 'site-1',
      inventoryItemId: 'item-1',
      inventoryItemUomId: 'uom-tab',
      inventoryItemTracking: InventoryTrackingValues.QUANTITY,
    }),
  };
  const inventoryItemsRepository = { findAllowedUomIds: jest.fn().mockResolvedValue(['uom-tab']) };
  const uomConversionsService = {
    toPrimaryUomQuantity: jest.fn().mockResolvedValue(5),
    toDisplayUomQuantities: jest.fn().mockReturnValue(null),
  };
  const inventoryItemSitesRepository = { isAddedToSite: jest.fn().mockResolvedValue(undefined) };
  const quantsRepository = {
    isInTransit: jest.fn().mockResolvedValue(quantInTransit),
    findByIdWithRefs: jest.fn().mockResolvedValue({ id: 'q-1', quantity: 10, packUomId: null, packQty: null }),
  };
  const locationsRepository = { isTransit: jest.fn().mockResolvedValue(transitLocation) };
  const service = new StockAdjustmentsLinesService(
    linesService as never,
    adjustmentsRepository as never,
    {} as never,
    inventoryItemsRepository as never,
    uomConversionsService as never,
    inventoryItemSitesRepository as never,
    quantsRepository as never,
    locationsRepository as never,
  );
  return { service, linesService, quantsRepository, locationsRepository };
}

describe('StockAdjustmentsLinesService transit stock', () => {
  it('refuses adjusting a quant in transit between sites (400)', async () => {
    const { service, linesService, quantsRepository } = setup({ quantInTransit: true });
    await expect(
      service.addChangeLine('adj-1', { quantId: 'q-transit', uomQty: 5, uomId: 'uom-tab' }),
    ).rejects.toMatchObject({
      status: 400,
      response: { label: 'Stock In Transit', errors: [{ field: 'quantId' }] },
    });
    expect(quantsRepository.isInTransit).toHaveBeenCalledWith('q-transit');
    expect(linesService.addChangeLine).not.toHaveBeenCalled();
  });

  it('refuses moving a change line onto a quant in transit (400)', async () => {
    const { service, linesService } = setup({ quantInTransit: true });
    await expect(service.updateChangeLine('adj-1', 'line-1', { quantId: 'q-transit' })).rejects.toMatchObject({
      status: 400,
      response: { label: 'Stock In Transit' },
    });
    expect(linesService.updateChangeLine).not.toHaveBeenCalled();
  });

  it('refuses opening stock into the In Transit location (400)', async () => {
    const { service, linesService, locationsRepository } = setup({ transitLocation: true });
    await expect(
      service.addOpeningLine('adj-1', { locationId: 'loc-transit', uomQty: 5, uomId: 'uom-tab' }),
    ).rejects.toMatchObject({
      status: 400,
      response: { label: 'Stock In Transit', errors: [{ field: 'locationId' }] },
    });
    expect(locationsRepository.isTransit).toHaveBeenCalledWith('loc-transit');
    expect(linesService.addOpeningLine).not.toHaveBeenCalled();
  });

  it('adjusts a quant on hand', async () => {
    const { service, linesService } = setup();
    await service.addChangeLine('adj-1', { quantId: 'q-1', uomQty: 5, uomId: 'uom-tab' });
    expect(linesService.addChangeLine).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'adj-1' }),
      expect.objectContaining({ quantId: 'q-1', primaryUomQty: 5 }),
    );
  });
});
