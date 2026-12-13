import 'reflect-metadata';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import Decimal from '@vritti/api-sdk/decimal';
import {
  InventoryItemTypeValues,
  InventoryPickStrategyValues,
  InventoryTrackingValues,
  type OrderItemComponent,
} from '@/db/schema';
import { OrdersPackingService } from './orders-packing.service';

function setup(components: OrderItemComponent[]) {
  const findItemComponentsByOrderId = jest.fn().mockResolvedValue(components);
  const ordersRepository = {
    findById: jest.fn().mockResolvedValue({ id: 'order-1', orderNumber: 'ORD-00001' }),
    findItemsByOrderId: jest
      .fn()
      .mockResolvedValue([{ id: 'line-1', name: 'Tea · 500 g', code: 'tea-500g', quantity: 2, allocatedQuantity: 0 }]),
    findItemComponentsByOrderId,
    findPickAllocations: jest.fn().mockResolvedValue([]),
  } as unknown as OrdersDomainRepository;
  const packagesService = {
    findAllByOrderId: jest.fn().mockResolvedValue([]),
    findItems: jest.fn().mockResolvedValue([]),
    findMaterials: jest.fn().mockResolvedValue([]),
  } as unknown as OrderPackagesDomainService;
  const quantsRepository = {
    findPickItems: jest.fn((ids: string[]) =>
      Promise.resolve(
        ids.map((inventoryItemId) => ({
          inventoryItemId,
          type: InventoryItemTypeValues.FINISHED_GOOD,
          uomSymbol: 'g',
          allowDecimal: true,
          pickStrategy: InventoryPickStrategyValues.FIFO,
          tracking: InventoryTrackingValues.QUANTITY,
          weight: 1,
        })),
      ),
    ),
    findPickQuants: jest.fn().mockResolvedValue([]),
    findAvailableSerials: jest.fn().mockResolvedValue([]),
  } as unknown as InventoryItemQuantsDomainRepository;
  const uomConversionsService = {
    resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(1000) }),
  } as unknown as UomConversionsDomainService;
  const service = new OrdersPackingService(ordersRepository, packagesService, quantsRepository, uomConversionsService);
  return { service, findItemComponentsByOrderId };
}

describe('OrdersPackingService pickList', () => {
  it("lists each line's components as copied when the order was placed", async () => {
    const { service, findItemComponentsByOrderId } = setup([
      {
        id: 'component-1',
        organizationId: 'org-1',
        orderItemId: 'line-1',
        inventoryItemId: 'loose-tea',
        uomId: 'kg',
        quantity: 0.5,
        inventoryItemName: 'Loose Tea',
        inventoryItemSku: 'loose-tea',
        sortOrder: 0,
        createdAt: new Date(),
      },
    ]);

    const list = await service.pickList('order-1');

    expect(findItemComponentsByOrderId).toHaveBeenCalledWith('order-1');
    expect(list.lines[0].components).toEqual([
      {
        inventoryItemId: 'loose-tea',
        name: 'Loose Tea',
        sku: 'loose-tea',
        requiredQuantity: 1000,
        uomSymbol: 'g',
        weight: 1,
        locations: [],
      },
    ]);
  });
});
