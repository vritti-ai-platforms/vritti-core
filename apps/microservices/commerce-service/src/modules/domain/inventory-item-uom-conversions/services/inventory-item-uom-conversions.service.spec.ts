import 'reflect-metadata';
import { Logger } from '@nestjs/common';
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
};

function setup(groupInUse: boolean) {
  const update = jest.fn();
  const repository = {
    findByIdWithUom: jest.fn().mockResolvedValue(boxConversion),
    findInventoryItemPrimaryUom: jest.fn().mockResolvedValue({ id: 'tab', symbol: 'tab', allowDecimal: false }),
    isGroupInUse: jest.fn().mockResolvedValue(groupInUse),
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
    await service.update('conv-1', { primaryUomQty: 10, uomQty: 1, weight: 0.2 });
    expect(update).toHaveBeenCalledWith('conv-1', expect.objectContaining({ primaryUomQty: 10, weight: 0.2 }));
  });

  it('changes the size while nothing uses the unit', async () => {
    const { service, update } = setup(false);
    await service.update('conv-1', { primaryUomQty: 12, uomQty: 1 });
    expect(update).toHaveBeenCalledWith('conv-1', expect.objectContaining({ primaryUomQty: 12 }));
  });
});
