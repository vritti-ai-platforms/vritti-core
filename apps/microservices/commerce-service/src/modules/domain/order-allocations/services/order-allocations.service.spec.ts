import 'reflect-metadata';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import type { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import {
  InventoryItemTypeValues,
  InventoryPickStrategyValues,
  InventoryTrackingValues,
  type OrderItemComponent,
  OrderStatusValues,
} from '@/db/schema';
import { OrderAllocationsDomainService } from './order-allocations.service';

function component(orderItemId: string, inventoryItemId: string, quantity: number): OrderItemComponent {
  return {
    id: `${orderItemId}-${inventoryItemId}`,
    organizationId: 'org-1',
    orderItemId,
    inventoryItemId,
    uomId: 'piece',
    quantity,
    inventoryItemName: inventoryItemId,
    inventoryItemSku: inventoryItemId,
    sortOrder: 0,
    createdAt: new Date(),
  };
}

function setup(components: OrderItemComponent[]) {
  const createQuantAllocations = jest.fn();
  const setItemAllocatedQuantity = jest.fn();
  const findItemComponentsByOrderId = jest.fn().mockResolvedValue(components);
  const ordersRepository = {
    findById: jest.fn().mockResolvedValue({ id: 'order-1', status: OrderStatusValues.UNFULFILLED }),
    findItemsByOrderId: jest.fn().mockResolvedValue([
      { id: 'line-1', quantity: 2, shippedQuantity: 0, allocatedQuantity: 0 },
      { id: 'line-2', quantity: 1, shippedQuantity: 0, allocatedQuantity: 0 },
    ]),
    findItemComponentsByOrderId,
    setItemAllocatedQuantity,
    createQuantAllocations,
  } as unknown as OrdersDomainRepository;
  const pickItem = (inventoryItemId: string) => ({
    inventoryItemId,
    type: InventoryItemTypeValues.FINISHED_GOOD,
    uomSymbol: 'pc',
    allowDecimal: false,
    pickStrategy: InventoryPickStrategyValues.FIFO,
    tracking: InventoryTrackingValues.QUANTITY,
    weight: null,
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
  const service = new OrderAllocationsDomainService(
    database,
    ordersRepository,
    quantsRepository,
    {} as InventoryItemQuantsDomainService,
    uomConversionsService,
    {} as InventoryItemLedgerDomainService,
    {} as LocationsDomainRepository,
  );
  return { service, createQuantAllocations, setItemAllocatedQuantity, findItemComponentsByOrderId };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OrderAllocationsDomainService allocate', () => {
  it("sets stock aside from each line's own components, not from what its variant is made of now", async () => {
    // Both lines were sold from the same variant; its bill changed between the two orders' placing, and each line
    // keeps the components copied when it was placed
    const { service, createQuantAllocations, findItemComponentsByOrderId } = setup([
      component('line-1', 'tea', 3),
      component('line-2', 'tea', 1),
      component('line-2', 'jar', 1),
    ]);

    await service.allocate('order-1');

    expect(findItemComponentsByOrderId).toHaveBeenCalledWith('order-1');
    expect(createQuantAllocations).toHaveBeenNthCalledWith(1, [
      { orderId: 'order-1', orderItemId: 'line-1', inventoryItemId: 'tea', quantId: 'quant-tea', quantity: 6 },
    ]);
    expect(createQuantAllocations).toHaveBeenNthCalledWith(2, [
      { orderId: 'order-1', orderItemId: 'line-2', inventoryItemId: 'tea', quantId: 'quant-tea', quantity: 1 },
      { orderId: 'order-1', orderItemId: 'line-2', inventoryItemId: 'jar', quantId: 'quant-jar', quantity: 1 },
    ]);
  });

  it('sends a line in full with nothing taken when it has no components', async () => {
    const { service, createQuantAllocations, setItemAllocatedQuantity } = setup([]);

    await service.allocate('order-1');

    expect(setItemAllocatedQuantity).toHaveBeenCalledWith('line-1', 2);
    expect(createQuantAllocations).toHaveBeenCalledWith([]);
  });
});
