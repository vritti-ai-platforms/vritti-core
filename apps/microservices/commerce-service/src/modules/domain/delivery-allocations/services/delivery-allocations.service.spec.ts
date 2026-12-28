import type { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import 'reflect-metadata';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import {
  InventoryItemTypeValues,
  InventoryPickStrategyValues,
  InventoryTrackingValues,
  OutboundDeliveryStatusValues,
} from '@/db/schema';
import type {
  DeliveryAllocationsDomainRepository,
  DeliveryItemComponent,
} from '../repositories/delivery-allocations.repository';
import { DeliveryAllocationsDomainService } from './delivery-allocations.service';

function component(deliveryItemId: string, inventoryItemId: string, quantity: number): DeliveryItemComponent {
  return {
    deliveryItemId,
    inventoryItemId,
    inventoryItemName: inventoryItemId,
    inventoryItemSku: inventoryItemId,
    uomId: 'piece',
    quantity,
  };
}

function setup(components: DeliveryItemComponent[]) {
  const createAllocations = jest.fn();
  const setItemAllocatedQuantity = jest.fn();
  const findItemComponents = jest.fn().mockResolvedValue(components);
  const repository = {
    findDelivery: jest.fn().mockResolvedValue({ id: 'delivery-1', status: OutboundDeliveryStatusValues.WAITING }),
    findItems: jest.fn().mockResolvedValue([
      { id: 'line-1', quantity: 2, allocatedQuantity: 0 },
      { id: 'line-2', quantity: 1, allocatedQuantity: 0 },
    ]),
    findItemComponents,
    setItemAllocatedQuantity,
    createAllocations,
  } as unknown as DeliveryAllocationsDomainRepository;
  const pickItem = (inventoryItemId: string) => ({
    inventoryItemId,
    type: InventoryItemTypeValues.FINISHED_GOOD,
    uomSymbol: 'pc',
    decimals: 0,
    pickStrategy: InventoryPickStrategyValues.FIFO,
    tracking: InventoryTrackingValues.QUANTITY,
    weight: null,
    pieceUomId: null,
    pieceUomSymbol: null,
  });
  const quant = (inventoryItemId: string) => ({
    quantId: `quant-${inventoryItemId}`,
    inventoryItemId,
    locationName: null,
    locationPath: null,
    lotNumber: null,
    expiryDate: null,
    quantity: 10,
    reservedQuantity: 0,
    packQty: null,
    reservedPackQty: 0,
    createdAt: new Date(),
  });
  const quantsRepository = {
    findPickItems: jest.fn((ids: string[]) => Promise.resolve(ids.map(pickItem))),
    findPickQuants: jest.fn((ids: string[]) => Promise.resolve(ids.map(quant))),
    countAvailableSerials: jest.fn().mockResolvedValue(new Map()),
    adjustReserved: jest.fn(),
  } as unknown as InventoryItemQuantsDomainRepository;
  const uomConversionsService = {
    resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(1) }),
  } as unknown as UomConversionsDomainService;
  const database = { runInTransaction: (fn: () => Promise<void>) => fn() } as unknown as PrimaryDatabaseService;
  const service = new DeliveryAllocationsDomainService(
    database,
    repository,
    quantsRepository,
    {} as InventoryItemQuantsDomainService,
    uomConversionsService,
    {} as InventoryItemLedgerDomainService,
    {} as ItemValuationDomainService,
    {} as LocationsDomainRepository,
  );
  return { service, createAllocations, setItemAllocatedQuantity, findItemComponents };
}

beforeAll(() => Logger.overrideLogger(false));

describe('DeliveryAllocationsDomainService allocate', () => {
  it("sets stock aside from each line's own components, not from what its variant is made of now", async () => {
    // Both lines were sold from the same variant; its bill changed between the two orders' placing, and each line
    // keeps the components copied when it was placed
    const { service, createAllocations, findItemComponents } = setup([
      component('line-1', 'tea', 3),
      component('line-2', 'tea', 1),
      component('line-2', 'jar', 1),
    ]);

    await service.allocate('delivery-1');

    expect(findItemComponents).toHaveBeenCalledWith('delivery-1');
    const row = (line: string, item: string, quantity: number) => ({
      outboundDeliveryId: 'delivery-1',
      outboundDeliveryItemId: line,
      inventoryItemId: item,
      quantId: `quant-${item}`,
      quantity,
      packQty: null,
    });
    expect(createAllocations).toHaveBeenNthCalledWith(1, [row('line-1', 'tea', 6)]);
    expect(createAllocations).toHaveBeenNthCalledWith(2, [row('line-2', 'tea', 1), row('line-2', 'jar', 1)]);
  });

  it('sends a line in full with nothing taken when it has no components', async () => {
    const { service, createAllocations, setItemAllocatedQuantity } = setup([]);

    await service.allocate('delivery-1');

    expect(setItemAllocatedQuantity).toHaveBeenCalledWith('line-1', 2);
    expect(createAllocations).toHaveBeenCalledWith([]);
  });
});

describe('DeliveryAllocationsDomainService weigh', () => {
  // Cheese wheels of a batch weighing 82.537 kg, some set aside for the delivery
  function setupWheels(quant: {
    packQty: number;
    quantity: number;
    reservedPackQty: number;
    reservedQuantity: number;
  }) {
    const adjustReserved = jest.fn();
    const setQuantity = jest.fn();
    const repository = {
      findDelivery: jest.fn().mockResolvedValue({ id: 'delivery-1', status: 'PACKING' }),
      findForUpdate: jest.fn().mockResolvedValue({
        id: 'allocation-1',
        inventoryItemId: 'cheese',
        quantId: 'quant-1',
        quantity: quant.reservedQuantity,
        packQty: quant.reservedPackQty,
        packedAt: null,
        issuedAt: null,
      }),
      setQuantity,
    } as unknown as DeliveryAllocationsDomainRepository;
    const quants = {
      findPickItems: jest.fn().mockResolvedValue([{ inventoryItemId: 'cheese', uomSymbol: 'kg', decimals: 3 }]),
      findQuantForUpdate: jest.fn().mockResolvedValue({ id: 'quant-1', inventoryItemId: 'cheese', ...quant }),
      adjustReserved,
    } as unknown as InventoryItemQuantsDomainRepository;
    const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService;
    const args = [database, repository, quants] as unknown as ConstructorParameters<
      typeof DeliveryAllocationsDomainService
    >;
    return { service: new DeliveryAllocationsDomainService(...args), adjustReserved, setQuantity };
  }

  it('leaves the rest of the weight with the pieces still in stock', async () => {
    const { service, adjustReserved, setQuantity } = setupWheels({
      packQty: 10,
      quantity: 82.537,
      reservedPackQty: 8,
      reservedQuantity: 66.03,
    });
    expect(await service.weigh('delivery-1', 'allocation-1', 66.019)).toBeUndefined();
    expect(adjustReserved).toHaveBeenCalledWith('quant-1', -0.011);
    expect(setQuantity).toHaveBeenCalledWith('allocation-1', { quantity: 66.019, packQty: 8 });
  });

  it('returns what to correct in stock when the last pieces weigh something else', async () => {
    const { service } = setupWheels({ packQty: 2, quantity: 16.518, reservedPackQty: 2, reservedQuantity: 16.518 });
    expect(await service.weigh('delivery-1', 'allocation-1', 16.4)).toEqual({
      quantId: 'quant-1',
      inventoryItemId: 'cheese',
      quantity: -0.118,
    });
  });

  it('refuses a weight that leaves nothing for the pieces still in stock, or finer than the unit takes', async () => {
    const wheels = { packQty: 10, quantity: 82.537, reservedPackQty: 8, reservedQuantity: 66.03 };
    await expect(setupWheels(wheels).service.weigh('delivery-1', 'allocation-1', 82.537)).rejects.toThrow();
    await expect(setupWheels(wheels).service.weigh('delivery-1', 'allocation-1', 66.0191)).rejects.toThrow();
  });
});
