import 'reflect-metadata';
import type {
  DeliveryAllocationsDomainRepository,
  DeliveryItemComponent,
} from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import Decimal from '@vritti/api-sdk/decimal';
import { InventoryItemTypeValues, InventoryPickStrategyValues, InventoryTrackingValues } from '@/db/schema';
import { OutboundDeliveriesPackingService } from './outbound-deliveries-packing.service';

function setup(components: DeliveryItemComponent[]) {
  const findItemComponents = jest.fn().mockResolvedValue(components);
  const allocationsRepository = {
    findDelivery: jest.fn().mockResolvedValue({ id: 'delivery-1', deliveryNumber: 'DLV-00001' }),
    findItems: jest
      .fn()
      .mockResolvedValue([{ id: 'line-1', name: 'Tea · 500 g', code: 'tea-500g', quantity: 2, allocatedQuantity: 0 }]),
    findItemComponents,
    findPickAllocations: jest.fn().mockResolvedValue([]),
  } as unknown as DeliveryAllocationsDomainRepository;
  const packagesService = {
    findAllByDeliveryId: jest.fn().mockResolvedValue([]),
    findItems: jest.fn().mockResolvedValue([]),
    findMaterials: jest.fn().mockResolvedValue([]),
  } as unknown as DeliveryPackagesDomainService;
  const quantsRepository = {
    findPickItems: jest.fn((ids: string[]) =>
      Promise.resolve(
        ids.map((inventoryItemId) => ({
          inventoryItemId,
          type: InventoryItemTypeValues.FINISHED_GOOD,
          uomSymbol: 'g',
          decimals: 3,
          pickStrategy: InventoryPickStrategyValues.FIFO,
          tracking: InventoryTrackingValues.QUANTITY,
          weight: 1,
          pieceUomId: null,
          pieceUomSymbol: null,
        })),
      ),
    ),
    findPickQuants: jest.fn().mockResolvedValue([]),
    findAvailableSerials: jest.fn().mockResolvedValue([]),
  } as unknown as InventoryItemQuantsDomainRepository;
  const uomConversionsService = {
    resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(1000) }),
  } as unknown as UomConversionsDomainService;
  const service = new OutboundDeliveriesPackingService(
    allocationsRepository,
    packagesService,
    quantsRepository,
    uomConversionsService,
  );
  return { service, findItemComponents };
}

describe('OutboundDeliveriesPackingService pickList', () => {
  it('lists what each line is made of', async () => {
    const { service, findItemComponents } = setup([
      {
        deliveryItemId: 'line-1',
        inventoryItemId: 'loose-tea',
        uomId: 'kg',
        quantity: 0.5,
        inventoryItemName: 'Loose Tea',
        inventoryItemSku: 'loose-tea',
      },
    ]);

    const list = await service.pickList('delivery-1');

    expect(findItemComponents).toHaveBeenCalledWith('delivery-1');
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
